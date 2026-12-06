import { PDFDocument, PDFPage, PDFFont, rgb, degrees, StandardFonts } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import { AppliedPdfStamp, CoverData, CoverDraggableKey, FontStyle, PdfStampPlacement } from '../types';
import { COVER_THEMES } from '../constants/themes';
import {
  computeCoverRenderSignature,
  getCoverFontCssFamily,
  normalizeLayoutStyle,
  NormalizedCoverLayout,
  parseSummaryLines,
  resolveAutoLayoutCoverMetrics,
  resolveEffectiveColors,
} from '../utils/coverFormatting';
import { renderCustomTextStampDataUrl } from '../utils/stampRenderer';

/**
 * Standard paper dimensions in PDF points (72 points per inch)
 */
export const PAPER_SIZES = {
  a4: { width: 595.28, height: 841.89 }, // 210mm x 297mm
  letter: { width: 612.0, height: 792.0 }, // 8.5" x 11"
};

/** Reference preview width in CoverPreview.tsx so every point scales 1:1 */
const PREVIEW_PAPER_W = 500;

const HAS_NON_WINANSI_RE = /[^\x09\x0A\x0D\x20-\xFF]/;
const HAS_RTL_RE = /[\u0591-\u07FF\uFB1D-\uFDFD\uFE70-\uFEFC]/;

function hexToCss(hex?: string, fallback = '#000000'): string {
  return hex && hex.startsWith('#') && hex.length >= 7 ? hex : fallback;
}

function hexToPdfRgb(hex?: string, fallback = '#000000') {
  const target = hexToCss(hex, fallback);
  const cleanHex = target.replace('#', '');
  const r = parseInt(cleanHex.substring(0, 2), 16) / 255;
  const g = parseInt(cleanHex.substring(2, 4), 16) / 255;
  const b = parseInt(cleanHex.substring(4, 6), 16) / 255;
  return rgb(isNaN(r) ? 0 : r, isNaN(g) ? 0 : g, isNaN(b) ? 0 : b);
}

/**
 * Normalizes smart punctuation for WinAnsi vector drawing when canvas fallback is unavailable.
 */
function sanitizeWinAnsiText(text?: string): string {
  if (!text) return '';
  return text
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/[\u2022\u25CF\u00B7]/g, '-')
    .replace(/[^\x00-\xFF]/g, ' ')
    .trim();
}

function getCssFontFamily(fontStyle: FontStyle): string {
  return getCoverFontCssFamily(fontStyle);
}

function dataUrlToUint8Array(dataUrl: string): Uint8Array {
  const base64 = dataUrl.split(',')[1] || '';
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

function drawDashedRect(
  page: PDFPage,
  x: number,
  y: number,
  width: number,
  height: number,
  borderWidth: number,
  color: ReturnType<typeof rgb>,
  dash = 8,
  gap = 5
) {
  const drawDashedLine = (x1: number, y1: number, x2: number, y2: number) => {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    if (len <= 0) return;
    const ux = dx / len;
    const uy = dy / len;
    let pos = 0;
    while (pos < len) {
      const segEnd = Math.min(len, pos + dash);
      page.drawLine({
        start: { x: x1 + ux * pos, y: y1 + uy * pos },
        end: { x: x1 + ux * segEnd, y: y1 + uy * segEnd },
        thickness: borderWidth,
        color,
      });
      pos += dash + gap;
    }
  };
  drawDashedLine(x, y + height, x + width, y + height);
  drawDashedLine(x + width, y + height, x + width, y);
  drawDashedLine(x + width, y, x, y);
  drawDashedLine(x, y, x, y + height);
}

function wrapLinesWithCanvasCtx(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const paragraphs = text.replace(/\r\n/g, '\n').split('\n');
  const lines: string[] = [];
  for (const para of paragraphs) {
    const words = para.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push('');
      continue;
    }
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        if (current) {
          lines.push(current);
          current = word;
        } else {
          let chunk = '';
          for (const ch of Array.from(word)) {
            if (ctx.measureText(chunk + ch).width > maxWidth && chunk) {
              lines.push(chunk);
              chunk = ch;
            } else {
              chunk += ch;
            }
          }
          current = chunk;
        }
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

interface MeasuredCanvasBlock {
  lines: string[];
  width: number;
  height: number;
  dataUrl: string;
}

function renderRichTextBlockToPng(options: {
  text: string;
  maxWidth: number;
  fontSize: number;
  lineHeight: number;
  fontWeight: number;
  italic?: boolean;
  underline?: boolean;
  uppercase?: boolean;
  fontFamily: string;
  colorHex: string;
  opacity?: number;
  align: 'left' | 'center' | 'right';
}): MeasuredCanvasBlock | null {
  if (typeof document === 'undefined' || !options.text) return null;

  const contentText = options.uppercase ? options.text.toUpperCase() : options.text;
  const canvas = document.createElement('canvas');
  const measureCtx = canvas.getContext('2d');
  if (!measureCtx) return null;

  const fontPrefix = `${options.italic ? 'italic ' : ''}${options.fontWeight} ${options.fontSize}px ${options.fontFamily}`;
  measureCtx.font = fontPrefix;

  const lines = wrapLinesWithCanvasCtx(measureCtx, contentText, Math.max(16, options.maxWidth));
  if (lines.length === 0) return null;

  const metrics = measureCtx.measureText('Hg');
  const ascent = metrics.fontBoundingBoxAscent ?? options.fontSize * 0.78;
  const descent = metrics.fontBoundingBoxDescent ?? options.fontSize * 0.22;
  const halfLeading = Math.max(0, (options.lineHeight - (ascent + descent)) / 2);
  const firstBaselineY = halfLeading + ascent;

  const scale = 3.5;
  const blockW = Math.max(12, Math.ceil(options.maxWidth));
  const blockH = Math.max(
    12,
    Math.ceil(lines.length * options.lineHeight + Math.max(2, options.fontSize * 0.14))
  );

  canvas.width = Math.ceil(blockW * scale);
  canvas.height = Math.ceil(blockH * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.scale(scale, scale);
  ctx.font = fontPrefix;
  ctx.fillStyle = options.colorHex;
  ctx.strokeStyle = options.colorHex;
  ctx.globalAlpha = options.opacity ?? 1;
  ctx.textBaseline = 'alphabetic';

  lines.forEach((line, idx) => {
    if (!line) return;
    const isRtl = HAS_RTL_RE.test(line);
    ctx.direction = isRtl ? 'rtl' : 'ltr';
    const baselineY = firstBaselineY + idx * options.lineHeight;
    let drawX = 0;
    if (options.align === 'center') {
      ctx.textAlign = 'center';
      drawX = blockW / 2;
    } else if (options.align === 'right' || isRtl) {
      ctx.textAlign = 'right';
      drawX = blockW;
    } else {
      ctx.textAlign = 'left';
      drawX = 0;
    }
    ctx.fillText(line, drawX, baselineY);

    if (options.underline) {
      const measuredW = Math.min(blockW, ctx.measureText(line).width);
      const uY = baselineY + Math.max(1.2, options.fontSize * 0.14);
      const uStart =
        options.align === 'center'
          ? (blockW - measuredW) / 2
          : options.align === 'right' || isRtl
          ? blockW - measuredW
          : 0;
      ctx.lineWidth = Math.max(1, options.fontSize * 0.065);
      ctx.beginPath();
      ctx.moveTo(uStart, uY);
      ctx.lineTo(uStart + measuredW, uY);
      ctx.stroke();
    }
  });

  return {
    lines,
    width: blockW,
    height: blockH,
    dataUrl: canvas.toDataURL('image/png'),
  };
}

function renderSummaryBlockToPng(options: {
  rawSummary: string;
  maxWidth: number;
  fontSize: number;
  lineHeight: number;
  fontWeight: number;
  italic?: boolean;
  underline?: boolean;
  fontFamily: string;
  textColorHex: string;
  accentColorHex: string;
  centered: boolean;
  scalePt: number;
}): { width: number; height: number; dataUrl: string } | null {
  if (typeof document === 'undefined' || !options.rawSummary) return null;
  const parsed = parseSummaryLines(options.rawSummary);
  if (parsed.length === 0) return null;

  const canvas = document.createElement('canvas');
  const measureCtx = canvas.getContext('2d');
  if (!measureCtx) return null;

  const normalFont = `${options.italic ? 'italic ' : ''}${options.fontWeight} ${options.fontSize}px ${options.fontFamily}`;
  const boldMarkerFont = `${options.italic ? 'italic ' : ''}700 ${options.fontSize}px ${options.fontFamily}`;
  measureCtx.font = normalFont;
  const metrics = measureCtx.measureText('Hg');
  const ascent = metrics.fontBoundingBoxAscent ?? options.fontSize * 0.78;
  const descent = metrics.fontBoundingBoxDescent ?? options.fontSize * 0.22;
  const halfLeading = Math.max(0, (options.lineHeight - (ascent + descent)) / 2);

  const blockW = Math.max(20, Math.ceil(options.maxWidth));
  const blankGap = 6 * options.scalePt;
  const lineGap = 3 * options.scalePt;
  const indentUnit = 12 * options.scalePt;
  const markerGap = 6 * options.scalePt;

  interface LayoutRow {
    y: number;
    kind: 'paragraph' | 'bullet' | 'numbered';
    marker?: string;
    markerW: number;
    indentX: number;
    wrappedLines: string[];
  }

  const rows: LayoutRow[] = [];
  let curY = 0;

  for (const item of parsed) {
    if (item.kind === 'blank') {
      curY += blankGap + lineGap;
      continue;
    }

    const indentX = options.centered ? 0 : item.indentLevel * indentUnit;
    measureCtx.font = boldMarkerFont;
    const markerW = item.marker ? measureCtx.measureText(item.marker).width + markerGap : 0;
    const availW = Math.max(36, blockW - indentX - markerW);

    measureCtx.font = normalFont;
    const wrapped = wrapLinesWithCanvasCtx(measureCtx, item.text, availW);
    const safeWrapped = wrapped.length > 0 ? wrapped : [''];

    rows.push({
      y: curY,
      kind: item.kind,
      marker: item.marker,
      markerW,
      indentX,
      wrappedLines: safeWrapped,
    });

    curY += safeWrapped.length * options.lineHeight + lineGap;
  }

  if (rows.length === 0) return null;

  const blockH = Math.max(12, Math.ceil(curY + options.fontSize * 0.25));
  const dpr = 3.5;
  canvas.width = Math.ceil(blockW * dpr);
  canvas.height = Math.ceil(blockH * dpr);
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.scale(dpr, dpr);
  ctx.textBaseline = 'alphabetic';

  for (const row of rows) {
    const firstBaselineY = row.y + halfLeading + ascent;
    let totalVisualW = 0;
    if (options.centered && row.wrappedLines.length === 1) {
      ctx.font = normalFont;
      totalVisualW = row.markerW + ctx.measureText(row.wrappedLines[0]).width;
    }

    const startX =
      options.centered && row.wrappedLines.length === 1 && row.marker
        ? Math.max(0, (blockW - totalVisualW) / 2)
        : row.indentX;

    if (row.marker) {
      ctx.font = boldMarkerFont;
      ctx.fillStyle = options.accentColorHex;
      ctx.textAlign = 'left';
      ctx.fillText(row.marker, startX, firstBaselineY);
    }

    ctx.font = normalFont;
    ctx.fillStyle = options.textColorHex;
    ctx.strokeStyle = options.textColorHex;

    row.wrappedLines.forEach((line, idx) => {
      if (!line) return;
      const baselineY = firstBaselineY + idx * options.lineHeight;
      const isRtl = HAS_RTL_RE.test(line);
      ctx.direction = isRtl ? 'rtl' : 'ltr';

      let drawX: number;
      if (options.centered && !row.marker) {
        ctx.textAlign = 'center';
        drawX = blockW / 2;
      } else if (isRtl) {
        ctx.textAlign = 'right';
        drawX = blockW;
      } else {
        ctx.textAlign = 'left';
        drawX = startX + row.markerW;
      }

      ctx.fillText(line, drawX, baselineY);

      if (options.underline) {
        const w = Math.min(blockW, ctx.measureText(line).width);
        const uY = baselineY + Math.max(1, options.fontSize * 0.14);
        const uStart =
          options.centered && !row.marker
            ? (blockW - w) / 2
            : isRtl
            ? blockW - w
            : drawX;
        ctx.lineWidth = Math.max(0.9, options.fontSize * 0.065);
        ctx.beginPath();
        ctx.moveTo(uStart, uY);
        ctx.lineTo(uStart + w, uY);
        ctx.stroke();
      }
    });
  }

  return {
    width: blockW,
    height: blockH,
    dataUrl: canvas.toDataURL('image/png'),
  };
}

/**
 * Fetch image bytes as Uint8Array (raw fallback if canvas rendering is unavailable)
 */
async function fetchImageBytes(url: string): Promise<{ bytes: Uint8Array; format: 'jpg' | 'png' } | null> {
  try {
    if (url.startsWith('data:image/')) {
      const parts = url.split(',');
      const mime = parts[0].match(/:(.*?);/)?.[1] || '';
      const bytes = dataUrlToUint8Array(url);
      return { bytes, format: mime.includes('png') ? 'png' : 'jpg' };
    }

    const res = await fetch(url, { mode: 'cors' });
    if (!res.ok) return null;
    const arrayBuffer = await res.arrayBuffer();
    const contentType = res.headers.get('content-type') || '';
    const format = contentType.includes('png') || url.toLowerCase().endsWith('.png') ? 'png' : 'jpg';
    return { bytes: new Uint8Array(arrayBuffer), format };
  } catch (err) {
    console.warn('Could not fetch image for PDF embedding:', err);
    return null;
  }
}

/**
 * Normalize an image to clean PNG/JPG bytes via canvas (supports WebP, SVG, transparent logos/signatures)
 */
async function embedAnyImage(
  pdfDoc: PDFDocument,
  url: string
): Promise<Awaited<ReturnType<typeof pdfDoc.embedPng>> | null> {
  try {
    if (typeof document !== 'undefined') {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.crossOrigin = 'anonymous';
        el.onload = () => resolve(el);
        el.onerror = (e) => reject(e);
        el.src = url;
      });
      const w = img.naturalWidth || img.width;
      const h = img.naturalHeight || img.height;
      if (w > 0 && h > 0) {
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0);
          return await pdfDoc.embedPng(dataUrlToUint8Array(canvas.toDataURL('image/png')));
        }
      }
    }
    const raw = await fetchImageBytes(url);
    if (!raw) return null;
    return raw.format === 'png'
      ? await pdfDoc.embedPng(raw.bytes)
      : await pdfDoc.embedJpg(raw.bytes);
  } catch (err) {
    console.warn('Image embed failed:', err);
    return null;
  }
}

