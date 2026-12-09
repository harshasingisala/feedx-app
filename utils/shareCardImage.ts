import { Image, Platform } from 'react-native';
import { FeedxAlert } from '@/context/DialogContext';
import * as Sharing from 'expo-sharing';
import * as ImageManipulator from 'expo-image-manipulator';
import * as LegacyFileSystem from 'expo-file-system/legacy';

export interface ShareCardImageOptions {
  svgRef: React.RefObject<any>;
  width?: number;
  height?: number;
  filenamePrefix: string;
  dialogTitle: string;
  fallbackAssetModule?: any;
}

/**
 * Resolves a bundled React Native asset module into an inline PNG data URI
 * so react-native-svg can render local badge/logo artwork synchronously into bitmaps.
 */
export async function resolveBundledAssetDataUri(assetModule: any): Promise<string | null> {
  if (!assetModule) return null;
  try {
    const resolved = Image.resolveAssetSource(assetModule);
    const sourceUri = resolved?.uri;
    if (!sourceUri) return null;

    if (sourceUri.startsWith('data:image/')) {
      return sourceUri;
    }

    if (Platform.OS === 'web') {
      const response = await fetch(sourceUri);
      const blob = await response.blob();
      return await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(String(reader.result || ''));
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });
    }

    // Use ImageManipulator first because it normalizes http://, file://, and asset:// URIs to base64 PNG
    try {
      const manipulated = await ImageManipulator.manipulateAsync(
        sourceUri,
        [],
        { format: ImageManipulator.SaveFormat.PNG, base64: true }
      );
      if (manipulated?.base64) {
        return `data:image/png;base64,${manipulated.base64}`;
      }
    } catch (_) {}

    // Fallback: download remote dev server URI to local cache and read as base64
    if (LegacyFileSystem?.cacheDirectory && LegacyFileSystem?.readAsStringAsync) {
      let localPath = sourceUri;
      if (sourceUri.startsWith('http://') || sourceUri.startsWith('https://')) {
        const target = `${LegacyFileSystem.cacheDirectory}asset_cache_${Date.now()}.png`;
        const dl = await LegacyFileSystem.downloadAsync(sourceUri, target);
        localPath = dl?.uri || sourceUri;
      }
      if (localPath.startsWith('file://')) {
        const b64 = await LegacyFileSystem.readAsStringAsync(localPath, {
          encoding: LegacyFileSystem.EncodingType?.Base64 || 'base64',
        });
        if (b64) {
          return `data:image/png;base64,${b64}`;
        }
      }
    }
  } catch (err) {
    console.warn('[shareCardImage] Asset data URI resolution warning:', err);
  }
  return null;
}

function captureSvgToDataUrl(svgRef: React.RefObject<any>, width: number, height: number): Promise<string | null> {
  return new Promise((resolve) => {
    const node = svgRef?.current;
    if (!node || typeof node.toDataURL !== 'function') {
      resolve(null);
      return;
    }

    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve(null);
      }
    }, 3000);

    try {
      node.toDataURL(
        (rawData: string) => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          resolve(rawData || null);
        },
        Platform.OS === 'web' ? undefined : { width, height }
      );
    } catch {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        resolve(null);
      }
    }
  });
}

async function writeFallbackAssetPng(assetModule: any, fileUri: string): Promise<string | null> {
  if (!assetModule || !LegacyFileSystem) return null;
  try {
    const resolved = Image.resolveAssetSource(assetModule);
    const sourceUri = resolved?.uri;
    if (!sourceUri) return null;

    if (sourceUri.startsWith('http://') || sourceUri.startsWith('https://')) {
      const dl = await LegacyFileSystem.downloadAsync(sourceUri, fileUri);
      if (dl?.status === 200) return dl.uri;
    }

    const manipulated = await ImageManipulator.manipulateAsync(
      sourceUri,
      [],
      { format: ImageManipulator.SaveFormat.PNG }
    );
    return manipulated?.uri || null;
  } catch {
    return null;
  }
}

