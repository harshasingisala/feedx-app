import { Platform, Share } from 'react-native';

/**
 * Cross-platform safe clipboard copy helper.
 * Avoids hard crashes if React Native's deprecated Clipboard native module is unavailable.
 */
export async function copyToClipboard(text: string): Promise<boolean> {
  const value = String(text ?? '');
  if (!value) return false;

  try {
    if (Platform.OS === 'web') {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value);
        return true;
      }
      if (typeof document !== 'undefined') {
        const el = document.createElement('textarea');
        el.value = value;
        el.setAttribute('readonly', '');
        el.style.position = 'absolute';
        el.style.left = '-9999px';
        document.body.appendChild(el);
        el.select();
        const copied = document.execCommand('copy');
        document.body.removeChild(el);
        return Boolean(copied);
      }
      return false;
    }

    // Native (Android / iOS)
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const rn = require('react-native');
    if (rn?.Clipboard && typeof rn.Clipboard.setString === 'function') {
      rn.Clipboard.setString(value);
      return true;
    }
  } catch {
    // Fall through to share fallback if requested by caller
  }
  return false;
}

/**
 * Cross-platform safe clipboard copy with Share sheet fallback on native.
 */
export async function copyOrShareText(text: string, title?: string): Promise<'copied' | 'shared' | 'failed'> {
  const ok = await copyToClipboard(text);
  if (ok) return 'copied';
  try {
    if (Platform.OS !== 'web') {
      await Share.share({ message: String(text), title });
      return 'shared';
    }
  } catch {
    // ignore
  }
  return 'failed';
}

/**
 * Cross-platform safe clipboard read helper.
 */
export async function readFromClipboard(): Promise<string> {
  try {
    if (Platform.OS === 'web') {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.readText) {
        return (await navigator.clipboard.readText()) || '';
      }
      return '';
    }
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const rn = require('react-native');
    if (rn?.Clipboard && typeof rn.Clipboard.getString === 'function') {
      const val = await rn.Clipboard.getString();
      return typeof val === 'string' ? val : '';
    }
  } catch {
    // ignore
  }
  return '';
}
