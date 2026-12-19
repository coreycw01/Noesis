'use client';

import type { Worker } from 'tesseract.js';

export const PHOTO_TEXT_ACCEPT = 'image/jpeg,image/png,image/webp';
const maxPhotoBytes = 10 * 1024 * 1024;

export function validatePhotoTextFile(file: File) {
  if (!PHOTO_TEXT_ACCEPT.split(',').includes(file.type) || !file.size || file.size > maxPhotoBytes) {
    throw new Error('Choose a JPG, PNG or WebP image under 10 MB.');
  }
}

export async function readEnglishPhotoText(file: File, signal: AbortSignal, onProgress?: (message: string) => void) {
  validatePhotoTextFile(file);
  signal.throwIfAborted();
  const { createWorker, OEM } = await import('tesseract.js');
  signal.throwIfAborted();
  let worker: Worker | undefined;
  let stopped = false;
  let stop: (reason: unknown) => void = () => {};
  const interrupted = new Promise<never>((_, reject) => { stop = reject; });
  const cancel = () => stop(signal.reason);
  signal.addEventListener('abort', cancel, { once: true });
  const timeout = window.setTimeout(() => stop(new Error('Text extraction took too long. Try a smaller or sharper photo.')), 90_000);
  try {
    const starting = createWorker('eng', OEM.LSTM_ONLY, {
      workerPath: '/ocr/worker.min.js',
      corePath: '/ocr/core.wasm.js',
      langPath: '/ocr',
      workerBlobURL: false,
      errorHandler: () => stop(new Error('The text reader could not load. Reload the page and try again.')),
      logger: ({ status, progress }) => {
        if (stopped || signal.aborted) return;
        onProgress?.(status === 'recognizing text' ? 'Reading photo… ' + Math.round(progress * 100) + '%' : 'Preparing text reader…');
      },
    }).then(async started => {
      if (stopped) await started.terminate();
      else worker = started;
      return started;
    });
    const ready = await Promise.race([starting, interrupted]);
    const result = await Promise.race([ready.recognize(file), interrupted]);
    return result.data.text.trim();
  } finally {
    stopped = true;
    window.clearTimeout(timeout);
    signal.removeEventListener('abort', cancel);
    await worker?.terminate();
  }
}
