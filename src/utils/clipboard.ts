import { Platform } from 'react-native';
import * as Clipboard from 'expo-clipboard';

/**
 * Cross-platform clipboard copy helper:
 * - Web: uses `navigator.clipboard.writeText` with a hidden `<textarea>` + `execCommand('copy')`
 *   fallback for non-HTTPS origins and mobile browsers, plus `expo-clipboard` fallback.
 * - Native (iOS / Android): uses `expo-clipboard`.
 * Never throws or rejects on restricted runtimes.
 */
export async function copyTextToClipboard(value: string): Promise<boolean> {
  if (!value) return false;

  if (Platform.OS === 'web') {
    if (
      typeof navigator !== 'undefined' &&
      navigator.clipboard &&
      typeof navigator.clipboard.writeText === 'function'
    ) {
      try {
        await navigator.clipboard.writeText(value);
        return true;
      } catch {
        // Fall through to textarea copy fallback
      }
    }

    if (typeof document !== 'undefined' && document.body) {
      try {
        const textarea = document.createElement('textarea');
        textarea.value = value;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.top = '-9999px';
        textarea.style.left = '-9999px';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.focus();
        textarea.select();
        textarea.setSelectionRange(0, value.length);
        const copied =
          typeof document.execCommand === 'function' &&
          document.execCommand('copy');
        document.body.removeChild(textarea);
        if (copied) return true;
      } catch {
        // Fall through to expo-clipboard fallback
      }
    }

    try {
      await Clipboard.setStringAsync(value);
      return true;
    } catch {
      return false;
    }
  }

  try {
    await Clipboard.setStringAsync(value);
    return true;
  } catch {
    return false;
  }
}