/**
 * Render an image with CSS `object-cover` center-crop mathematics onto a high-DPI canvas
 * so banner images & full-page watermarks never stretch or distort in PDF output.
 */
async function renderCroppedCoverImageBytes(
  url: string,
  targetWidthPt: number,
  targetHeightPt: number,
  options: { withBannerScrim?: boolean; imageOpacity?: number; radiusPt?: number } = {}
): Promise<{ bytes: Uint8Array; format: 'png' | 'jpg' } | null> {
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.crossOrigin = 'anonymous';
      el.onload = () => resolve(el);
      el.onerror = (e) => reject(e);
      el.src = url;
    });

    const dpiScale = 2.5;
    const canvasW = Math.max(1, Math.round(targetWidthPt * dpiScale));
    const canvasH = Math.max(1, Math.round(targetHeightPt * dpiScale));
    const canvas = document.createElement('canvas');
    canvas.width = canvasW;
    canvas.height = canvasH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return await fetchImageBytes(url);

    const naturalW = img.naturalWidth || img.width;
    const naturalH = img.naturalHeight || img.height;
    if (!naturalW || !naturalH) return await fetchImageBytes(url);

    const radiusPx = Math.max(0, (options.radiusPt || 0) * dpiScale);
    if (radiusPx > 0) {
      ctx.beginPath();
      if (typeof ctx.roundRect === 'function') {
        ctx.roundRect(0, 0, canvasW, canvasH, radiusPx);
      } else {
        const r = Math.min(radiusPx, canvasW / 2, canvasH / 2);
        ctx.moveTo(r, 0);
        ctx.arcTo(canvasW, 0, canvasW, canvasH, r);
        ctx.arcTo(canvasW, canvasH, 0, canvasH, r);
        ctx.arcTo(0, canvasH, 0, 0, r);
        ctx.arcTo(0, 0, canvasW, 0, r);
        ctx.closePath();
      }
      ctx.clip();
    }

    const coverScale = Math.max(canvasW / naturalW, canvasH / naturalH);
    const drawW = naturalW * coverScale;
    const drawH = naturalH * coverScale;
    const dx = (canvasW - drawW) / 2;
    const dy = (canvasH - drawH) / 2;

    ctx.save();
    if (options.imageOpacity !== undefined) {
      ctx.globalAlpha = Math.max(0.05, Math.min(1, options.imageOpacity));
    }
    ctx.drawImage(img, dx, dy, drawW, drawH);
    ctx.restore();

    if (options.withBannerScrim) {
      const grad = ctx.createLinearGradient(0, canvasH, 0, 0);
      grad.addColorStop(0, 'rgba(0,0,0,0.70)');
      grad.addColorStop(0.5, 'rgba(0,0,0,0.0)');
      grad.addColorStop(1, 'rgba(0,0,0,0.28)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, canvasW, canvasH);
    }

    const mime = options.radiusPt || !options.withBannerScrim ? 'image/png' : 'image/jpeg';
    const dataUrl = canvas.toDataURL(mime, 0.94);
    return { bytes: dataUrlToUint8Array(dataUrl), format: mime === 'image/png' ? 'png' : 'jpg' };
  } catch {
    return await fetchImageBytes(url);
  }
}

async function renderRoundedBoxPngBytes(
  widthPt: number,
  heightPt: number,
  radiusPt: number,
  fillCss: string,
  borderCss?: string,
  borderWidthPt = 1
): Promise<Uint8Array | null> {
  if (typeof document === 'undefined') return null;
  const dpi = 3.5;
  const cw = Math.max(8, Math.round(widthPt * dpi));
  const ch = Math.max(8, Math.round(heightPt * dpi));
  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.scale(dpi, dpi);
  const bw = borderCss ? borderWidthPt : 0;
  const x = bw / 2;
  const y = bw / 2;
  const w = Math.max(1, widthPt - bw);
  const h = Math.max(1, heightPt - bw);
  const r = Math.max(0, Math.min(radiusPt, w / 2, h / 2));

  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, w, h, r);
  } else {
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  ctx.fillStyle = fillCss;
  ctx.fill();
  if (borderCss) {
    ctx.strokeStyle = borderCss;
    ctx.lineWidth = bw;
    ctx.stroke();
  }
  return dataUrlToUint8Array(canvas.toDataURL('image/png'));
}

async function rasterizeDomSvgChromeToPng(
  svgEl: SVGSVGElement,
  targetW: number,
  targetH: number
): Promise<Uint8Array | null> {
  if (typeof document === 'undefined' || typeof XMLSerializer === 'undefined') return null;
  try {
    const clone = svgEl.cloneNode(true) as SVGSVGElement;
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    const serialized = new XMLSerializer().serializeToString(clone);
    const blob = new Blob([serialized], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = (err) => reject(err);
        el.src = url;
      });
      const dpi = 3.5;
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(targetW * dpi));
      canvas.height = Math.max(1, Math.round(targetH * dprOrScale(dpi)));
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      return dataUrlToUint8Array(canvas.toDataURL('image/png'));
    } finally {
      URL.revokeObjectURL(url);
    }
  } catch (err) {
    console.warn('SVG chrome rasterization failed, using vector/canvas fallback:', err);
    return null;
  }
}

function dprOrScale(n: number): number {
  return n;
}

/**
 * High-DPI Canvas fallback renderer for all 22 architectural templates when DOM element is not mounted.
 */
