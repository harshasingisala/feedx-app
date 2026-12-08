import { supabase } from '@/lib/supabase';
import * as FileSystem from 'expo-file-system/legacy';
import * as ImageManipulator from 'expo-image-manipulator';
import { decode } from 'base64-arraybuffer';
import { Platform } from 'react-native';

const CLOUDINARY_CLOUD_NAME = process.env.EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME || 'kctzl9wq';
const CLOUDINARY_UPLOAD_PRESET = process.env.EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET || 'community_uploads';

async function uploadImageToCloudinaryFallback(
  base64Data: string,
  mimeType: string,
  folder: string
): Promise<string> {
  if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_UPLOAD_PRESET || !base64Data) return '';
  try {
    const formData = new FormData();
    formData.append('file', `data:${mimeType};base64,${base64Data}`);
    formData.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);
    formData.append('folder', `feedx/${folder}`);

    const response = await fetch(`https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`, {
      method: 'POST',
      body: formData,
    });
    const result = await response.json();
    if (response.ok && result?.secure_url) {
      return result.secure_url;
    }
    console.warn('[UploadService] Cloudinary fallback response error:', result?.error?.message || response.status);
    return '';
  } catch (cloudErr: any) {
    console.warn('[UploadService] Cloudinary fallback network error:', cloudErr?.message || cloudErr);
    return '';
  }
}

/**
 * Resilient Image Uploader.
 * Tries Supabase Storage candidate buckets first, then falls back to Cloudinary unsigned upload.
 */
export async function uploadImageToSupabaseStorage(
  fileUri: string,
  userId: string = 'guest',
  folder: string = 'uploads',
  onProgress?: (progress: number) => void
): Promise<string> {
  if (!fileUri) return '';

  // If already a remote URL (http/https), return as is
  if (fileUri.startsWith('http://') || fileUri.startsWith('https://')) {
    return fileUri;
  }

  try {
    if (onProgress) onProgress(15);

    const rawExt = (fileUri.split('.').pop() || '').split('?')[0].toLowerCase();
    const BLOCKED_EXTS = ['pdf', 'doc', 'docx', 'txt', 'zip', 'exe', 'apk', 'sh', 'js'];
    if (rawExt && BLOCKED_EXTS.includes(rawExt)) {
      throw new Error(`Unsupported image extension: .${rawExt}`);
    }

    let uploadUri = fileUri;
    let ext = ['jpg', 'jpeg', 'png', 'webp', 'gif'].includes(rawExt) ? rawExt : 'jpg';
    const isContentOrHeic = fileUri.startsWith('content://') || !rawExt || rawExt === 'heic' || rawExt === 'heif';
    if (isContentOrHeic) {
      try {
        const manipulated = await ImageManipulator.manipulateAsync(
          fileUri,
          [{ resize: { width: 1200 } }],
          { compress: 0.85, format: ImageManipulator.SaveFormat.JPEG }
        );
        if (manipulated?.uri) {
          uploadUri = manipulated.uri;
          ext = 'jpg';
        }
      } catch (manipErr) {
        console.warn('[UploadService] Image normalization fallback to original URI:', manipErr);
      }
    }

    const mimeType = ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : ext === 'gif' ? 'image/gif' : 'image/jpeg';
    const timestamp = Date.now();
    const randomStr = Math.random().toString(36).substring(2, 8);
    const fileName = `${userId}_${timestamp}_${randomStr}.${ext}`;
    const filePath = `${folder}/${fileName}`;

    let base64Data = '';
    if (Platform.OS === 'web') {
      const response = await fetch(uploadUri);
      const blob = await response.blob();
      const reader = new FileReader();
      base64Data = await new Promise<string>((resolve) => {
        reader.onloadend = () => {
          const res = reader.result as string;
          resolve(res.split(',')[1] || '');
        };
        reader.readAsDataURL(blob);
      });
    } else {
      try {
        base64Data = await FileSystem.readAsStringAsync(uploadUri, {
          encoding: 'base64' as any,
        });
      } catch (fsErr) {
        console.warn('[UploadService] FileSystem read error, falling back to fetch blob:', fsErr);
        const response = await fetch(uploadUri);
        const blob = await response.blob();
        const reader = new FileReader();
        base64Data = await new Promise<string>((resolve) => {
          reader.onloadend = () => {
            const res = reader.result as string;
            resolve(res.split(',')[1] || '');
          };
          reader.readAsDataURL(blob);
        });
      }
    }

    if (!base64Data) {
      throw new Error('Failed to read image content from device storage.');
    }

    if (onProgress) onProgress(40);
    const arrayBuffer = decode(base64Data);
    const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
    if (arrayBuffer.byteLength > MAX_IMAGE_BYTES) {
      throw new Error('Image exceeds the 10 MB upload limit.');
    }

    const isProfileUpload = folder.includes('profile') || folder.includes('avatar');
    const candidateBuckets = Array.from(new Set([
      isProfileUpload ? 'profile-photos' : folder.includes('community') ? 'community-images1' : 'uploads',
      'uploads',
      'profile-photos',
      'support-attachments',
      'community-images1',
      'public',
    ]));

    for (const bucket of candidateBuckets) {
      try {
        const { error } = await supabase.storage
          .from(bucket)
          .upload(filePath, arrayBuffer, {
            contentType: mimeType,
            upsert: true,
          });

        if (!error) {
          if (onProgress) onProgress(100);
          const { data } = supabase.storage.from(bucket).getPublicUrl(filePath);
          if (data?.publicUrl) {
            return data.publicUrl;
          }
        }
      } catch (bucketErr) {
        // Try next candidate bucket
      }
    }

    const cloudinaryUrl = await uploadImageToCloudinaryFallback(base64Data, mimeType, folder);
    if (cloudinaryUrl) {
      if (onProgress) onProgress(100);
      return cloudinaryUrl;
    }

    console.warn('[UploadToSupabase] All Supabase buckets and Cloudinary fallback failed; returning empty URL.');
    return '';
  } catch (error: any) {
    console.warn('[UploadToSupabase] Non-fatal image upload notice:', error.message || error);
    return '';
  }
}
