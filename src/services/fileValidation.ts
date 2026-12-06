/**
 * Shared client-side upload validation:
 * - Enforces the 50 MB file-size limit across all uploaders.
 * - Verifies actual file type via magic bytes (not just filename extension or MIME).
 * - Formats consistent inline errors with file name + reason, including
 *   password-protected and corrupt PDF detection.
 */

export const MAX_UPLOAD_BYTES = 50 * 1024 * 1024; // 50 MB
export const MAX_UPLOAD_LABEL = '50 MB';

export type AllowedFileKind =
  | 'pdf'
  | 'docx'
  | 'doc'
  | 'xlsx'
  | 'xls'
  | 'pptx'
  | 'ppt'
  | 'text'
  | 'image'
  | 'video'
  | 'zip';

export interface FileValidationResult {
  ok: boolean;
  error?: string;
}

function formatSizeMb(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function hasPrefix(bytes: Uint8Array, sig: number[], offset = 0): boolean {
  if (bytes.length < offset + sig.length) return false;
  for (let i = 0; i < sig.length; i++) {
    if (bytes[offset + i] !== sig[i]) return false;
  }
  return true;
}

function matchesAscii(bytes: Uint8Array, text: string, offset = 0): boolean {
  if (bytes.length < offset + text.length) return false;
  for (let i = 0; i < text.length; i++) {
    if (bytes[offset + i] !== text.charCodeAt(i)) return false;
  }
  return true;
}

async function readHeaderBytes(file: File, length = 64): Promise<Uint8Array> {
  const slice = file.slice(0, Math.min(file.size, length));
  const buf = await slice.arrayBuffer();
  return new Uint8Array(buf);
}

function isPdfMagic(b: Uint8Array): boolean {
  // Allow up to 16 bytes of leading whitespace / BOM before %PDF-
  const maxScan = Math.min(16, Math.max(0, b.length - 5));
  for (let i = 0; i <= maxScan; i++) {
    if (matchesAscii(b, '%PDF-', i)) return true;
  }
  return false;
}

function isZipMagic(b: Uint8Array): boolean {
  return (
    hasPrefix(b, [0x50, 0x4b, 0x03, 0x04]) || // PK..
    hasPrefix(b, [0x50, 0x4b, 0x05, 0x06]) || // empty zip
    hasPrefix(b, [0x50, 0x4b, 0x07, 0x08])    // spanned zip
  );
}

function isOle2Magic(b: Uint8Array): boolean {
  return hasPrefix(b, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);
}

function isImageMagic(b: Uint8Array): boolean {
  if (hasPrefix(b, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return true; // PNG
  if (hasPrefix(b, [0xff, 0xd8, 0xff])) return true; // JPEG
  if (matchesAscii(b, 'GIF87a') || matchesAscii(b, 'GIF89a')) return true; // GIF
  if (matchesAscii(b, 'RIFF', 0) && matchesAscii(b, 'WEBP', 8)) return true; // WebP
  if (hasPrefix(b, [0x42, 0x4d])) return true; // BMP
  if (hasPrefix(b, [0x00, 0x00, 0x01, 0x00]) || hasPrefix(b, [0x00, 0x00, 0x02, 0x00])) return true; // ICO/CUR
  if (hasPrefix(b, [0x49, 0x49, 0x2a, 0x00]) || hasPrefix(b, [0x4d, 0x4d, 0x00, 0x2a])) return true; // TIFF
  if (matchesAscii(b, 'ftyp', 4)) return true; // AVIF / HEIC / HEIF
  // SVG (plain XML text starting with <svg or <?xml)
  const headText = new TextDecoder('utf-8', { fatal: false }).decode(b).trimStart().toLowerCase();
  if (headText.startsWith('<svg') || (headText.startsWith('<?xml') && !b.includes(0))) return true;
  return false;
}

function isVideoMagic(b: Uint8Array): boolean {
  if (matchesAscii(b, 'ftyp', 4)) return true; // MP4 / MOV / M4V / 3GP
  if (hasPrefix(b, [0x1a, 0x45, 0xdf, 0xa3])) return true; // WebM / MKV
  if (matchesAscii(b, 'RIFF', 0) && matchesAscii(b, 'AVI ', 8)) return true; // AVI
  if (matchesAscii(b, 'OggS', 0)) return true; // OGG / OGV
  if (hasPrefix(b, [0x46, 0x4c, 0x56, 0x01])) return true; // FLV
  return false;
}

function isLikelyText(b: Uint8Array): boolean {
  if (b.length === 0) return false;
  // UTF-16 BOM is acceptable for text
  if (hasPrefix(b, [0xff, 0xfe]) || hasPrefix(b, [0xfe, 0xff])) return true;
  // Reject binary control bytes (NUL, etc.)
  for (let i = 0; i < b.length; i++) {
    const c = b[i];
    if (c === 0) return false;
  }
  return true;
}

function getExtension(name: string): string {
  const m = name.toLowerCase().match(/\.([a-z0-9]+)$/);
  return m ? m[1] : '';
}

function describeAllowedKinds(kinds: AllowedFileKind[]): string {
  const labels = new Set<string>();
  for (const k of kinds) {
    if (k === 'pdf') labels.add('PDF');
    else if (k === 'docx' || k === 'doc') labels.add('Word (.docx/.doc)');
    else if (k === 'xlsx' || k === 'xls') labels.add('Excel (.xlsx/.xls)');
    else if (k === 'pptx' || k === 'ppt') labels.add('PowerPoint (.pptx/.ppt)');
    else if (k === 'text') labels.add('TXT/MD/CSV/RTF');
    else if (k === 'image') labels.add('Image (PNG/JPG/WebP/GIF)');
    else if (k === 'video') labels.add('Video (MP4/WebM/MOV)');
    else if (k === 'zip') labels.add('ZIP');
  }
  return Array.from(labels).join(', ');
}

export async function validateUploadedFile(
  file: File,
  allowedKinds: AllowedFileKind[],
  opts?: { maxBytes?: number; maxLabel?: string }
): Promise<FileValidationResult> {
  const maxBytes = opts?.maxBytes ?? MAX_UPLOAD_BYTES;
  const maxLabel = opts?.maxLabel ?? (maxBytes === MAX_UPLOAD_BYTES ? MAX_UPLOAD_LABEL : formatSizeMb(maxBytes));

  if (!file) {
    return { ok: false, error: 'No file selected.' };
  }

  if (file.size === 0) {
    return {
      ok: false,
      error: `"${file.name}" is empty (0 bytes) and cannot be processed.`,
    };
  }

  if (file.size > maxBytes) {
    return {
      ok: false,
      error: `"${file.name}" (${formatSizeMb(file.size)}) exceeds the ${maxLabel} file size limit.`,
    };
  }

  const ext = getExtension(file.name);
  let header: Uint8Array;
  try {
    header = await readHeaderBytes(file, 64);
  } catch {
    return {
      ok: false,
      error: `"${file.name}" could not be read. Check file permissions or try re-saving it.`,
    };
  }

  const matchesKind = (kind: AllowedFileKind): boolean => {
    switch (kind) {
      case 'pdf':
        return isPdfMagic(header);
      case 'docx':
        return isZipMagic(header) && (ext === 'docx' || ext === 'docm' || ext === 'dotx' || ext === '');
      case 'xlsx':
        return isZipMagic(header) && (ext === 'xlsx' || ext === 'xlsm' || ext === '');
      case 'pptx':
        return isZipMagic(header) && (ext === 'pptx' || ext === 'pptm' || ext === '');
      case 'doc':
        return (
          (isOle2Magic(header) || isZipMagic(header) || matchesAscii(header, '{\\rtf')) &&
          (ext === 'doc' || ext === 'rtf' || ext === '')
        );
      case 'xls':
        return (isOle2Magic(header) || isZipMagic(header)) && (ext === 'xls' || ext === '');
      case 'ppt':
        return (isOle2Magic(header) || isZipMagic(header)) && (ext === 'ppt' || ext === '');
      case 'zip':
        return isZipMagic(header);
      case 'image':
        return isImageMagic(header);
      case 'video':
        return isVideoMagic(header);
      case 'text': {
        const textExts = new Set(['txt', 'md', 'markdown', 'csv', 'tsv', 'rtf', 'json', 'html', 'htm', 'xml', 'log']);
        if (ext && !textExts.has(ext)) return false;
        return isLikelyText(header);
      }
      default:
        return false;
    }
  };

  if (allowedKinds.some(matchesKind)) {
    return { ok: true };
  }

  // Tailored message when a file claims to be a PDF by extension but lacks %PDF- magic bytes
  if (ext === 'pdf' && allowedKinds.includes('pdf') && !isPdfMagic(header)) {
    return {
      ok: false,
      error: `"${file.name}" is not a valid PDF (corrupt file or invalid header bytes).`,
    };
  }

  if (
    (ext === 'docx' || ext === 'xlsx' || ext === 'pptx') &&
    !isZipMagic(header) &&
    !isOle2Magic(header)
  ) {
    return {
      ok: false,
      error: `"${file.name}" appears corrupt or renamed — its file contents do not match .${ext}.`,
    };
  }

  return {
    ok: false,
    error: `"${file.name}" has an unsupported or invalid file format. Expected: ${describeAllowedKinds(allowedKinds)}.`,
  };
}

export async function validateUploadedFiles(
  files: FileList | File[],
  allowedKinds: AllowedFileKind[],
  opts?: { maxBytes?: number; maxLabel?: string }
): Promise<{ valid: File[]; errors: string[] }> {
  const list = Array.from(files);
  const valid: File[] = [];
  const errors: string[] = [];

  for (const file of list) {
    const res = await validateUploadedFile(file, allowedKinds, opts);
    if (res.ok) {
      valid.push(file);
    } else if (res.error) {
      errors.push(res.error);
    }
  }

  return { valid, errors };
}

/**
 * Normalizes pdf.js / pdf-lib errors into consistent, human-friendly inline
 * messages that always distinguish password-protected vs. corrupt PDFs.
 */
export function classifyPdfError(err: unknown, fileName?: string): string {
  const raw =
    err instanceof Error
      ? `${err.name}: ${err.message}`
      : typeof err === 'string'
      ? err
      : '';
  const lower = raw.toLowerCase();
  const label = fileName ? `"${fileName}"` : 'This PDF';

  if (
    lower.includes('passwordexception') ||
    lower.includes('no password given') ||
    lower.includes('incorrect password') ||
    lower.includes('encrypted') ||
    lower.includes('is encrypted') ||
    lower.includes('password required') ||
    lower.includes('password-protected')
  ) {
    if (lower.includes('incorrect password')) {
      return `${label}: Incorrect password. Please enter the right password and try again.`;
    }
    return `${label} is password-protected. Unlock it first in the Protect / Unlock PDF tool (or enter its password).`;
  }

  if (
    lower.includes('invalidpdfexception') ||
    lower.includes('invalid pdf') ||
    lower.includes('no pdf header') ||
    lower.includes('missing pdf header') ||
    lower.includes('xref') ||
    lower.includes('startxref') ||
    lower.includes('corrupt') ||
    lower.includes('unexpected end of') ||
    lower.includes('truncated') ||
    lower.includes('failed to parse pdf') ||
    lower.includes('bad endobj') ||
    lower.includes('formaterror')
  ) {
    return `${label} appears to be corrupt or damaged and could not be read as a valid PDF.`;
  }

  const cleanMsg = err instanceof Error ? err.message.trim() : '';
  if (cleanMsg) {
    return fileName && !cleanMsg.includes(fileName) ? `${label}: ${cleanMsg}` : cleanMsg;
  }
  return `${label} could not be processed. Please make sure it is a valid, unprotected PDF under ${MAX_UPLOAD_LABEL}.`;
}