function renderFallbackChromePngBytes(
  norm: NormalizedCoverLayout,
  paperH500: number,
  targetW: number,
  targetH: number,
  primary: string,
  accent: string,
  isDark: boolean,
  bannerHeightPx?: number
): Uint8Array | null {
  if (typeof document === 'undefined') return null;
  const dpi = 3.5;
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(targetW * dpi));
  canvas.height = Math.max(1, Math.round(targetH * dpi));
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const scaleTo500 = canvas.width / PREVIEW_PAPER_W;
  ctx.scale(scaleTo500, canvas.height / paperH500);

  switch (norm) {
    case 'monolith-split':
      ctx.fillStyle = primary;
      ctx.fillRect(0, 0, 144, paperH500);
      ctx.fillStyle = accent;
      ctx.fillRect(144, 0, 6, paperH500);
      ctx.globalAlpha = 0.28;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(28, 48);
      ctx.lineTo(116, 48);
      ctx.stroke();
      ctx.globalAlpha = 0.92;
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(44, paperH500 - 54, 14, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'magazine-masthead':
      ctx.fillStyle = primary;
      ctx.fillRect(44, 28, 412, 4);
      ctx.globalAlpha = 0.45;
      ctx.fillRect(44, 35, 412, 1.2);
      ctx.globalAlpha = 1;
      ctx.fillStyle = accent;
      ctx.fillRect(206, 44, 88, 16);
      ctx.strokeStyle = primary;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(44, 70);
      ctx.lineTo(456, 70);
      ctx.stroke();
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(44, paperH500 - 26);
      ctx.lineTo(456, paperH500 - 26);
      ctx.stroke();
      break;
    case 'bauhaus-blocks':
      ctx.fillStyle = primary;
      ctx.fillRect(0, 0, 210, 86);
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(420, 48, 68, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(16, 138, 18, 58);
      ctx.fillStyle = primary;
      ctx.fillRect(0, paperH500 - 18, 500, 18);
      ctx.fillStyle = accent;
      ctx.fillRect(340, paperH500 - 18, 160, 18);
      break;
    case 'executive-dossier': {
      const h = bannerHeightPx ?? 168;
      ctx.fillStyle = primary;
      ctx.fillRect(0, 0, 500, h);
      ctx.fillStyle = accent;
      ctx.fillRect(0, h, 500, 5);
      ctx.fillRect(42, paperH500 - 25, 416, 2);
      break;
    }
    case 'nordic-gallery':
      ctx.strokeStyle = primary;
      ctx.globalAlpha = 0.14;
      ctx.strokeRect(24, 24, 452, paperH500 - 48);
      ctx.globalAlpha = 1;
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.5;
      [[24, 24], [476, 24], [24, paperH500 - 24], [476, paperH500 - 24]].forEach(([cx, cy]) => {
        ctx.beginPath();
        ctx.moveTo(cx - 8, cy);
        ctx.lineTo(cx + 8, cy);
        ctx.moveTo(cx, cy - 8);
        ctx.lineTo(cx, cy + 8);
        ctx.stroke();
      });
      ctx.fillStyle = accent;
      ctx.fillRect(24, 110, 6, 44);
      break;
    case 'obsidian-nocturne':
      ctx.strokeStyle = accent;
      ctx.globalAlpha = 0.32;
      ctx.strokeRect(18, 18, 464, paperH500 - 36);
      ctx.globalAlpha = 1;
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(18, 46); ctx.lineTo(18, 18); ctx.lineTo(46, 18);
      ctx.moveTo(454, 18); ctx.lineTo(482, 18); ctx.lineTo(482, 46);
      ctx.moveTo(18, paperH500 - 46); ctx.lineTo(18, paperH500 - 18); ctx.lineTo(46, paperH500 - 18);
      ctx.moveTo(454, paperH500 - 18); ctx.lineTo(482, paperH500 - 18); ctx.lineTo(482, paperH500 - 46);
      ctx.stroke();
      break;
    case 'diagonal-wedge':
      ctx.fillStyle = primary;
      ctx.beginPath();
      ctx.moveTo(270, 0); ctx.lineTo(500, 0); ctx.lineTo(500, 230); ctx.closePath();
      ctx.fill();
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.moveTo(242, 0); ctx.lineTo(264, 0); ctx.lineTo(500, 236); ctx.lineTo(500, 258); ctx.closePath();
      ctx.fill();
      ctx.fillStyle = primary;
      ctx.fillRect(0, paperH500 - 10, 500, 10);
      ctx.fillStyle = accent;
      ctx.fillRect(0, paperH500 - 14, 160, 4);
      break;
    case 'academic-monograph':
      ctx.strokeStyle = primary;
      ctx.lineWidth = 2.2;
      ctx.strokeRect(16, 16, 468, paperH500 - 32);
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1;
      ctx.strokeRect(24, 24, 452, paperH500 - 48);
      ctx.beginPath();
      ctx.moveTo(120, 52); ctx.lineTo(226, 52);
      ctx.moveTo(274, 52); ctx.lineTo(380, 52);
      ctx.stroke();
      ctx.fillStyle = primary;
      ctx.beginPath();
      ctx.moveTo(250, 38); ctx.lineTo(264, 52); ctx.lineTo(250, 66); ctx.lineTo(236, 52); ctx.closePath();
      ctx.fill();
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.moveTo(250, 43); ctx.lineTo(259, 52); ctx.lineTo(250, 61); ctx.lineTo(241, 52); ctx.closePath();
      ctx.fill();
      break;
    case 'crimson-ribbon':
      ctx.fillStyle = primary;
      ctx.beginPath();
      ctx.moveTo(32, 0); ctx.lineTo(78, 0); ctx.lineTo(78, 248); ctx.lineTo(55, 224); ctx.lineTo(32, 248); ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(55, 186, 10, 0, Math.PI * 2);
      ctx.stroke();
      break;
    case 'cad-blueprint':
      ctx.strokeStyle = accent;
      ctx.globalAlpha = 0.14;
      ctx.lineWidth = 0.6;
      for (let x = 20; x < 480; x += 20) {
        ctx.beginPath(); ctx.moveTo(x, 20); ctx.lineTo(x, paperH500 - 20); ctx.stroke();
      }
      for (let y = 20; y < paperH500 - 20; y += 20) {
        ctx.beginPath(); ctx.moveTo(20, y); ctx.lineTo(480, y); ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.strokeStyle = primary;
      ctx.lineWidth = 1.6;
      ctx.strokeRect(20, 20, 460, paperH500 - 40);
      ctx.strokeRect(20, 20, 460, 54);
      ctx.fillStyle = accent;
      ctx.fillRect(20, 74, 460, 3);
      break;
    case 'spine-archive':
      ctx.fillStyle = primary;
      ctx.fillRect(0, 0, 44, paperH500);
      ctx.fillStyle = accent;
      ctx.fillRect(44, 0, 5, paperH500);
      break;
    case 'framed-hero-card': {
      const h = bannerHeightPx ?? 176;
      ctx.fillStyle = primary;
      ctx.fillRect(42, 38, 416, h);
      ctx.fillStyle = accent;
      ctx.fillRect(42, 38 + h + 8, 92, 4);
      break;
    }
    case 'neo-brutalist':
      ctx.fillStyle = primary;
      ctx.fillRect(29, 29, 450, paperH500 - 54);
      ctx.fillStyle = '#fefce8';
      ctx.fillRect(22, 22, 450, paperH500 - 54);
      ctx.strokeStyle = primary;
      ctx.lineWidth = 3.2;
      ctx.strokeRect(22, 22, 450, paperH500 - 54);
      ctx.fillStyle = accent;
      ctx.fillRect(22, 22, 450, 18);
      ctx.strokeRect(22, 22, 450, 18);
      break;
    case 'duplex-horizon': {
      const h = bannerHeightPx ?? Math.round(paperH500 * 0.42);
      ctx.fillStyle = primary;
      ctx.fillRect(0, 0, 500, h);
      ctx.fillStyle = accent;
      ctx.fillRect(0, h, 500, 6);
      break;
    }
    case 'saas-pill-modern':
      ctx.fillStyle = accent;
      ctx.fillRect(44, 28, 44, 6);
      ctx.globalAlpha = 0.35;
      ctx.fillRect(44, paperH500 - 18, 412, 3);
      break;
    case 'royal-charter':
      ctx.strokeStyle = primary;
      ctx.lineWidth = 3;
      ctx.strokeRect(16, 16, 468, paperH500 - 32);
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.2;
      ctx.strokeRect(23, 23, 454, paperH500 - 46);
      ctx.fillStyle = accent;
      ctx.fillRect(236, 42, 28, 28);
      break;
    case 'column-ledger':
      ctx.fillStyle = primary;
      ctx.fillRect(0, 0, 500, 36);
      ctx.fillStyle = accent;
      ctx.fillRect(0, 36, 500, 4);
      ctx.strokeStyle = primary;
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(28, 74); ctx.lineTo(28, paperH500 - 36); ctx.stroke();
      break;
    case 'botanical-curves':
      ctx.fillStyle = primary;
      ctx.globalAlpha = 0.92;
      ctx.beginPath();
      ctx.moveTo(310, 0);
      ctx.bezierCurveTo(310, 105, 395, 190, 500, 190);
      ctx.lineTo(500, 0);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 0.14;
      ctx.beginPath();
      ctx.moveTo(0, paperH500 - 165);
      ctx.bezierCurveTo(95, paperH500 - 165, 168, paperH500 - 92, 168, paperH500);
      ctx.lineTo(0, paperH500);
      ctx.closePath();
      ctx.fill();
      break;
    case 'cyber-terminal':
      ctx.fillStyle = accent;
      ctx.fillRect(0, 0, 500, 5);
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(22, 48); ctx.lineTo(22, 24); ctx.lineTo(52, 24);
      ctx.moveTo(448, 24); ctx.lineTo(478, 24); ctx.lineTo(478, 48);
      ctx.stroke();
      break;
    case 'terracotta-arch':
      ctx.fillStyle = primary;
      ctx.globalAlpha = 0.1;
      ctx.beginPath();
      ctx.arc(250, 128, 115, Math.PI, 0);
      ctx.lineTo(365, 200);
      ctx.lineTo(135, 200);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 0.65;
      ctx.fillRect(44, paperH500 - 26, 412, 3);
      break;
    case 'centered-classic':
      ctx.fillStyle = primary;
      ctx.fillRect(52, 34, 396, 2);
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.moveTo(250, 30); ctx.lineTo(257, 36.5); ctx.lineTo(250, 43); ctx.lineTo(243, 36.5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = primary;
      ctx.globalAlpha = 0.65;
      ctx.fillRect(52, paperH500 - 28, 396, 1);
      break;
    case 'ink-minimal-noir':
    default:
      ctx.fillStyle = accent;
      ctx.fillRect(46, 34, 68, 6);
      ctx.fillStyle = isDark ? '#ffffff' : primary;
      ctx.globalAlpha = 0.2;
      ctx.fillRect(46, paperH500 - 28, 408, 1);
      break;
  }

  return dataUrlToUint8Array(canvas.toDataURL('image/png'));
}

/**
 * Pixel-accurate text wrapper fallback for non-DOM environments.
 */
function wrapTextByWidth(
  text: string,
  font: PDFFont,
  fontSize: number,
  maxWidth: number
): string[] {
  const clean = sanitizeWinAnsiText(text);
  if (!clean) return [];

  const paragraphs = clean.split(/\r?\n/);
  const lines: string[] = [];

  for (const para of paragraphs) {
    const words = para.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push('');
      continue;
    }

    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
        current = candidate;
      } else {
        if (current) {
          lines.push(current);
          current = word;
        } else {
          let chunk = '';
          for (const ch of word) {
            const testChunk = chunk + ch;
            if (font.widthOfTextAtSize(testChunk, fontSize) > maxWidth && chunk) {
              lines.push(chunk);
              chunk = ch;
            } else {
              chunk = testChunk;
            }
          }
          current = chunk;
        }
      }
    }
    if (current) lines.push(current);
  }

  return lines;
}

interface PdfSlotBox {
  x: number;
  topY: number;
  bottomY: number;
  w: number;
  h: number;
}

function measureDomSlotsForPdf(
  coverData: CoverData,
  theme: (typeof COVER_THEMES)[number],
  dims: { width: number; height: number },
  s: number
): {
  slots: Record<string, PdfSlotBox>;
  svgEl: SVGSVGElement | null;
} | null {
  if (typeof document === 'undefined') return null;
  const sheetEl = document.getElementById('printable-cover-sheet');
  if (!sheetEl) return null;

  const expectedSig = computeCoverRenderSignature(coverData, theme);
  const actualSig = sheetEl.getAttribute('data-cover-signature');
  if (actualSig !== expectedSig) return null;

  const sheetRect = sheetEl.getBoundingClientRect();
  if (sheetRect.width < 20 || sheetRect.height < 20) return null;

  const domScale = sheetRect.width / PREVIEW_PAPER_W;
  const slots: Record<string, PdfSlotBox> = {};

  sheetEl.querySelectorAll('[data-cover-slot]').forEach((node) => {
    const key = node.getAttribute('data-cover-slot');
    if (!key) return;
    const r = (node as HTMLElement).getBoundingClientRect();
    if (r.width <= 0 && r.height <= 0) return;
    const pxLeft = (r.left - sheetRect.left) / domScale;
    const pxTop = (r.top - sheetRect.top) / domScale;
    const pxW = r.width / domScale;
    const pxH = r.height / domScale;
    slots[key] = {
      x: pxLeft * s,
      topY: dims.height - pxTop * s,
      bottomY: dims.height - (pxTop + pxH) * s,
      w: pxW * s,
      h: pxH * s,
    };
  });

  const svgEl = sheetEl.querySelector('svg[data-cover-chrome="true"]') as SVGSVGElement | null;
  return { slots, svgEl };
}

