import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

let workerConfigured = false;

function ensureWorkerConfigured() {
  if (workerConfigured) return;
  if (pdfjsLib.GlobalWorkerOptions) {
    pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
  }
  workerConfigured = true;
}

/**
 * Returns the bundled, patched pdf.js library (>=4.2.67) with a locally bundled worker
 * (no external cdnjs dependency) and a getDocument wrapper that always enforces
 * `isEvalSupported: false` to block arbitrary JS eval in untrusted PDFs.
 */
export function getBundledPdfJs(): any {
  ensureWorkerConfigured();
  return {
    ...pdfjsLib,
    GlobalWorkerOptions: pdfjsLib.GlobalWorkerOptions,
    getDocument(src: any) {
      const params =
        typeof src === 'string' || src instanceof URL
          ? { url: src, isEvalSupported: false }
          : src instanceof Uint8Array || src instanceof ArrayBuffer
          ? { data: src, isEvalSupported: false }
          : { ...src, isEvalSupported: false };
      return pdfjsLib.getDocument(params);
    },
  };
}

/**
 * Convenience helper to open a PDF document safely with `isEvalSupported: false`.
 */
export function getPdfDocumentSafe(params: Record<string, any>) {
  ensureWorkerConfigured();
  return pdfjsLib.getDocument({
    ...params,
    isEvalSupported: false,
  } as any);
}

export { pdfjsLib };
