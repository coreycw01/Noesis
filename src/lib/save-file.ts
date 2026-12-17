import { Capacitor } from '@capacitor/core';

function safeFileName(name: string) {
  return name.replace(/[\\/:*?"<>|]+/g, '_').slice(0, 120) || 'noesis-export';
}

function blobToBase64(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error || new Error('The file could not be read.'));
    reader.onload = () => {
      const result = String(reader.result || '');
      resolve(result.slice(result.indexOf(',') + 1));
    };
    reader.readAsDataURL(blob);
  });
}

/**
 * Saves a file the person asked to export.
 * In a browser this is a normal download. The Android app's WebView ignores
 * <a download> on blob links, so there the file is written to the app's cache
 * and handed to the system share sheet, where they can save it to Files or Drive,
 * or send it.
 */
export async function saveFile(name: string, blob: Blob) {
  const fileName = safeFileName(name);
  if (Capacitor.isNativePlatform()) {
    const [{ Filesystem, Directory }, { Share }] = await Promise.all([
      import('@capacitor/filesystem'),
      import('@capacitor/share'),
    ]);
    const { uri } = await Filesystem.writeFile({ path: fileName, data: await blobToBase64(blob), directory: Directory.Cache });
    try {
      await Share.share({ title: fileName, files: [uri], dialogTitle: 'Save or send your export' });
    } catch (error) {
      // Closing the share sheet is a choice, not a failure.
      if (!/cancel/i.test(String((error as Error)?.message || ''))) throw error;
    }
    return;
  }
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