/**
 * Generate a standalone high-resolution Cover Page PDF document that matches CoverPreview 1:1.
 * Rasterizes architectural SVG template chrome, honors every user resize/width/spacing slider,
 * and locks every text block, image, QR card, signature, and stamp to measured preview geometry.
 */
export async function generateCoverPagePdf(
  coverData: CoverData,
  qrDataUrl: string,
  options?: { includeFreeQrWatermark?: boolean }
): Promise<PDFDocument> {
  const showFreeQrWatermark = Boolean(options?.includeFreeQrWatermark);
  if (typeof document !== 'undefined' && 'fonts' in document) {
    try {
      await document.fonts.ready;
    } catch {
      // continue if font API rejects
    }
  }

  const theme = COVER_THEMES.find((t) => t.id === coverData.themeId) || COVER_THEMES[0];
  const pdfDoc = await PDFDocument.create();
  pdfDoc.registerFontkit(fontkit);
  pdfDoc.setProducer('PaperLink');
  pdfDoc.setCreator('PaperLink');

  const dims = PAPER_SIZES[coverData.paperSize] || PAPER_SIZES.a4;
  const s = dims.width / PREVIEW_PAPER_W;
  const paperH500 =
    coverData.paperSize === 'letter'
      ? Math.round((PREVIEW_PAPER_W * 792) / 612)
      : Math.round((PREVIEW_PAPER_W * 841.89) / 595.28);
  const page = pdfDoc.addPage([dims.width, dims.height]);

  const autoMetrics = resolveAutoLayoutCoverMetrics(coverData, theme, paperH500);

  const off = (key: CoverDraggableKey) => {
    if (!autoMetrics.allowOffsets) return { dx: 0, dy: 0 };
    const o = coverData.elementOffsets?.[key];
    return {
      dx: (o?.x ?? 0) * s,
      dy: -(o?.y ?? 0) * s,
    };
  };

  const fontHelveticaBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontHelvetica = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontTimesRomanBold = await pdfDoc.embedFont(StandardFonts.TimesRomanBold);
  const fontTimesRoman = await pdfDoc.embedFont(StandardFonts.TimesRoman);
  const fontCourierBold = await pdfDoc.embedFont(StandardFonts.CourierBold);

  const isSerif = coverData.font === 'playfair' || coverData.font === 'merriweather';
  const isMono = coverData.font === 'mono';
  const cssFontFamily = getCssFontFamily(coverData.font);

  const titleFallbackFont = isSerif ? fontTimesRomanBold : isMono ? fontCourierBold : fontHelveticaBold;
  const bodyFallbackFont = isSerif ? fontTimesRoman : isMono ? fontCourierBold : fontHelvetica;
  const bodyBoldFallbackFont = isSerif ? fontTimesRomanBold : isMono ? fontCourierBold : fontHelveticaBold;

  const {
    isDarkModeTheme: isDarkTheme,
    isDuplexHorizon,
    effectiveTitleColor,
    effectiveSubtitleColor,
    effectiveTextColor,
    effectiveBorderColor,
    effectiveBorderWidth,
  } = resolveEffectiveColors(coverData, theme);

  const primaryHex = hexToCss(coverData.primaryColor || theme.primaryColor, '#000000');
  const accentHex = hexToCss(coverData.accentColor || theme.accentColor, '#facc15');
  const titleHex = hexToCss(effectiveTitleColor, isDarkTheme ? '#ffffff' : primaryHex);
  const subtitleHex = hexToCss(effectiveSubtitleColor, accentHex);
  const bodyHex = hexToCss(effectiveTextColor, isDarkTheme ? '#cbd5e1' : '#334155');
  const borderHex = hexToCss(effectiveBorderColor, primaryHex);

  const accentRgb = hexToPdfRgb(accentHex);
  const bgRgb = hexToPdfRgb(theme.backgroundColor, '#ffffff');
  const borderRgb = hexToPdfRgb(borderHex);
  const dividerRgb = hexToPdfRgb(isDarkTheme ? '#334155' : '#cbd5e1');

  const geom = autoMetrics.geom;
  const norm = geom.normalized;
  const isCentered = geom.isCentered;

  const drawRichBlock = async (opts: {
    text: string;
    xLeft: number;
    topY: number;
    maxWidth: number;
    fontSize: number;
    lineHeight: number;
    fontWeight: number;
    italic?: boolean;
    underline?: boolean;
    uppercase?: boolean;
    fontFamily?: string;
    colorHex: string;
    opacity?: number;
    align: 'left' | 'center' | 'right';
    fallbackFont: PDFFont;
  }): Promise<number> => {
    if (!opts.text) return 0;

    if (typeof document !== 'undefined') {
      const rendered = renderRichTextBlockToPng({
        text: opts.text,
        maxWidth: opts.maxWidth,
        fontSize: opts.fontSize,
        lineHeight: opts.lineHeight,
        fontWeight: opts.fontWeight,
        italic: opts.italic,
        underline: opts.underline,
        uppercase: opts.uppercase,
        fontFamily: opts.fontFamily || cssFontFamily,
        colorHex: opts.colorHex,
        opacity: opts.opacity,
        align: opts.align,
      });
      if (rendered) {
        const embedded = await pdfDoc.embedPng(dataUrlToUint8Array(rendered.dataUrl));
        page.drawImage(embedded, {
          x: opts.xLeft,
          y: opts.topY - rendered.height,
          width: rendered.width,
          height: rendered.height,
        });
        return rendered.height;
      }
    }

    const displayTxt = opts.uppercase ? opts.text.toUpperCase() : opts.text;
    const lines = wrapTextByWidth(displayTxt, opts.fallbackFont, opts.fontSize, opts.maxWidth);
    const colorRgb = hexToPdfRgb(opts.colorHex);
    let baselineY = opts.topY - opts.fontSize * 0.9;
    for (const line of lines) {
      if (line) {
        const w = opts.fallbackFont.widthOfTextAtSize(line, opts.fontSize);
        const x =
          opts.align === 'center'
            ? opts.xLeft + (opts.maxWidth - w) / 2
            : opts.align === 'right'
            ? opts.xLeft + opts.maxWidth - w
            : opts.xLeft;
        page.drawText(line, {
          x,
          y: baselineY,
          size: opts.fontSize,
          font: opts.fallbackFont,
          color: colorRgb,
          opacity: opts.opacity,
        });
      }
      baselineY -= opts.lineHeight;
    }
    return lines.length * opts.lineHeight;
  };

  // Attempt exact DOM slot extraction from #printable-cover-sheet (including hidden offscreen Page 1 anchor)
  const domCapture = measureDomSlotsForPdf(coverData, theme, dims, s);

  // 1. Page Background Fill
  page.drawRectangle({
    x: 0,
    y: 0,
    width: dims.width,
    height: dims.height,
    color: bgRgb,
  });

  // 2. Custom Background Watermark / Full Cover Image
  const bgImgUrl =
    coverData.backgroundImageUrl || (coverData.backgroundImageStyle === 'full' ? coverData.imageUrl : undefined);
  if (bgImgUrl) {
    const bgOpacity = Math.max(0.05, Math.min(0.95, coverData.backgroundImageOpacity ?? 0.35));
    const bgImgData = await renderCroppedCoverImageBytes(bgImgUrl, dims.width, dims.height, {
      imageOpacity: bgOpacity,
    });
    if (bgImgData) {
      try {
        const embeddedBg =
          bgImgData.format === 'png'
            ? await pdfDoc.embedPng(bgImgData.bytes)
            : await pdfDoc.embedJpg(bgImgData.bytes);
        page.drawImage(embeddedBg, {
          x: 0,
          y: 0,
          width: dims.width,
          height: dims.height,
        });
      } catch (e) {
        console.warn('Background image embed failed:', e);
      }
    }
  }

  // 3. Architectural SVG Chrome (Rasterized 1:1 from CoverTemplateChrome or high-DPI Canvas Fallback)
  let chromePngBytes =
    domCapture?.svgEl ? await rasterizeDomSvgChromeToPng(domCapture.svgEl, dims.width, dims.height) : null;
  if (!chromePngBytes) {
    chromePngBytes = renderFallbackChromePngBytes(
      norm,
      paperH500,
      dims.width,
      dims.height,
      primaryHex,
      accentHex,
      isDarkTheme,
      autoMetrics.bannerHeightPx
    );
  }
  if (chromePngBytes) {
    try {
      const embeddedChrome = await pdfDoc.embedPng(chromePngBytes);
      page.drawImage(embeddedChrome, {
        x: 0,
        y: 0,
        width: dims.width,
        height: dims.height,
      });
    } catch (e) {
      console.warn('Template chrome embed failed:', e);
    }
  }

  // 3b. Hero / Banner Cover Photo Slot (clipped cleanly to radius & opacity)
  if (geom.heroRect && coverData.imageUrl && !coverData.backgroundImageUrl) {
    const heroSlot = domCapture?.slots.bannerImage ?? {
      x: geom.heroRect.x * s,
      topY: dims.height - geom.heroRect.y * s,
      bottomY: dims.height - (geom.heroRect.y + geom.heroRect.height) * s,
      w: geom.heroRect.width * s,
      h: geom.heroRect.height * s,
    };
    const isDuplexHero = norm === 'duplex-horizon';
    const heroBytes = await renderCroppedCoverImageBytes(coverData.imageUrl, heroSlot.w, heroSlot.h, {
      withBannerScrim: !isDuplexHero,
      imageOpacity: isDuplexHero ? 0.25 : 0.9,
      radiusPt: (geom.heroRect.radius || 0) * s,
    });
    if (heroBytes) {
      try {
        const embHero =
          heroBytes.format === 'png'
            ? await pdfDoc.embedPng(heroBytes.bytes)
            : await pdfDoc.embedJpg(heroBytes.bytes);
        page.drawImage(embHero, {
          x: heroSlot.x,
          y: heroSlot.bottomY,
          width: heroSlot.w,
          height: heroSlot.h,
        });
      } catch (e) {
        console.warn('Hero photo embed failed:', e);
      }
    }
  }

  // 3c. Custom User Page Border Overlay
  const customBorder = coverData.borderStyle || 'none';
  if (customBorder === 'solid') {
    const ins = 14 * s;
    page.drawRectangle({
      x: ins,
      y: ins,
      width: dims.width - ins * 2,
      height: dims.height - ins * 2,
      borderColor: borderRgb,
      borderWidth: effectiveBorderWidth * s,
    });
  } else if (customBorder === 'dashed') {
    const ins = 14 * s;
    drawDashedRect(
      page,
      ins,
      ins,
      dims.width - ins * 2,
      dims.height - ins * 2,
      effectiveBorderWidth * s,
      borderRgb,
      8 * s,
      5 * s
    );
  } else if (customBorder === 'double') {
    const o = 12 * s;
    const i = 17 * s;
    page.drawRectangle({
      x: o,
      y: o,
      width: dims.width - o * 2,
      height: dims.height - o * 2,
      borderColor: borderRgb,
      borderWidth: effectiveBorderWidth * s,
    });
    page.drawRectangle({
      x: i,
      y: i,
      width: dims.width - i * 2,
      height: dims.height - i * 2,
      borderColor: accentRgb,
      borderWidth: 1 * s,
    });
  } else if (customBorder === 'corner-accents') {
    const m = 16 * s;
    const len = 26 * s;
    const th = (effectiveBorderWidth + 1) * s;
    page.drawLine({ start: { x: m, y: dims.height - m }, end: { x: m + len, y: dims.height - m }, thickness: th, color: borderRgb });
    page.drawLine({ start: { x: m, y: dims.height - m }, end: { x: m, y: dims.height - m - len }, thickness: th, color: borderRgb });
    page.drawLine({ start: { x: dims.width - m, y: dims.height - m }, end: { x: dims.width - m - len, y: dims.height - m }, thickness: th, color: borderRgb });
    page.drawLine({ start: { x: dims.width - m, y: dims.height - m }, end: { x: dims.width - m, y: dims.height - m - len }, thickness: th, color: borderRgb });
    page.drawLine({ start: { x: m, y: m }, end: { x: m + len, y: m }, thickness: th, color: borderRgb });
    page.drawLine({ start: { x: m, y: m }, end: { x: m, y: m + len }, thickness: th, color: borderRgb });
    page.drawLine({ start: { x: dims.width - m, y: m }, end: { x: dims.width - m - len, y: m }, thickness: th, color: borderRgb });
    page.drawLine({ start: { x: dims.width - m, y: m }, end: { x: dims.width - m, y: m + len }, thickness: th, color: borderRgb });
  } else if (customBorder === 'inset-frame') {
    const o = 10 * s;
    const i = 20 * s;
    page.drawRectangle({
      x: o,
      y: o,
      width: dims.width - o * 2,
      height: dims.height - o * 2,
      borderColor: borderRgb,
      borderOpacity: 0.9,
      borderWidth: effectiveBorderWidth * s,
    });
    page.drawRectangle({
      x: i,
      y: i,
      width: dims.width - i * 2,
      height: dims.height - i * 2,
      borderColor: accentRgb,
      borderOpacity: 0.65,
      borderWidth: 1 * s,
    });
  }

  // Common Typography & Image Resources
  const rawTitle = (coverData.title || '').trim() || 'Document Title';
  const rawSub = (coverData.subtitle || '').trim();
  const rawSummary = coverData.summary || '';
  const shouldIncludeQr = coverData.includeQr !== false;
  const qrPos = coverData.qrPosition || 'bottom-right';
  const ctaRaw =
    coverData.qrCallToAction || 'Scan with phone camera to view full soft copy on Google Drive.';
  const ctaFontPx = autoMetrics.qrCtaFontSize;

  const syncStampText = coverData.showSyncTimestamp
    ? `Synced ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC`
    : '';
  const verificationParts = [
    coverData.version?.trim() ? `Rev ${coverData.version.trim()}` : '',
    syncStampText,
    coverData.expiryNote?.trim() || '',
  ].filter(Boolean);
  const verificationLine = verificationParts.join(' · ');

  let embeddedLogo: Awaited<ReturnType<typeof pdfDoc.embedPng>> | null = null;
  if (coverData.logoUrl && coverData.logoPosition !== 'qr-center') {
    embeddedLogo = await embedAnyImage(pdfDoc, coverData.logoUrl);
  }

  let embeddedSignature: Awaited<ReturnType<typeof pdfDoc.embedPng>> | null = null;
  if (coverData.signatureUrl) {
    embeddedSignature = await embedAnyImage(pdfDoc, coverData.signatureUrl);
  }

  let embeddedQr: Awaited<ReturnType<typeof pdfDoc.embedPng>> | null = null;
  if (shouldIncludeQr && qrDataUrl) {
    try {
      const qrBytes = await fetch(qrDataUrl).then((r) => r.arrayBuffer());
      embeddedQr = await pdfDoc.embedPng(new Uint8Array(qrBytes));
    } catch (e) {
      console.warn('QR embed error:', e);
    }
  }

  const titlePx = Math.max(16, Math.min(54, autoMetrics.titleFontSize));
  const titleFontSize = titlePx * s;
  const titleLineH = titleFontSize * 1.2;
  const titleWeight = coverData.titleBold === false ? 500 : 800;

  const subPx = Math.max(10, Math.min(26, autoMetrics.subtitleFontSize));
  const subFontSize = subPx * s;
  const subLineH = subFontSize * 1.35;
  const subWeight = coverData.subtitleBold ? 700 : 500;

  const sumPx = Math.max(8, Math.min(22, autoMetrics.summaryFontSize));
  const sumFontSize = sumPx * s;
  const sumLineH = sumFontSize * autoMetrics.summaryLineHeight;
  const sumWeight = coverData.summaryBold ? 700 : 400;

  const metaFontPx = autoMetrics.metaFontSize;
  const headerFontPx = autoMetrics.headerMetaFontSize;

  // ============================================================================
  // PATH A: 1:1 DOM-SLOT ALIGNED EXPORT (Guarantees preview & PDF match identically)
  // ============================================================================
  if (domCapture) {
    const sl = domCapture.slots;

    // Template Specific Header Chrome Overlays
    if ((norm === 'executive-dossier' || norm === 'framed-hero-card') && (coverData.documentId || coverData.organization)) {
      if (sl.bannerDocId && coverData.documentId) {
        if (norm === 'framed-hero-card') {
          const pill = await renderRoundedBoxPngBytes(sl.bannerDocId.w, sl.bannerDocId.h, 4 * s, 'rgba(0,0,0,0.52)');
          if (pill) {
            const embPill = await pdfDoc.embedPng(pill);
            page.drawImage(embPill, { x: sl.bannerDocId.x, y: sl.bannerDocId.bottomY, width: sl.bannerDocId.w, height: sl.bannerDocId.h });
          }
        }
        await drawRichBlock({
          text: coverData.documentId,
          xLeft: sl.bannerDocId.x + (norm === 'framed-hero-card' ? 6 * s : 0),
          topY: sl.bannerDocId.topY - (norm === 'framed-hero-card' ? 1.5 * s : 0),
          maxWidth: Math.max(20, sl.bannerDocId.w),
          fontSize: 10.5 * s,
          lineHeight: 13 * s,
          fontWeight: 600,
          fontFamily: '"JetBrains Mono", monospace',
          colorHex: '#ffffff',
          opacity: 0.92,
          align: 'left',
          fallbackFont: fontCourierBold,
        });
      }
      if (sl.bannerOrg && coverData.organization) {
        if (norm === 'framed-hero-card') {
          const pill = await renderRoundedBoxPngBytes(sl.bannerOrg.w, sl.bannerOrg.h, 4 * s, 'rgba(0,0,0,0.52)');
          if (pill) {
            const embPill = await pdfDoc.embedPng(pill);
            page.drawImage(embPill, { x: sl.bannerOrg.x, y: sl.bannerOrg.bottomY, width: sl.bannerOrg.w, height: sl.bannerOrg.h });
          }
        }
        await drawRichBlock({
          text: coverData.organization,
          uppercase: true,
          xLeft: sl.bannerOrg.x - (norm === 'framed-hero-card' ? 6 * s : 0),
          topY: sl.bannerOrg.topY - (norm === 'framed-hero-card' ? 1.5 * s : 0),
          maxWidth: Math.max(20, sl.bannerOrg.w + 4 * s),
          fontSize: 10.5 * s,
          lineHeight: 13 * s,
          fontWeight: 700,
          colorHex: '#ffffff',
          align: 'right',
          fallbackFont: fontHelveticaBold,
        });
      }
    }

    if (norm === 'magazine-masthead') {
      if (sl.mastheadOrg) {
        await drawRichBlock({
          text: coverData.organization || 'EDITION',
          uppercase: true,
          xLeft: sl.mastheadOrg.x,
          topY: sl.mastheadOrg.topY,
          maxWidth: Math.max(40, sl.mastheadOrg.w + 4 * s),
          fontSize: 10 * s,
          lineHeight: 13 * s,
          fontWeight: 700,
          colorHex: bodyHex,
          align: 'left',
          fallbackFont: fontHelveticaBold,
        });
      }
      if (sl.mastheadBadge) {
        await drawRichBlock({
          text: coverData.documentId || 'OFFICIAL ISSUE',
          uppercase: true,
          xLeft: sl.mastheadBadge.x - 4 * s,
          topY: sl.mastheadBadge.topY,
          maxWidth: Math.max(40, sl.mastheadBadge.w + 8 * s),
          fontSize: 8.5 * s,
          lineHeight: 12 * s,
          fontWeight: 800,
          colorHex: '#ffffff',
          align: 'center',
          fallbackFont: fontHelveticaBold,
        });
      }
      if (sl.mastheadDate && coverData.date) {
        await drawRichBlock({
          text: coverData.date,
          xLeft: sl.mastheadDate.x - 4 * s,
          topY: sl.mastheadDate.topY,
          maxWidth: Math.max(40, sl.mastheadDate.w + 4 * s),
          fontSize: 10 * s,
          lineHeight: 13 * s,
          fontWeight: 700,
          fontFamily: '"JetBrains Mono", monospace',
          colorHex: bodyHex,
          align: 'right',
          fallbackFont: fontCourierBold,
        });
      }
    }

    if (norm === 'cad-blueprint') {
      const drawCadPair = async (
        labelSlot: PdfSlotBox | undefined,
        valSlot: PdfSlotBox | undefined,
        labelText: string,
        valText: string,
        colorHex: string,
        align: 'left' | 'right'
      ) => {
        if (labelSlot) {
          await drawRichBlock({
            text: labelText,
            xLeft: labelSlot.x,
            topY: labelSlot.topY,
            maxWidth: Math.max(30, labelSlot.w + 2 * s),
            fontSize: 8 * s,
            lineHeight: 10 * s,
            fontWeight: 500,
            fontFamily: '"JetBrains Mono", monospace',
            colorHex: bodyHex,
            opacity: 0.55,
            align,
            fallbackFont: fontCourierBold,
          });
        }
        if (valSlot) {
          await drawRichBlock({
            text: valText,
            xLeft: valSlot.x,
            topY: valSlot.topY,
            maxWidth: Math.max(30, valSlot.w + 2 * s),
            fontSize: 9.5 * s,
            lineHeight: 12 * s,
            fontWeight: 700,
            fontFamily: '"JetBrains Mono", monospace',
            colorHex,
            align,
            fallbackFont: fontCourierBold,
          });
        }
      };
      await drawCadPair(sl.cadOrgLabel, sl.cadOrg, 'PROJECT / ORG', coverData.organization || 'SPECIFICATION', primaryHex, 'left');
      await drawCadPair(sl.cadDocLabel, sl.cadDocId, 'DOC REF NO.', coverData.documentId || 'DOC-001', accentHex, 'left');
      await drawCadPair(sl.cadDateLabel, sl.cadDate, 'ISSUE DATE', coverData.date || 'CURRENT', primaryHex, 'right');
    }

    // Logo
    if (embeddedLogo && sl.logo) {
      page.drawImage(embeddedLogo, {
        x: sl.logo.x,
        y: sl.logo.bottomY,
        width: sl.logo.w,
        height: sl.logo.h,
      });
    }

    // Inline Header Meta
    if (sl.headerMeta) {
      page.drawLine({
        start: { x: sl.headerMeta.x, y: sl.headerMeta.bottomY },
        end: { x: sl.headerMeta.x + sl.headerMeta.w, y: sl.headerMeta.bottomY },
        thickness: 0.8 * s,
        color: hexToPdfRgb(isDuplexHorizon ? '#a7f3d0' : isDarkTheme ? '#475569' : '#cbd5e1'),
        opacity: isDuplexHorizon ? 0.35 : 0.65,
      });
    }
    if (sl.headerDocId && coverData.documentId) {
      await drawRichBlock({
        text: coverData.documentId,
        xLeft: sl.headerDocId.x - 1 * s,
        topY: sl.headerDocId.topY,
        maxWidth: Math.max(20, sl.headerDocId.w + 2 * s),
        fontSize: headerFontPx * s,
        lineHeight: headerFontPx * 1.3 * s,
        fontWeight: 600,
        fontFamily: '"JetBrains Mono", monospace',
        colorHex: isDuplexHorizon ? '#a7f3d0' : accentHex,
        align: isCentered ? 'center' : 'left',
        fallbackFont: fontCourierBold,
      });
    }
    if (sl.headerOrg && coverData.organization) {
      await drawRichBlock({
        text: coverData.organization,
        uppercase: true,
        xLeft: sl.headerOrg.x - 2 * s,
        topY: sl.headerOrg.topY,
        maxWidth: Math.max(20, sl.headerOrg.w + 4 * s),
        fontSize: headerFontPx * s,
        lineHeight: headerFontPx * 1.3 * s,
        fontWeight: 700,
        colorHex: isDuplexHorizon || isDarkTheme ? '#ffffff' : '#0f172a',
        align: isCentered ? 'center' : 'right',
        fallbackFont: fontHelveticaBold,
      });
    }

    // Title, Subtitle & Accent Bar
    if (sl.title) {
      await drawRichBlock({
        text: rawTitle,
        xLeft: sl.title.x - 1 * s,
        topY: sl.title.topY,
        maxWidth: Math.max(20, sl.title.w + 2 * s),
        fontSize: titleFontSize,
        lineHeight: titleLineH,
        fontWeight: titleWeight,
        italic: coverData.titleItalic,
        underline: coverData.titleUnderline,
        colorHex: titleHex,
        align: isCentered ? 'center' : 'left',
        fallbackFont: titleFallbackFont,
      });
    }

    if (sl.subtitle && rawSub) {
      await drawRichBlock({
        text: rawSub,
        xLeft: sl.subtitle.x - 1 * s,
        topY: sl.subtitle.topY,
        maxWidth: Math.max(20, sl.subtitle.w + 2 * s),
        fontSize: subFontSize,
        lineHeight: subLineH,
        fontWeight: subWeight,
        italic: coverData.subtitleItalic,
        underline: coverData.subtitleUnderline,
        colorHex: subtitleHex,
        opacity: 0.9,
        align: isCentered ? 'center' : 'left',
        fallbackFont: bodyFallbackFont,
      });
    }

    if (sl.accentBar) {
      page.drawRectangle({
        x: sl.accentBar.x,
        y: sl.accentBar.bottomY,
        width: sl.accentBar.w,
        height: sl.accentBar.h,
        color: accentRgb,
      });
    }

    // Summary Block
    if (sl.summary && rawSummary.trim()) {
      const sumImg = renderSummaryBlockToPng({
        rawSummary,
        maxWidth: Math.max(24, sl.summary.w + 2 * s),
        fontSize: sumFontSize,
        lineHeight: sumLineH,
        fontWeight: sumWeight,
        italic: coverData.summaryItalic,
        underline: coverData.summaryUnderline,
        fontFamily: cssFontFamily,
        textColorHex: bodyHex,
        accentColorHex: accentHex,
        centered: isCentered,
        scalePt: s,
      });
      if (sumImg) {
        const embSum = await pdfDoc.embedPng(dataUrlToUint8Array(sumImg.dataUrl));
        const fitScale = sumImg.height > sl.summary.h + 14 * s ? sl.summary.h / sumImg.height : 1;
        page.drawImage(embSum, {
          x: sl.summary.x,
          y: sl.summary.topY - sumImg.height * fitScale,
          width: sumImg.width * fitScale,
          height: sumImg.height * fitScale,
        });
      }
    }

    // Footer Divider Rule
    if (sl.footerDivider) {
      page.drawLine({
        start: { x: sl.footerDivider.x, y: sl.footerDivider.topY },
        end: { x: sl.footerDivider.x + sl.footerDivider.w, y: sl.footerDivider.topY },
        thickness: 0.85 * s,
        color: dividerRgb,
        opacity: 0.65,
      });
    }

    // Footer Metadata
    const metaRightAligned = shouldIncludeQr && qrPos === 'bottom-left';
    const metaAlign: 'left' | 'center' | 'right' =
      isCentered && !shouldIncludeQr ? 'center' : metaRightAligned ? 'right' : 'left';

    const drawMetaSlot = async (
      slot: PdfSlotBox | undefined,
      text: string,
      fontSizePx: number,
      fontWeight: number,
      colorHex: string,
      opts: { opacity?: number; uppercase?: boolean; mono?: boolean } = {}
    ) => {
      if (!slot || !text) return;
      await drawRichBlock({
        text,
        uppercase: opts.uppercase,
        xLeft: slot.x - 1 * s,
        topY: slot.topY,
        maxWidth: Math.max(24, slot.w + 4 * s),
        fontSize: fontSizePx * s,
        lineHeight: fontSizePx * 1.25 * s,
        fontWeight,
        fontFamily: opts.mono ? '"JetBrains Mono", monospace' : cssFontFamily,
        colorHex,
        opacity: opts.opacity,
        align: metaAlign,
        fallbackFont: opts.mono ? fontCourierBold : bodyBoldFallbackFont,
      });
    };

    if (shouldIncludeQr && qrPos === 'bottom-center') {
      if (sl.metaInlineRow && (coverData.preparedBy || coverData.date)) {
        const inlineTxt = [coverData.preparedBy, coverData.date].filter(Boolean).join('   ·   ');
        const inlineSz = Math.max(9, metaFontPx - 1);
        await drawRichBlock({
          text: inlineTxt,
          xLeft: sl.metaInlineRow.x - 4 * s,
          topY: sl.metaInlineRow.topY,
          maxWidth: Math.max(40, sl.metaInlineRow.w + 8 * s),
          fontSize: inlineSz * s,
          lineHeight: inlineSz * 1.3 * s,
          fontWeight: 500,
          colorHex: bodyHex,
          align: 'center',
          fallbackFont: bodyFallbackFont,
        });
      }
      if (sl.metaInlineVerif && verificationLine) {
        await drawRichBlock({
          text: verificationLine,
          xLeft: sl.metaInlineVerif.x - 4 * s,
          topY: sl.metaInlineVerif.topY,
          maxWidth: Math.max(40, sl.metaInlineVerif.w + 8 * s),
          fontSize: 8.5 * s,
          lineHeight: 11 * s,
          fontWeight: 700,
          fontFamily: '"JetBrains Mono", monospace',
          colorHex: accentHex,
          align: 'center',
          fallbackFont: fontCourierBold,
        });
      }
    } else {
      await drawMetaSlot(
        sl.metaPreparedLabel,
        'Prepared By',
        Math.max(8, metaFontPx - 2),
        700,
        bodyHex,
        { opacity: 0.6, uppercase: true }
      );
      await drawMetaSlot(
        sl.metaPreparedVal,
        coverData.preparedBy,
        metaFontPx,
        600,
        bodyHex
      );
      await drawMetaSlot(
        sl.metaDateLabel,
        'Date',
        Math.max(8, metaFontPx - 2),
        700,
        bodyHex,
        { opacity: 0.6, uppercase: true }
      );
      await drawMetaSlot(
        sl.metaDateVal,
        coverData.date,
        metaFontPx,
        500,
        bodyHex,
        { opacity: 0.9 }
      );
      await drawMetaSlot(
        sl.metaVerification,
        verificationLine,
        Math.max(7.5, metaFontPx - 3.5),
        700,
        accentHex,
        { mono: true }
      );
      await drawMetaSlot(
        sl.metaSoftCopy,
        'Official Soft Copy · Google Drive',
        Math.max(7.5, metaFontPx - 3),
        500,
        bodyHex,
        { opacity: 0.6, mono: true }
      );
    }

    // Authorized Signature
    if (embeddedSignature && sl.signatureImg) {
      page.drawImage(embeddedSignature, {
        x: sl.signatureImg.x,
        y: sl.signatureImg.bottomY,
        width: sl.signatureImg.w,
        height: sl.signatureImg.h,
      });
    }
    if (sl.signatureLine) {
      page.drawLine({
        start: { x: sl.signatureLine.x, y: sl.signatureLine.topY },
        end: { x: sl.signatureLine.x + sl.signatureLine.w, y: sl.signatureLine.topY },
        thickness: 0.8 * s,
        color: hexToPdfRgb(bodyHex),
        opacity: 0.85,
      });
    }
    if (sl.signatureLabel) {
      const sigLabel = coverData.signatureLabel || coverData.preparedBy || 'Authorized Signature';
      await drawRichBlock({
        text: sigLabel,
        xLeft: sl.signatureLabel.x,
        topY: sl.signatureLabel.topY,
        maxWidth: Math.max(40, sl.signatureLabel.w),
        fontSize: 9 * s,
        lineHeight: 11 * s,
        fontWeight: 600,
        colorHex: bodyHex,
        opacity: 0.82,
        align: 'center',
        fallbackFont: bodyBoldFallbackFont,
      });
    }

    // QR Code Card + Badge + CTA
    if (shouldIncludeQr && sl.qrCard) {
      const cardPng = await renderRoundedBoxPngBytes(
        sl.qrCard.w,
        sl.qrCard.h,
        10 * s,
        coverData.qrBgColor || '#ffffff',
        '#cbd5e1',
        1 * s
      );
      if (cardPng) {
        const embCard = await pdfDoc.embedPng(cardPng);
        page.drawImage(embCard, {
          x: sl.qrCard.x,
          y: sl.qrCard.bottomY,
          width: sl.qrCard.w,
          height: sl.qrCard.h,
        });
      } else {
        page.drawRectangle({
          x: sl.qrCard.x,
          y: sl.qrCard.bottomY,
          width: sl.qrCard.w,
          height: sl.qrCard.h,
          color: hexToPdfRgb(coverData.qrBgColor || '#ffffff', '#ffffff'),
          borderColor: hexToPdfRgb('#cbd5e1'),
          borderWidth: 1 * s,
        });
      }

      if (embeddedQr && sl.qrImg) {
        page.drawImage(embeddedQr, {
          x: sl.qrImg.x,
          y: sl.qrImg.bottomY,
          width: sl.qrImg.w,
          height: sl.qrImg.h,
        });
      }

      if (sl.qrBadge) {
        await drawRichBlock({
          text: 'SCAN FOR DRIVE COPY',
          xLeft: sl.qrBadge.x - 4 * s,
          topY: sl.qrBadge.topY,
          maxWidth: Math.max(40, sl.qrBadge.w + 8 * s),
          fontSize: 8 * s,
          lineHeight: 9.5 * s,
          fontWeight: 700,
          colorHex: '#0f172a',
          align: 'center',
          fallbackFont: fontHelveticaBold,
        });
      }

      if (showFreeQrWatermark && sl.qrCard) {
        const wmW = Math.min(sl.qrCard.w - 8 * s, 68 * s);
        const wmX = sl.qrCard.x + (sl.qrCard.w - wmW) / 2;
        const wmY = sl.qrCard.bottomY + 2.5 * s;
        await drawRichBlock({
          text: 'PAPERLINK FREE',
          xLeft: wmX,
          topY: wmY + 6.5 * s,
          maxWidth: wmW,
          fontSize: 5.5 * s,
          lineHeight: 6.5 * s,
          fontWeight: 700,
          colorHex: '#64748b',
          opacity: 0.85,
          align: 'center',
          fallbackFont: fontHelveticaBold,
        });
      }

      if (sl.qrCta) {
        await drawRichBlock({
          text: ctaRaw,
          xLeft: sl.qrCta.x - 2 * s,
          topY: sl.qrCta.topY,
          maxWidth: Math.max(60, sl.qrCta.w + 4 * s),
          fontSize: ctaFontPx * s,
          lineHeight: ctaFontPx * 1.25 * s,
          fontWeight: 400,
          colorHex: bodyHex,
          opacity: 0.75,
          align: 'center',
          fallbackFont: bodyFallbackFont,
        });
      }
    }
  } else {
    // ==========================================================================
    // PATH B: CLEAN GEOMETRY FALLBACK (Headless / Off-view generation)
    // ==========================================================================
    const padXLeft = geom.padLeft * s;
    const padXRight = geom.padRight * s;
    const padBottom = geom.padBottom * s;
    const contentWidth = dims.width - padXLeft - padXRight;

    const qrImgSize = autoMetrics.qrSizePx * s;
    const qrCardPad = 8 * s;
    const qrLabelH = 16 * s;
    const qrCardW = qrImgSize + qrCardPad * 2;
    const qrCardH = qrImgSize + qrCardPad * 2 + qrLabelH;
    const ctaLineCount = shouldIncludeQr ? Math.max(1, Math.min(3, Math.ceil(ctaRaw.length / 24))) : 0;
    const ctaBlockH = ctaLineCount > 0 ? 6 * s + ctaLineCount * (ctaFontPx * 1.25 * s) : 0;

    let sigDrawW = 0;
    let sigDrawH = 0;
    if (embeddedSignature) {
      const maxH = autoMetrics.signatureScalePx * s;
      const maxW = maxH * 3.4;
      const ratio = Math.min(maxW / embeddedSignature.width, maxH / embeddedSignature.height);
      sigDrawW = embeddedSignature.width * ratio;
      sigDrawH = embeddedSignature.height * ratio;
    }
    const hasSignature = !!embeddedSignature;
    const sigTotalH = hasSignature ? sigDrawH + 18 * s : 0;

    const metaStackHeight =
      (coverData.preparedBy ? 34 * s : 0) +
      (coverData.date ? 30 * s : 0) +
      (verificationLine ? 16 * s : 0) +
      (shouldIncludeQr ? 14 * s : 0);

    let footerTopY = padBottom + Math.max(qrCardH + ctaBlockH, metaStackHeight + (hasSignature ? sigTotalH + 10 * s : 0));
    let qrCardBottomY = padBottom + ctaBlockH;

    if (!shouldIncludeQr) {
      footerTopY = padBottom + (isCentered ? metaStackHeight + (hasSignature ? sigTotalH + 12 * s : 0) : Math.max(28 * s, metaStackHeight, sigTotalH));
    } else if (qrPos === 'bottom-center') {
      const hasMeta = Boolean(coverData.preparedBy || coverData.date || verificationLine);
      const metaRowH = hasMeta ? (verificationLine ? 32 * s : 18 * s) + 8 * s : 0;
      footerTopY = padBottom + metaRowH + ctaBlockH + qrCardH + (hasSignature ? sigTotalH + 10 * s : 0);
      qrCardBottomY = padBottom + metaRowH + ctaBlockH;
    }

    const footerDividerY = footerTopY + 16 * s;
    page.drawLine({
      start: { x: padXLeft, y: footerDividerY },
      end: { x: dims.width - padXRight, y: footerDividerY },
      thickness: 0.8 * s,
      color: dividerRgb,
    });

    if (shouldIncludeQr && embeddedQr) {
      const qrOff = off('qrBlock');
      const baseQrX =
        qrPos === 'bottom-left'
          ? padXLeft
          : qrPos === 'bottom-center'
          ? (dims.width - qrCardW) / 2
          : dims.width - padXRight - qrCardW;
      const qrCardX = baseQrX + qrOff.dx;
      const adjQrY = qrCardBottomY + qrOff.dy;

      const cardPng = await renderRoundedBoxPngBytes(qrCardW, qrCardH, 10 * s, coverData.qrBgColor || '#ffffff', '#cbd5e1', 1 * s);
      if (cardPng) {
        const embCard = await pdfDoc.embedPng(cardPng);
        page.drawImage(embCard, { x: qrCardX, y: adjQrY, width: qrCardW, height: qrCardH });
      }
      page.drawImage(embeddedQr, {
        x: qrCardX + qrCardPad,
        y: adjQrY + qrCardPad + qrLabelH,
        width: qrImgSize,
        height: qrImgSize,
      });
      await drawRichBlock({
        text: 'SCAN FOR DRIVE COPY',
        xLeft: qrCardX,
        topY: adjQrY + qrCardPad + qrLabelH - 2 * s,
        maxWidth: qrCardW,
        fontSize: 8 * s,
        lineHeight: 9.5 * s,
        fontWeight: 700,
        colorHex: '#0f172a',
        align: 'center',
        fallbackFont: fontHelveticaBold,
      });
      if (showFreeQrWatermark) {
        await drawRichBlock({
          text: 'PAPERLINK FREE',
          xLeft: qrCardX,
          topY: adjQrY + 8 * s,
          maxWidth: qrCardW,
          fontSize: 5.5 * s,
          lineHeight: 6.5 * s,
          fontWeight: 700,
          colorHex: '#64748b',
          opacity: 0.85,
          align: 'center',
          fallbackFont: fontHelveticaBold,
        });
      }
      await drawRichBlock({
        text: ctaRaw,
        xLeft: qrCardX + qrCardW / 2 - 65 * s,
        topY: adjQrY - 6 * s,
        maxWidth: 130 * s,
        fontSize: ctaFontPx * s,
        lineHeight: ctaFontPx * 1.25 * s,
        fontWeight: 400,
        colorHex: bodyHex,
        opacity: 0.75,
        align: 'center',
        fallbackFont: bodyFallbackFont,
      });
    }

    // Middle Stack
    const topAreaStart = dims.height - geom.padTop * s;
    const titleAreaFrac = Math.max(0.4, Math.min(1, autoMetrics.titleAreaWidthPct / 100));
    const titleBoxW = contentWidth * titleAreaFrac;
    const titleBoxX = isCentered ? padXLeft + (contentWidth - titleBoxW) / 2 : padXLeft;
    const sumAreaFrac = Math.max(0.4, Math.min(1, autoMetrics.summaryAreaWidthPct / 100));
    const sumBoxW = contentWidth * sumAreaFrac;
    const sumBoxX = isCentered ? padXLeft + (contentWidth - sumBoxW) / 2 : padXLeft;

    let cursorY = topAreaStart;
    if (embeddedLogo) {
      const maxH = autoMetrics.logoScalePx * s;
      const ratio = Math.min((maxH * 3.8) / embeddedLogo.width, maxH / embeddedLogo.height);
      const lw = embeddedLogo.width * ratio;
      const lh = embeddedLogo.height * ratio;
      const lOff = off('logo');
      const lx =
        autoMetrics.logoPosition === 'top-center'
          ? padXLeft + (contentWidth - lw) / 2
          : autoMetrics.logoPosition === 'top-right'
          ? dims.width - padXRight - lw
          : padXLeft;
      page.drawImage(embeddedLogo, { x: lx + lOff.dx, y: cursorY - lh + lOff.dy, width: lw, height: lh });
      cursorY -= lh + 16 * s;
    }

    const tbOff = off('titleBlock');
    const usedTitleH = await drawRichBlock({
      text: rawTitle,
      xLeft: titleBoxX + tbOff.dx,
      topY: cursorY + tbOff.dy,
      maxWidth: titleBoxW,
      fontSize: titleFontSize,
      lineHeight: titleLineH,
      fontWeight: titleWeight,
      italic: coverData.titleItalic,
      underline: coverData.titleUnderline,
      colorHex: titleHex,
      align: isCentered ? 'center' : 'left',
      fallbackFont: titleFallbackFont,
    });
    cursorY -= usedTitleH + 10 * s;

    if (rawSub) {
      const usedSubH = await drawRichBlock({
        text: rawSub,
        xLeft: titleBoxX + tbOff.dx,
        topY: cursorY + tbOff.dy,
        maxWidth: titleBoxW,
        fontSize: subFontSize,
        lineHeight: subLineH,
        fontWeight: subWeight,
        italic: coverData.subtitleItalic,
        underline: coverData.subtitleUnderline,
        colorHex: subtitleHex,
        opacity: 0.9,
        align: isCentered ? 'center' : 'left',
        fallbackFont: bodyFallbackFont,
      });
      cursorY -= usedSubH + 10 * s;
    }

    page.drawRectangle({
      x: (isCentered ? padXLeft + (contentWidth - 52 * s) / 2 : padXLeft) + tbOff.dx,
      y: cursorY - 4 * s + tbOff.dy,
      width: 52 * s,
      height: 4 * s,
      color: accentRgb,
    });
    cursorY -= 16 * s;

    if (rawSummary.trim()) {
      const sumOff = off('summary');
      const sumImg = renderSummaryBlockToPng({
        rawSummary,
        maxWidth: sumBoxW,
        fontSize: sumFontSize,
        lineHeight: sumLineH,
        fontWeight: sumWeight,
        italic: coverData.summaryItalic,
        underline: coverData.summaryUnderline,
        fontFamily: cssFontFamily,
        textColorHex: bodyHex,
        accentColorHex: accentHex,
        centered: isCentered,
        scalePt: s,
      });
      if (sumImg) {
        const embSum = await pdfDoc.embedPng(dataUrlToUint8Array(sumImg.dataUrl));
        page.drawImage(embSum, {
          x: sumBoxX + sumOff.dx,
          y: cursorY - sumImg.height + sumOff.dy,
          width: sumImg.width,
          height: sumImg.height,
        });
      }
    }

    // Metadata & Signature Fallback
    const metaOff = off('metaBlock');
    if (coverData.preparedBy || coverData.date) {
      const metaText = [coverData.preparedBy, coverData.date].filter(Boolean).join(' · ');
      await drawRichBlock({
        text: metaText,
        xLeft: padXLeft + metaOff.dx,
        topY: footerDividerY - 14 * s + metaOff.dy,
        maxWidth: contentWidth,
        fontSize: metaFontPx * s,
        lineHeight: metaFontPx * 1.3 * s,
        fontWeight: 600,
        colorHex: bodyHex,
        align: isCentered && !shouldIncludeQr ? 'center' : qrPos === 'bottom-left' ? 'right' : 'left',
        fallbackFont: bodyBoldFallbackFont,
      });
    }
    if (embeddedSignature) {
      const sigOff = off('signature');
      page.drawImage(embeddedSignature, {
        x: padXLeft + sigOff.dx,
        y: padBottom + 16 * s + sigOff.dy,
        width: sigDrawW,
        height: sigDrawH,
      });
    }
  }

  // 4. Applied Cover Stamps (Supports dragged customX / customY)
  const coverScopedStamps = (coverData.appliedStamps || []).filter(
    (st) => st.pageScope === 'cover-only' || st.pageScope === 'all-including-cover'
  );
  if (coverScopedStamps.length > 0) {
    await drawAppliedStampsOnPage(pdfDoc, page, coverScopedStamps, new Map());
  }

  return pdfDoc;
}

