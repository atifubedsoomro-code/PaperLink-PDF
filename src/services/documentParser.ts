import { PDFDocument } from 'pdf-lib';
import { UploadedDocInfo } from '../types';
import { getBundledPdfJs } from './pdfjsClient';
import { convertWordToPdf, convertTextToPdf } from './pdfToolkit';
import { validateUploadedFile, classifyPdfError } from './fileValidation';

function cloneArrayBuffer(buf: ArrayBuffer): ArrayBuffer {
  if (!buf || buf.byteLength === 0) {
    throw new Error('Document buffer is empty or detached. Please re-upload the file.');
  }
  return new Uint8Array(buf).slice().buffer;
}

export async function parseUploadedDocument(file: File): Promise<UploadedDocInfo> {
  const validation = await validateUploadedFile(file, ['pdf', 'docx', 'doc', 'text']);
  if (!validation.ok) {
    throw new Error(validation.error || `"${file.name}" failed file validation.`);
  }

  const extension = file.name.split('.').pop()?.toLowerCase() || '';
  const arrayBuffer = new Uint8Array(await file.arrayBuffer()).slice().buffer;

  const baseInfo: UploadedDocInfo = {
    id: `doc_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`,
    file,
    name: file.name,
    size: file.size,
    type: file.type,
    extension,
  };

  try {
    if (extension === 'pdf') {
      let pdfDoc: PDFDocument;
      try {
        pdfDoc = await PDFDocument.load(cloneArrayBuffer(arrayBuffer));
      } catch (loadErr: any) {
        throw new Error(classifyPdfError(loadErr, file.name));
      }
      const pageCount = pdfDoc.getPageCount();
      if (pageCount === 0) {
        throw new Error(`"${file.name}" has 0 pages or is corrupt.`);
      }
      const title = pdfDoc.getTitle();

      let renderedPagePreviews: string[] = [];
      let extractedText = '';
      try {
        const extracted = await renderPdfPagesAndExtractText(cloneArrayBuffer(arrayBuffer));
        renderedPagePreviews = extracted.pageImageUrls;
        extractedText = extracted.extractedText;
      } catch (e) {
        console.warn('Page preview extraction skipped:', e);
      }

      return {
        ...baseInfo,
        pageCount,
        extractedTitle: title || cleanFileName(file.name),
        extractedText: extractedText || undefined,
        pdfArrayBuffer: cloneArrayBuffer(arrayBuffer),
        renderedPagePreviews,
      };
    }

    if (extension === 'docx') {
      const mammoth = await import('mammoth');
      const result = await mammoth.extractRawText({ arrayBuffer: cloneArrayBuffer(arrayBuffer) });
      const rawText = result.value || '';
      const lines = rawText.split('\n').map((l) => l.trim()).filter(Boolean);
      const firstLine = lines[0] || '';
      const wordCount = rawText.split(/\s+/).filter(Boolean).length;
      const sampleSnippet = lines.join(' ').replace(/\s+/g, ' ').slice(0, 4000);

      // Automatically convert .docx into a real paginated PDF buffer so downloads & previews include all pages!
      let pdfArrayBuffer: ArrayBuffer | undefined;
      let pageCount = Math.max(1, Math.ceil(wordCount / 400));
      let renderedPagePreviews: string[] = [];

      try {
        const converted = await convertWordToPdf(file, 'a4');
        pdfArrayBuffer = new Uint8Array(converted.bytes).slice().buffer;
        pageCount = converted.pageCount;
        renderedPagePreviews = await renderPdfPages(pdfArrayBuffer);
      } catch (convErr) {
        console.warn('Auto Word-to-PDF conversion notice (falling back to text summary):', convErr);
      }

      return {
        ...baseInfo,
        pageCount,
        wordCount,
        extractedTitle: firstLine.length < 90 && firstLine.length > 3 ? firstLine : cleanFileName(file.name),
        extractedText: sampleSnippet,
        pdfArrayBuffer,
        renderedPagePreviews,
        convertedFromSource: !!pdfArrayBuffer,
      };
    }

    if (['txt', 'md', 'rtf'].includes(extension)) {
      const text = new TextDecoder('utf-8').decode(arrayBuffer);
      const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
      const wordCount = text.split(/\s+/).filter(Boolean).length;
      const sampleSnippet = lines.join(' ').replace(/\s+/g, ' ').slice(0, 4000);

      let pdfArrayBuffer: ArrayBuffer | undefined;
      let pageCount = Math.max(1, Math.ceil(wordCount / 400));
      let renderedPagePreviews: string[] = [];

      try {
        const converted = await convertTextToPdf(text, file.name, 'a4');
        pdfArrayBuffer = new Uint8Array(converted.bytes).slice().buffer;
        pageCount = converted.pageCount;
        renderedPagePreviews = await renderPdfPages(pdfArrayBuffer);
      } catch (convErr) {
        console.warn('Auto Text-to-PDF conversion notice:', convErr);
      }

      return {
        ...baseInfo,
        pageCount,
        wordCount,
        extractedTitle: lines[0]?.slice(0, 80) || cleanFileName(file.name),
        extractedText: sampleSnippet,
        pdfArrayBuffer,
        renderedPagePreviews,
        convertedFromSource: !!pdfArrayBuffer,
      };
    }
  } catch (err) {
    console.warn('Could not parse document details, using defaults:', err);
  }

  return {
    ...baseInfo,
    extractedTitle: cleanFileName(file.name),
  };
}

