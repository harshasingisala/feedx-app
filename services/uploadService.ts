import { supabase } from '@/lib/supabase';
import * as FileSystem from 'expo-file-system/legacy';
import * as ImageManipulator from 'expo-image-manipulator';
import { decode } from 'base64-arraybuffer';
import { Platform } from 'react-native';

const ALLOWED_IMAGE_EXTS = ['jpg', 'jpeg', 'png', 'webp'] as const;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB strict cap

function detectImageTypeFromBytes(bytes: Uint8Array): { ext: 'jpg' | 'png' | 'webp'; mime: string } | null {
  if (bytes.length < 12) return null;
  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { ext: 'jpg', mime: 'image/jpeg' };
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 &&
    bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a
  ) {
    return { ext: 'png', mime: 'image/png' };
  }
  // WebP: RIFF....WEBP
  if (
    bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
    bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
  ) {
    return { ext: 'webp', mime: 'image/webp' };
  }
  return null;
}

function generateSafeFilename(ext: string): string {
  const rand = typeof globalThis.crypto?.randomUUID === 'function'
    ? globalThis.crypto.randomUUID()
    : `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  return `${rand}.${ext}`;
}

/**
 * Hardened Image Uploader (SEC-13, SEC-16).
 * - Strict extension allowlist + magic-byte inspection (no Cloudinary fallback).
 * - Enforces <= 5 MB size before reading/uploading.
 * - Routes via `secure-upload` Edge Function first, then strict user-scoped Supabase Storage bucket.
 * - Rejects unsafe HTTP URLs and throws descriptive errors on validation failure.
 */
export async function uploadImageToSupabaseStorage(
  fileUri: string,
  userId: string = '',
  folder: string = 'uploads',
  onProgress?: (progress: number) => void
): Promise<string> {
  if (!fileUri) return '';

  const cleanUri = String(fileUri).trim();
  if (cleanUri.startsWith('https://')) {
    return cleanUri;
  }
  if (cleanUri.startsWith('http://')) {
    throw new Error('Insecure HTTP image URLs are not permitted in production.');
  }

  if (onProgress) onProgress(15);

  const rawExt = (cleanUri.split('.').pop() || '').split('?')[0].toLowerCase();
  if (rawExt && !['jpg', 'jpeg', 'png', 'webp', 'heic', 'heif'].includes(rawExt)) {
    throw new Error(`Unsupported image format (.${rawExt}). Allowed: JPG, PNG, WebP.`);
  }

  let uploadUri = cleanUri;
  const isContentOrHeic = cleanUri.startsWith('content://') || !rawExt || rawExt === 'heic' || rawExt === 'heif';
  if (isContentOrHeic) {
    const manipulated = await ImageManipulator.manipulateAsync(
      cleanUri,
      [{ resize: { width: 1200 } }],
      { compress: 0.85, format: ImageManipulator.SaveFormat.JPEG }
    );
    if (!manipulated?.uri) {
      throw new Error('Unable to normalize selected image.');
    }
    uploadUri = manipulated.uri;
  }

  // Pre-read size guard on native
  if (Platform.OS !== 'web') {
    try {
      const info = await FileSystem.getInfoAsync(uploadUri);
      if (info.exists && typeof (info as any).size === 'number' && (info as any).size > MAX_IMAGE_BYTES) {
        throw new Error('Image exceeds the 5 MB upload limit.');
      }
    } catch (sizeErr: any) {
      if (sizeErr?.message?.includes('5 MB')) throw sizeErr;
    }
  }

  let base64Data = '';
  if (Platform.OS === 'web') {
    const response = await fetch(uploadUri);
    const blob = await response.blob();
    if (blob.size > MAX_IMAGE_BYTES) {
      throw new Error('Image exceeds the 5 MB upload limit.');
    }
    const reader = new FileReader();
    base64Data = await new Promise<string>((resolve, reject) => {
      reader.onerror = () => reject(new Error('Failed to read selected image.'));
      reader.onloadend = () => resolve(String(reader.result || '').split(',')[1] || '');
      reader.readAsDataURL(blob);
    });
  } else {
    base64Data = await FileSystem.readAsStringAsync(uploadUri, {
      encoding: 'base64' as any,
    });
  }

  if (!base64Data) {
    throw new Error('Failed to read image content from device storage.');
  }

  if (onProgress) onProgress(45);
  const arrayBuffer = decode(base64Data);
  if (arrayBuffer.byteLength === 0 || arrayBuffer.byteLength > MAX_IMAGE_BYTES) {
    throw new Error('Image exceeds the 5 MB upload limit.');
  }

  const detected = detectImageTypeFromBytes(new Uint8Array(arrayBuffer));
  if (!detected || !(ALLOWED_IMAGE_EXTS as readonly string[]).includes(detected.ext)) {
    throw new Error('Invalid image file signature. Only genuine JPG, PNG, or WebP images are allowed.');
  }

  const { data: authData } = await supabase.auth.getUser();
  const activeUid = authData?.user?.id || userId;
  if (!activeUid) {
    throw new Error('Authentication required to upload files.');
  }

  const normalizedFolder = String(folder || 'uploads').toLowerCase();
  const targetBucket =
    normalizedFolder.includes('profile') || normalizedFolder.includes('avatar')
      ? 'profile-photos'
      : normalizedFolder.includes('support')
        ? 'support-attachments'
        : normalizedFolder.includes('community')
          ? 'community-images1'
          : 'uploads';

  const safeName = generateSafeFilename(detected.ext);
  // Strictly route all uploads through server-authoritative secure-upload Edge Function (magic-byte verified)
  const { data: fnData, error: fnErr } = await supabase.functions.invoke('secure-upload', {
    body: {
      bucket: targetBucket,
      file_name: safeName,
      mime_type: detected.mime,
      base64_data: base64Data,
    },
  });
  if (fnErr || !fnData?.success) {
    throw new Error(fnErr?.message || fnData?.error || 'Secure file upload validation failed.');
  }

  if (onProgress) onProgress(100);
  const uploadedLocation = fnData.public_url || fnData.signed_url || fnData.path;
  if (!uploadedLocation) {
    throw new Error('Upload succeeded but URL generation failed.');
  }
  return uploadedLocation;
}