type EmbeddedImageHandle = Awaited<ReturnType<PDFDocument['embedPng']>>;

function resolveStampCenterPoint(
  placement: PdfStampPlacement,
  pageW: number,
  pageH: number,
  stampW: number,
  stampH: number
): { cx: number; cy: number } {
  const marginX = pageW * 0.055;
  const marginTop = pageH * 0.055;
  const marginBottom = pageH * 0.065;

  switch (placement) {
    case 'top-left':
      return { cx: marginX + stampW / 2, cy: pageH - marginTop - stampH / 2 };
    case 'top-center':
      return { cx: pageW / 2, cy: pageH - marginTop - stampH / 2 };
    case 'top-right':
      return { cx: pageW - marginX - stampW / 2, cy: pageH - marginTop - stampH / 2 };
    case 'center':
      return { cx: pageW / 2, cy: pageH / 2 };
    case 'bottom-left':
      return { cx: marginX + stampW / 2, cy: marginBottom + stampH / 2 };
    case 'bottom-center':
      return { cx: pageW / 2, cy: marginBottom + stampH / 2 };
    case 'bottom-right':
    default:
      return { cx: pageW - marginX - stampW / 2, cy: marginBottom + stampH / 2 };
  }
}

async function drawAppliedStampsOnPage(
  pdfDoc: PDFDocument,
  page: PDFPage,
  stamps: AppliedPdfStamp[],
  cache: Map<string, EmbeddedImageHandle | null>
): Promise<void> {
  if (!stamps.length) return;
  const { width, height } = page.getSize();

  for (const stamp of stamps) {
    const sourceUrl =
      stamp.kind === 'image'
        ? stamp.imageUrl || ''
        : renderCustomTextStampDataUrl(
            {
              text: stamp.text,
              subtext: stamp.subtext,
              shape: stamp.shape,
              color: stamp.color,
            },
            440
          );

    if (!sourceUrl) continue;

    const cacheKey = `${stamp.kind}:${sourceUrl.length}:${sourceUrl.slice(0, 96)}`;
    let embedded = cache.get(cacheKey);
    if (embedded === undefined) {
      embedded = await embedAnyImage(pdfDoc, sourceUrl);
      cache.set(cacheKey, embedded);
    }
    if (!embedded) continue;

    const scaleRatio = Math.max(0.08, Math.min(0.5, (stamp.scale || 18) / 100));
    let drawW = width * scaleRatio;
    let drawH = drawW * (embedded.height / Math.max(1, embedded.width));
    const maxH = height * 0.45;
    if (drawH > maxH) {
      const shrink = maxH / drawH;
      drawW *= shrink;
      drawH *= shrink;
    }

    const { cx, cy } =
      stamp.customX !== undefined && stamp.customY !== undefined
        ? {
            cx: width * (stamp.customX / 100),
            cy: height * (1 - stamp.customY / 100),
          }
        : resolveStampCenterPoint(
            stamp.position || 'bottom-right',
            width,
            height,
            drawW,
            drawH
          );

    const pdfAngleDeg = -(Number(stamp.rotationDeg) || 0);
    const rad = (pdfAngleDeg * Math.PI) / 180;
    const x = cx - ((drawW / 2) * Math.cos(rad) - (drawH / 2) * Math.sin(rad));
    const y = cy - ((drawW / 2) * Math.sin(rad) + (drawH / 2) * Math.cos(rad));

    page.drawImage(embedded, {
      x,
      y,
      width: drawW,
      height: drawH,
      rotate: degrees(pdfAngleDeg),
      opacity: Math.min(1, Math.max(0.1, stamp.opacity ?? 0.88)),
    });
  }
}