export function cleanFileName(name: string): string {
  const withoutExt = name.replace(/\.[^/.]+$/, '');
  const cleaned = withoutExt
    .replace(/[-_]+/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .trim();
  return cleaned
    .split(' ')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

declare global {
  interface Window {
    pdfjsLib?: any;
  }
}

async function renderPdfPagesAndExtractText(
  arrayBuffer: ArrayBuffer,
  maxPages = 12
): Promise<{ pageImageUrls: string[]; extractedText: string }> {
  if (typeof window === 'undefined' || !arrayBuffer || arrayBuffer.byteLength === 0) {
    return { pageImageUrls: [], extractedText: '' };
  }

  try {
    const pdfjsLib = getBundledPdfJs();
    const safeBuffer = cloneArrayBuffer(arrayBuffer);
    const loadingTask = pdfjsLib.getDocument({
      data: safeBuffer,
      useSystemFonts: true,
      isEvalSupported: false,
    });

    const pdf = await loadingTask.promise;
    const totalPages = Math.min(pdf.numPages, maxPages);
    const pageImageUrls: string[] = [];
    const textChunks: string[] = [];

    for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
      try {
        const page = await pdf.getPage(pageNum);
        if (pageNum <= 5 && textChunks.join(' ').length < 4000) {
          try {
            const textContent = await page.getTextContent();
            const pageStr = (textContent?.items || [])
              .map((item: any) => (typeof item?.str === 'string' ? item.str : ''))
              .join(' ')
              .replace(/\s+/g, ' ')
              .trim();
            if (pageStr) textChunks.push(pageStr);
          } catch {
            // ignore per-page text extraction errors
          }
        }

        const viewport = page.getViewport({ scale: 1.0 });
        const canvas = document.createElement('canvas');
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          await page.render({ canvasContext: ctx, viewport }).promise;
          pageImageUrls.push(canvas.toDataURL('image/jpeg', 0.85));
        }
      } catch (pageErr) {
        console.warn(`Failed rendering page ${pageNum}:`, pageErr);
      }
    }

    return {
      pageImageUrls,
      extractedText: textChunks.join(' ').slice(0, 4000),
    };
  } catch (err) {
    console.warn('PDF page rendering caught error (safe fallback):', err);
    return { pageImageUrls: [], extractedText: '' };
  }
}

/**
 * Render PDF pages onto canvas and return data URLs for multi-page print preview.
 */
export async function renderPdfPages(arrayBuffer: ArrayBuffer, maxPages = 12): Promise<string[]> {
  const result = await renderPdfPagesAndExtractText(arrayBuffer, maxPages);
  return result.pageImageUrls;
}

/**
 * Lightweight full-text extractor for AI analysis tools (skips canvas rendering).
 */
export async function extractDocumentText(
  file: File,
  maxChars = 50_000,
  maxPdfPages = 40
): Promise<{ text: string; pageCount?: number }> {
  const extension = file.name.split('.').pop()?.toLowerCase() || '';

  if (file.type === 'text/plain' || ['txt', 'md', 'csv', 'rtf'].includes(extension)) {
    const raw = await file.text();
    return { text: raw.slice(0, maxChars) };
  }

  const arrayBuffer = new Uint8Array(await file.arrayBuffer()).slice().buffer;

  if (extension === 'docx') {
    const mammoth = await import('mammoth');
    const result = await mammoth.extractRawText({ arrayBuffer: cloneArrayBuffer(arrayBuffer) });
    return { text: (result.value || '').slice(0, maxChars) };
  }

  if (extension === 'pdf' || file.type === 'application/pdf') {
    const pdfjsLib = getBundledPdfJs();
    const loadingTask = pdfjsLib.getDocument({
      data: cloneArrayBuffer(arrayBuffer),
      useSystemFonts: true,
      isEvalSupported: false,
    });
    const pdf = await loadingTask.promise;
    const totalPages = Math.min(pdf.numPages, maxPdfPages);
    const chunks: string[] = [];
    let totalLen = 0;

    for (let pageNum = 1; pageNum <= totalPages && totalLen < maxChars; pageNum++) {
      try {
        const page = await pdf.getPage(pageNum);
        const textContent = await page.getTextContent();
        const pageStr = (textContent?.items || [])
          .map((item: any) => (typeof item?.str === 'string' ? item.str : ''))
          .join(' ')
          .replace(/\s+/g, ' ')
          .trim();
        if (pageStr) {
          chunks.push(pageStr);
          totalLen += pageStr.length + 2;
        }
      } catch {
        // skip unreadable page
      }
    }

    return {
      text: chunks.join('\n\n').slice(0, maxChars),
      pageCount: pdf.numPages,
    };
  }

  throw new Error(`Unsupported document format for text extraction: "${file.name}".`);
}