async function sharePngOnWeb(dataUrlOrBase64: string, filename: string, title: string, width: number, height: number): Promise<boolean> {
  if (typeof document === 'undefined' || typeof window === 'undefined') return false;

  const normalizedSrc = dataUrlOrBase64.startsWith('data:')
    ? dataUrlOrBase64
    : `data:image/png;base64,${dataUrlOrBase64}`;

  const pngBlob = await new Promise<Blob | null>((resolve) => {
    const img = new window.Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        canvas.toBlob((blob) => resolve(blob), 'image/png');
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = normalizedSrc;
  });

  if (!pngBlob) return false;

  try {
    const nav = typeof navigator !== 'undefined' ? (navigator as any) : null;
    if (nav?.share && typeof File !== 'undefined') {
      const file = new File([pngBlob], filename, { type: 'image/png' });
      if (!nav.canShare || nav.canShare({ files: [file] })) {
        await nav.share({ title, files: [file] });
        return true;
      }
    }
  } catch {
    // Fallback to direct download below
  }

  const blobUrl = URL.createObjectURL(pngBlob);
  const a = document.createElement('a');
  a.href = blobUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(blobUrl), 2000);
  return true;
}

/**
 * Renders the provided SVG card ref into a PNG image and opens the native share sheet.
 * Falls back cleanly to exporting the bundled asset PNG if vector rasterization fails.
 */
export async function shareRenderedCardAsImage({
  svgRef,
  width = 960,
  height = 1200,
  filenamePrefix,
  dialogTitle,
  fallbackAssetModule,
}: ShareCardImageOptions): Promise<boolean> {
  const safePrefix = filenamePrefix.replace(/[^a-zA-Z0-9_-]/g, '_').toLowerCase();
  const filename = `${safePrefix}_${Date.now()}.png`;

  try {
    const rawResult = await captureSvgToDataUrl(svgRef, width, height);

    if (Platform.OS === 'web') {
      if (rawResult) {
        const shared = await sharePngOnWeb(rawResult, filename, dialogTitle, width, height);
        if (shared) return true;
      }
      if (fallbackAssetModule) {
        const resolved = Image.resolveAssetSource(fallbackAssetModule);
        if (resolved?.uri) {
          await sharePngOnWeb(resolved.uri, filename, dialogTitle, width, height);
          return true;
        }
      }
      return false;
    }

    const baseDir = LegacyFileSystem?.cacheDirectory || LegacyFileSystem?.documentDirectory;
    if (!baseDir || !LegacyFileSystem?.writeAsStringAsync) {
      throw new Error('Local file storage is unavailable on this device.');
    }

    let shareFileUri: string | null = null;
    if (rawResult) {
      const cleanBase64 = rawResult.replace(/^data:image\/[a-zA-Z+]+;base64,/, '');
      const targetUri = `${baseDir}${filename}`;
      await LegacyFileSystem.writeAsStringAsync(targetUri, cleanBase64, {
        encoding: LegacyFileSystem.EncodingType?.Base64 || 'base64',
      });
      shareFileUri = targetUri;
    } else if (fallbackAssetModule) {
      shareFileUri = await writeFallbackAssetPng(fallbackAssetModule, `${baseDir}${filename}`);
    }

    if (!shareFileUri) {
      throw new Error('Could not generate shareable image.');
    }

    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(shareFileUri, {
        mimeType: 'image/png',
        dialogTitle,
        UTI: 'public.png',
      });
      return true;
    }

    FeedxAlert.alert('Image Saved', 'Your visual card was generated and saved locally.');
    return true;
  } catch (err: any) {
    console.warn('[shareCardImage] Export error:', err);
    FeedxAlert.alert('Share Failed', 'Could not prepare image for sharing. Please try again.');
    return false;
  }
}