/**
 * Merge newly created Cover Page as Page 1 with an uploaded PDF document.
 * Optionally stamps page numbers ("Page X of Y") and diagonal watermarks across appended pages.
 */
export async function mergeCoverWithPdf(
  originalPdfArrayBuffer: ArrayBuffer,
  coverData: CoverData,
  qrDataUrl: string,
  options?: { includeFreeQrWatermark?: boolean }
): Promise<Uint8Array> {
  const coverPdf = await generateCoverPagePdf(coverData, qrDataUrl, options);
  if (!originalPdfArrayBuffer || originalPdfArrayBuffer.byteLength === 0) {
    throw new Error('The uploaded PDF buffer is empty or unavailable. Please re-upload your PDF.');
  }
  const safeBuffer = new Uint8Array(originalPdfArrayBuffer).slice().buffer;
  const originalPdf = await PDFDocument.load(safeBuffer, { ignoreEncryption: true });

  const mergedPdf = await PDFDocument.create();
  mergedPdf.registerFontkit(fontkit);
  mergedPdf.setProducer('PaperLink');
  mergedPdf.setCreator('PaperLink');

  const [copiedCover] = await mergedPdf.copyPages(coverPdf, [0]);
  mergedPdf.addPage(copiedCover);

  const coverDims = PAPER_SIZES[coverData.paperSize] || PAPER_SIZES.a4;
  const coverW = coverDims.width;
  const coverH = coverDims.height;
  const scalePercent = Math.max(50, Math.min(125, coverData.documentPageScale ?? 100));
  const userScaleRatio = scalePercent / 100;

  const origPages = originalPdf.getPages();
  const shouldStampNumbers = !!coverData.stampPageNumbers;
  const watermarkText = (coverData.watermarkText || '').trim();
  const watermarkOpacity = Math.max(0.05, Math.min(0.45, coverData.watermarkOpacity ?? 0.14));

  const stampFont =
    shouldStampNumbers || watermarkText
      ? await mergedPdf.embedFont(StandardFonts.HelveticaBold)
      : null;

  const totalFinalPages = 1 + origPages.length;
  const stampImageCache = new Map<string, EmbeddedImageHandle | null>();
  const allAppliedStamps = coverData.appliedStamps || [];

  for (let idx = 0; idx < origPages.length; idx++) {
    const origPage = origPages[idx];
    const { width: origW, height: origH } = origPage.getSize();
    const rot = (((origPage.getRotation()?.angle ?? 0) % 360) + 360) % 360;
    const isQuarterTurn = rot === 90 || rot === 270;
    const visW = isQuarterTurn ? origH : origW;
    const visH = isQuarterTurn ? origW : origH;

    const matchesCoverSize =
      rot === 0 && Math.abs(origW - coverW) <= 2 && Math.abs(origH - coverH) <= 2;

    let targetPage: PDFPage;

    if (scalePercent === 100 && matchesCoverSize) {
      const [copied] = await mergedPdf.copyPages(originalPdf, [idx]);
      targetPage = mergedPdf.addPage(copied);
    } else {
      targetPage = mergedPdf.addPage([coverW, coverH]);
      const safeVisW = Math.max(1, visW);
      const safeVisH = Math.max(1, visH);
      const fitScale = Math.min(coverW / safeVisW, coverH / safeVisH);
      const finalScale = fitScale * userScaleRatio;
      const drawW = origW * finalScale;
      const drawH = origH * finalScale;

      let drawX = (coverW - drawW) / 2;
      let drawY = (coverH - drawH) / 2;
      let drawAngle = 0;

      if (rot === 90) {
        drawX = (coverW - drawH) / 2;
        drawY = (coverH + drawW) / 2;
        drawAngle = -90;
      } else if (rot === 180) {
        drawX = (coverW + drawW) / 2;
        drawY = (coverH + drawH) / 2;
        drawAngle = 180;
      } else if (rot === 270) {
        drawX = (coverW + drawH) / 2;
        drawY = (coverH - drawW) / 2;
        drawAngle = 90;
      }

      try {
        const embedded = await mergedPdf.embedPage(origPage);
        targetPage.drawPage(embedded, {
          x: drawX,
          y: drawY,
          width: drawW,
          height: drawH,
          rotate: degrees(drawAngle),
        });
      } catch {
        // Fallback for empty/missing-content PDF pages so merge never aborts
        if (!origPage.node.Contents()) {
          // Intentionally blank page preserved at normalized cover dimensions
        } else {
          mergedPdf.removePage(mergedPdf.getPageCount() - 1);
          const [fallbackCopied] = await mergedPdf.copyPages(originalPdf, [idx]);
          targetPage = mergedPdf.addPage(fallbackCopied);
        }
      }
    }

    const { width, height } = targetPage.getSize();
    const pageNum = idx + 2; // Cover is Page 1

    if (watermarkText && stampFont) {
      const safeWm = sanitizeWinAnsiText(watermarkText) || 'CONFIDENTIAL';
      const fontSize = Math.max(24, Math.min(54, width * 0.08));
      const textWidth = stampFont.widthOfTextAtSize(safeWm, fontSize);
      targetPage.drawText(safeWm, {
        x: width / 2 - textWidth * 0.35,
        y: height / 2 - textWidth * 0.25,
        size: fontSize,
        font: stampFont,
        color: rgb(0.45, 0.48, 0.54),
        opacity: watermarkOpacity,
        rotate: degrees(42),
      });
    }

    // Apply custom uploaded/text stamps scoped to this attached PDF page
    const pageStamps = allAppliedStamps.filter(
      (st) =>
        st.pageScope === 'all-attached' ||
        st.pageScope === 'all-including-cover' ||
        (st.pageScope === 'first-attached' && idx === 0)
    );
    if (pageStamps.length > 0) {
      await drawAppliedStampsOnPage(mergedPdf, targetPage, pageStamps, stampImageCache);
    }

    if (shouldStampNumbers && stampFont) {
      const label = `Page ${pageNum} of ${totalFinalPages}`;
      const lw = stampFont.widthOfTextAtSize(label, 8.5);
      targetPage.drawText(label, {
        x: width - lw - 24,
        y: 16,
        size: 8.5,
        font: stampFont,
        color: rgb(0.35, 0.38, 0.45),
        opacity: 0.85,
      });
    }
  }

  return await mergedPdf.save();
}
