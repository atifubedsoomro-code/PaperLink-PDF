import { PDFDocument } from 'pdf-lib';
import JSZip from 'jszip';
import {
  enhanceImageQuality,
  loadImageElement,
  removeImageBackground,
} from './imageToolkit';

export type PassportSizePresetId =
  | '35x45'
  | '2x2in'
  | '33x48'
  | '40x60'
  | '25x35'
  | 'custom';

export interface PassportSizePreset {
  id: PassportSizePresetId;
  label: string;
  shortLabel: string;
  regionHint: string;
  widthMm: number;
  heightMm: number;
}

export const PASSPORT_SIZE_PRESETS: PassportSizePreset[] = [
  {
    id: '35x45',
    label: '35 × 45 mm',
    shortLabel: '35x45',
    regionHint: 'UK, EU, Pakistan, Australia, Schengen',
    widthMm: 35,
    heightMm: 45,
  },
  {
    id: '2x2in',
    label: '2 × 2 inch (51 × 51 mm)',
    shortLabel: '2x2in',
    regionHint: 'USA, India passport & visa',
    widthMm: 50.8,
    heightMm: 50.8,
  },
  {
    id: '33x48',
    label: '33 × 48 mm',
    shortLabel: '33x48',
    regionHint: 'China passport & visa',
    widthMm: 33,
    heightMm: 48,
  },
  {
    id: '40x60',
    label: '40 × 60 mm',
    shortLabel: '40x60',
    regionHint: 'Saudi ID, European visa',
    widthMm: 40,
    heightMm: 60,
  },
  {
    id: '25x35',
    label: '25 × 35 mm',
    shortLabel: '25x35',
    regionHint: 'Student card, mini ID stamp',
    widthMm: 25,
    heightMm: 35,
  },
  {
    id: 'custom',
    label: 'Custom size (mm)',
    shortLabel: 'custom',
    regionHint: 'Set exact width & height',
    widthMm: 35,
    heightMm: 45,
  },
];

export type PassportBgPresetId =
  | 'blue'
  | 'light-blue'
  | 'dark-blue'
  | 'white'
  | 'transparent'
  | 'custom';

export interface PassportBgPreset {
  id: PassportBgPresetId;
  label: string;
  color: string; // 'transparent' when transparent
  description: string;
}

export const PASSPORT_BG_PRESETS: PassportBgPreset[] = [
  {
    id: 'blue',
    label: 'Passport Blue',
    color: '#2563EB',
    description: 'Standard official blue',
  },
  {
    id: 'light-blue',
    label: 'Light Blue',
    color: '#60A5FA',
    description: 'Soft studio sky blue',
  },
  {
    id: 'dark-blue',
    label: 'Dark Blue',
    color: '#1E3A8A',
    description: 'Deep navy ID blue',
  },
  {
    id: 'white',
    label: 'White',
    color: '#FFFFFF',
    description: 'US / UK / Schengen white',
  },
  {
    id: 'transparent',
    label: 'Transparent',
    color: 'transparent',
    description: 'PNG cutout, no backdrop',
  },
];

export type PassportOutfitId =
  | 'original'
  | 'black-suit'
  | 'navy-suit'
  | 'grey-blazer'
  | 'white-shirt'
  | 'traditional';

export interface PassportOutfitOption {
  id: PassportOutfitId;
  label: string;
  subtitle: string;
  swatchPrimary: string;
  swatchSecondary: string;
  swatchAccent: string;
}

export const PASSPORT_OUTFIT_OPTIONS: PassportOutfitOption[] = [
  {
    id: 'original',
    label: 'Keep Original',
    subtitle: 'No clothing changes',
    swatchPrimary: '#64748b',
    swatchSecondary: '#cbd5e1',
    swatchAccent: '#94a3b8',
  },
  {
    id: 'black-suit',
    label: 'Black Suit & Tie',
    subtitle: 'White shirt + dark silk tie',
    swatchPrimary: '#14161b',
    swatchSecondary: '#f8fafc',
    swatchAccent: '#7f1d1d',
  },
  {
    id: 'navy-suit',
    label: 'Navy Suit',
    subtitle: 'White shirt + slate blue tie',
    swatchPrimary: '#162447',
    swatchSecondary: '#f8fafc',
    swatchAccent: '#2563eb',
  },
  {
    id: 'grey-blazer',
    label: 'Grey Blazer',
    subtitle: 'Tailored open-collar shirt',
    swatchPrimary: '#475569',
    swatchSecondary: '#f8fafc',
    swatchAccent: '#94a3b8',
  },
  {
    id: 'white-shirt',
    label: 'White Shirt',
    subtitle: 'Crisp formal button-down',
    swatchPrimary: '#f8fafc',
    swatchSecondary: '#e2e8f0',
    swatchAccent: '#cbd5e1',
  },
  {
    id: 'traditional',
    label: 'Traditional',
    subtitle: 'Shalwar kameez / sherwani',
    swatchPrimary: '#1c1917',
    swatchSecondary: '#d6b36a',
    swatchAccent: '#44403c',
  },
];

export interface OutfitFitConfig {
  outfitId: PassportOutfitId;
  offsetY: number; // -25..25 (% of height)
  offsetX: number; // -20..20 (% of width)
  scale: number; // 0.72..1.38
  lightMatch: number; // 0..100
}

export const DEFAULT_OUTFIT_FIT: OutfitFitConfig = {
  outfitId: 'original',
  offsetY: 0,
  offsetX: 0,
  scale: 1,
  lightMatch: 65,
};

export interface CropTransform {
  /** Normalized horizontal offset relative to viewport width (-1..1) */
  panX: number;
  /** Normalized vertical offset relative to viewport height (-1..1) */
  panY: number;
  /** Scale multiplier where 1 = cover fit */
  zoom: number;
  /** Degrees (-15..15) */
  rotate: number;
  flipX: boolean;
}

export const DEFAULT_CROP_TRANSFORM: CropTransform = {
  panX: 0,
  panY: 0,
  zoom: 1,
  rotate: 0,
  flipX: false,
};

export interface EnhancementConfig {
  brightness: number; // -40..40
  contrast: number; // -40..40
  sharpness: number; // 0..100
  skinSmooth: number; // 0..100
  upscale: 1 | 2 | 4;
}

export const DEFAULT_ENHANCEMENT_CONFIG: EnhancementConfig = {
  brightness: 4,
  contrast: 5,
  sharpness: 18,
  skinSmooth: 14,
  upscale: 1,
};

export interface DetectedFaceBox {
  x: number; // px in source image
  y: number;
  width: number;
  height: number;
}

export interface FaceDetectionResult {
  status: 'ok' | 'none' | 'multiple';
  engine: 'native-face-detector' | 'on-device-portrait-heuristic';
  count: number;
  box?: DetectedFaceBox;
  message: string;
}

export type PrintPaperId = '4x6' | 'a4';
export type PrintCopyCount = 4 | 6 | 8 | 12;

export interface PassportPrefs {
  sizePreset: PassportSizePresetId;
  customWidthMm: number;
  customHeightMm: number;
  bgPreset: PassportBgPresetId;
  customBgColor: string;
}

const PREFS_KEY = 'paperlink_passport_prefs_v1';

export const DEFAULT_PASSPORT_PREFS: PassportPrefs = {
  sizePreset: '35x45',
  customWidthMm: 35,
  customHeightMm: 45,
  bgPreset: 'blue',
  customBgColor: '#2563EB',
};

export function loadPassportPrefs(): PassportPrefs {
  if (typeof window === 'undefined') return DEFAULT_PASSPORT_PREFS;
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PASSPORT_PREFS;
    const parsed = JSON.parse(raw) as Partial<PassportPrefs>;
    return {
      sizePreset: PASSPORT_SIZE_PRESETS.some((p) => p.id === parsed.sizePreset)
        ? (parsed.sizePreset as PassportSizePresetId)
        : DEFAULT_PASSPORT_PREFS.sizePreset,
      customWidthMm: clampNumber(parsed.customWidthMm ?? 35, 15, 150),
      customHeightMm: clampNumber(parsed.customHeightMm ?? 45, 15, 200),
      bgPreset: [
        'blue',
        'light-blue',
        'dark-blue',
        'white',
        'transparent',
        'custom',
      ].includes(String(parsed.bgPreset))
        ? (parsed.bgPreset as PassportBgPresetId)
        : DEFAULT_PASSPORT_PREFS.bgPreset,
      customBgColor:
        typeof parsed.customBgColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(parsed.customBgColor)
          ? parsed.customBgColor
          : DEFAULT_PASSPORT_PREFS.customBgColor,
    };
  } catch {
    return DEFAULT_PASSPORT_PREFS;
  }
}

export function savePassportPrefs(prefs: PassportPrefs): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors
  }
}

export function clampNumber(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, val));
}

export function mmToPx300(mm: number): number {
  return Math.max(60, Math.round((mm / 25.4) * 300));
}

export function resolveDimensionsMm(
  presetId: PassportSizePresetId,
  customW: number,
  customH: number
): { widthMm: number; heightMm: number; slug: string; label: string } {
  if (presetId === 'custom') {
    const w = clampNumber(Math.round(customW * 10) / 10, 15, 150);
    const h = clampNumber(Math.round(customH * 10) / 10, 15, 200);
    return {
      widthMm: w,
      heightMm: h,
      slug: `${Math.round(w)}x${Math.round(h)}`,
      label: `${w} × ${h} mm`,
    };
  }
  const found =
    PASSPORT_SIZE_PRESETS.find((p) => p.id === presetId) ?? PASSPORT_SIZE_PRESETS[0];
  return {
    widthMm: found.widthMm,
    heightMm: found.heightMm,
    slug: found.shortLabel,
    label: found.label,
  };
}

export function resolveBackgroundHex(
  bgPreset: PassportBgPresetId,
  customHex: string
): string {
  if (bgPreset === 'transparent') return 'transparent';
  if (bgPreset === 'custom') {
    return /^#[0-9a-fA-F]{6}$/.test(customHex) ? customHex : '#2563EB';
  }
  const found = PASSPORT_BG_PRESETS.find((p) => p.id === bgPreset);
  return found ? found.color : '#2563EB';
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(kb >= 100 ? 0 : 1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

export async function canvasToBlob(
  canvas: HTMLCanvasElement,
  mime: 'image/png' | 'image/jpeg' | 'image/webp',
  quality = 0.92
): Promise<Blob> {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Could not encode image in this browser.'));
      },
      mime,
      mime === 'image/png' ? undefined : quality
    );
  });
}

/**
 * On-device face detection.
 * 1. Tries native browser Shape Detection API (`FaceDetector`) when supported.
 * 2. Falls back to fast offline YCbCr skin-tone cluster & symmetry portrait detection
 *    so it works 100% locally on every browser with zero network calls.
 */
export async function detectFaceOnDevice(
  img: HTMLImageElement
): Promise<FaceDetectionResult> {
  const srcW = Math.max(1, img.naturalWidth || img.width);
  const srcH = Math.max(1, img.naturalHeight || img.height);

  // Attempt native FaceDetector (Chrome/Edge desktop & Android with experimental/native support)
  try {
    const win = window as unknown as {
      FaceDetector?: new (opts?: { fastMode?: boolean; maxDetectedFaces?: number }) => {
        detect: (
          source: CanvasImageSource
        ) => Promise<Array<{ boundingBox: DOMRectReadOnly }>>;
      };
    };
    if (typeof win.FaceDetector === 'function') {
      const detector = new win.FaceDetector({ fastMode: true, maxDetectedFaces: 6 });
      const faces = await detector.detect(img);
      if (faces && faces.length === 1) {
        const b = faces[0].boundingBox;
        return {
          status: 'ok',
          engine: 'native-face-detector',
          count: 1,
          box: { x: b.x, y: b.y, width: b.width, height: b.height },
          message: 'Face detected automatically. Fine-tune if needed.',
        };
      }
      if (faces && faces.length > 1) {
        // Pick the largest centered face as a helpful starting point
        const sorted = [...faces].sort(
          (a, b) =>
            b.boundingBox.width * b.boundingBox.height -
            a.boundingBox.width * a.boundingBox.height
        );
        const b = sorted[0].boundingBox;
        return {
          status: 'multiple',
          engine: 'native-face-detector',
          count: faces.length,
          box: { x: b.x, y: b.y, width: b.width, height: b.height },
          message: `${faces.length} faces detected. Centered on the main face — adjust manually if needed.`,
        };
      }
    }
  } catch {
    // Fall through to deterministic heuristic
  }

  // Deterministic offline YCbCr skin-tone cluster detector
  const maxDim = 180;
  const scale = Math.min(1, maxDim / Math.max(srcW, srcH));
  const w = Math.max(24, Math.round(srcW * scale));
  const h = Math.max(24, Math.round(srcH * scale));

  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    return {
      status: 'none',
      engine: 'on-device-portrait-heuristic',
      count: 0,
      message: 'Could not inspect image automatically. Position your face inside the guide manually.',
    };
  }
  ctx.drawImage(img, 0, 0, w, h);
  const { data } = ctx.getImageData(0, 0, w, h);

  // Build binary skin mask using broad inclusive YCbCr thresholds (covers fair to deep skin tones)
  const mask = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const Y = 0.299 * r + 0.587 * g + 0.114 * b;
      const Cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
      const Cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
      const isSkin =
        Y > 38 &&
        Y < 245 &&
        Cb >= 75 &&
        Cb <= 130 &&
        Cr >= 131 &&
        Cr <= 178 &&
        r > b &&
        r >= g - 12;
      if (isSkin) mask[y * w + x] = 1;
    }
  }

  // Simple 3x3 morphological open (remove isolated noise)
  const clean = new Uint8Array(w * h);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      let neighbors = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          neighbors += mask[(y + dy) * w + (x + dx)];
        }
      }
      if (neighbors >= 5) clean[y * w + x] = 1;
    }
  }

  // Connected component labeling (4-connected) focusing on upper 82% of frame
  const visited = new Uint8Array(w * h);
  const blobs: Array<{
    area: number;
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
    cx: number;
    cy: number;
    score: number;
  }> = [];

  const stackX = new Int32Array(w * h);
  const stackY = new Int32Array(w * h);
  const minBlobArea = Math.max(24, Math.round(w * h * 0.009));

  for (let sy = 1; sy < Math.floor(h * 0.85); sy++) {
    for (let sx = 1; sx < w - 1; sx++) {
      const startIdx = sy * w + sx;
      if (!clean[startIdx] || visited[startIdx]) continue;
      let sp = 0;
      stackX[sp] = sx;
      stackY[sp] = sy;
      sp++;
      visited[startIdx] = 1;

      let area = 0;
      let sumX = 0;
      let sumY = 0;
      let minX = sx;
      let maxX = sx;
      let minY = sy;
      let maxY = sy;

      while (sp > 0) {
        sp--;
        const x = stackX[sp];
        const y = stackY[sp];
        area++;
        sumX += x;
        sumY += y;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;

        if (x > 0 && clean[y * w + x - 1] && !visited[y * w + x - 1]) {
          visited[y * w + x - 1] = 1;
          stackX[sp] = x - 1;
          stackY[sp] = y;
          sp++;
        }
        if (x + 1 < w && clean[y * w + x + 1] && !visited[y * w + x + 1]) {
          visited[y * w + x + 1] = 1;
          stackX[sp] = x + 1;
          stackY[sp] = y;
          sp++;
        }
        if (y > 0 && clean[(y - 1) * w + x] && !visited[(y - 1) * w + x]) {
          visited[(y - 1) * w + x] = 1;
          stackX[sp] = x;
          stackY[sp] = y - 1;
          sp++;
        }
        if (y + 1 < h && clean[(y + 1) * w + x] && !visited[(y + 1) * w + x]) {
          visited[(y + 1) * w + x] = 1;
          stackX[sp] = x;
          stackY[sp] = y + 1;
          sp++;
        }
      }

      if (area < minBlobArea) continue;
      const bw = maxX - minX + 1;
      const bh = maxY - minY + 1;
      const aspect = bh / Math.max(1, bw);
      const fillRatio = area / Math.max(1, bw * bh);
      // Reject flat background walls (>55% of entire image) or extreme thin lines
      if (area > w * h * 0.52) continue;
      if (aspect < 0.65 || aspect > 2.6 || fillRatio < 0.34) continue;

      const cx = sumX / area;
      const cy = sumY / area;
      // Favor upper-center, face-like proportions (aspect ~1.25–1.55)
      const centerBonus = 1 - Math.abs(cx / w - 0.5) * 0.8;
      const verticalBonus = cy / h < 0.65 ? 1.15 : 0.7;
      const aspectBonus = 1 - Math.min(0.6, Math.abs(aspect - 1.32) * 0.45);
      const score = area * centerBonus * verticalBonus * aspectBonus * fillRatio;

      blobs.push({ area, minX, maxX, minY, maxY, cx, cy, score });
    }
  }

  blobs.sort((a, b) => b.score - a.score);

  if (blobs.length === 0) {
    return {
      status: 'none',
      engine: 'on-device-portrait-heuristic',
      count: 0,
      message: 'No clear face detected automatically. Drag and zoom to align your head inside the oval guide.',
    };
  }

  const top = blobs[0];
  // If blob includes open neck/chest, trim height to face proportion (~1.32x width)
  const rawW = top.maxX - top.minX + 1;
  const rawH = top.maxY - top.minY + 1;
  const faceH = Math.min(rawH, rawW * 1.38);

  const box: DetectedFaceBox = {
    x: top.minX / scale,
    y: top.minY / scale,
    width: rawW / scale,
    height: faceH / scale,
  };

  // Detect probable second distinct face if close in size and horizontally separated
  const secondFaces = blobs.slice(1).filter(
    (b) =>
      b.area > top.area * 0.45 &&
      Math.abs(b.cx - top.cx) > rawW * 0.9 &&
      Math.abs(b.cy - top.cy) < rawH * 1.1
  );

  if (secondFaces.length > 0) {
    return {
      status: 'multiple',
      engine: 'on-device-portrait-heuristic',
      count: 1 + secondFaces.length,
      box,
      message: `Multiple faces detected (${1 + secondFaces.length}). Centered on the primary face — adjust manually if needed.`,
    };
  }

  return {
    status: 'ok',
    engine: 'on-device-portrait-heuristic',
    count: 1,
    box,
    message: 'Face framed automatically using on-device detection. Fine-tune using drag, zoom, or rotate.',
  };
}

/**
 * Computes auto-crop transform matching ICAO passport specs:
 * - Full head (crown including hair to chin) ~72% of photo height
 * - Face skin box (~76% of full head height) occupies ~52% of frame height
 * - Eyes level near 38–42% from top, horizontally centered
 */
export function computeAutoCrop(
  imgW: number,
  imgH: number,
  targetAspect: number, // width / height
  detection: FaceDetectionResult
): CropTransform {
  if (!detection.box) {
    return { ...DEFAULT_CROP_TRANSFORM };
  }

  const box = detection.box;
  // Base cover-fit scale in virtual unit frame of (targetAspect x 1)
  const imgAspect = imgW / Math.max(1, imgH);
  const coverW = imgAspect >= targetAspect ? imgAspect / targetAspect : 1;
  const coverH = imgAspect >= targetAspect ? 1 : targetAspect / imgAspect;

  // Estimate full head height (adding hair crown ~28% above skin forehead, ~6% below chin)
  const estHeadHeightFracOfImg = clampNumber((box.height * 1.36) / imgH, 0.14, 0.95);
  // Target head height is ~72% of passport photo height (ICAO 70-80%)
  const desiredHeadHeightInFrame = 0.68;
  const zoom = clampNumber(
    desiredHeadHeightInFrame / (estHeadHeightFracOfImg * coverH),
    1,
    4.2
  );

  // Face center X & estimated full head center Y in source normalized coords (0..1)
  const faceCenterX = (box.x + box.width * 0.5) / imgW;
  const headTopY = Math.max(0, (box.y - box.height * 0.28) / imgH);
  const headBottomY = Math.min(1, (box.y + box.height * 1.06) / imgH);
  const headCenterY = (headTopY + headBottomY) * 0.5;

  // Desired head center Y in passport photo frame (~0.45 leaves ~11% headroom, ~21% shoulders)
  const desiredHeadCenterY = 0.445;

  const panX = clampNumber((0.5 - faceCenterX) * coverW * zoom, -1.2, 1.2);
  const panY = clampNumber((desiredHeadCenterY - headCenterY) * coverH * zoom, -1.2, 1.2);

  return {
    panX,
    panY,
    zoom: Math.round(zoom * 100) / 100,
    rotate: 0,
    flipX: false,
  };
}

/**
 * Renders the cropped, zoomed, rotated, flipped portrait onto a target canvas.
 */
export function renderCroppedPhoto(
  img: HTMLImageElement,
  crop: CropTransform,
  outW: number,
  outH: number,
  bgFill = '#f8fafc'
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(outW));
  canvas.height = Math.max(1, Math.round(outH));
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.fillStyle = bgFill;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const srcW = Math.max(1, img.naturalWidth || img.width);
  const srcH = Math.max(1, img.naturalHeight || img.height);
  const coverScale = Math.max(canvas.width / srcW, canvas.height / srcH);
  const drawW = srcW * coverScale * crop.zoom;
  const drawH = srcH * coverScale * crop.zoom;

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.translate(
    canvas.width * 0.5 + crop.panX * canvas.width,
    canvas.height * 0.5 + crop.panY * canvas.height
  );
  if (crop.rotate !== 0) {
    ctx.rotate((crop.rotate * Math.PI) / 180);
  }
  if (crop.flipX) {
    ctx.scale(-1, 1);
  }
  ctx.drawImage(img, -drawW * 0.5, -drawH * 0.5, drawW, drawH);
  ctx.restore();

  return canvas;
}

/**
 * Calculates the approximate native source pixel resolution visible inside the crop box.
 */
export function estimateCroppedSourcePixels(
  srcW: number,
  srcH: number,
  targetAspect: number,
  zoom: number
): { width: number; height: number } {
  const imgAspect = srcW / Math.max(1, srcH);
  const baseW = imgAspect >= targetAspect ? srcH * targetAspect : srcW;
  const baseH = imgAspect >= targetAspect ? srcH : srcW / targetAspect;
  return {
    width: Math.max(1, Math.round(baseW / Math.max(0.25, zoom))),
    height: Math.max(1, Math.round(baseH / Math.max(0.25, zoom))),
  };
}

/**
 * Upscales a cropped passport canvas using the local multi-step photo-clarity enhancer.
 */
export async function upscalePassportCanvas(
  srcCanvas: HTMLCanvasElement,
  scale: 2 | 4,
  onProgress?: (percent: number, status: string) => void
): Promise<HTMLCanvasElement> {
  const blob = await canvasToBlob(srcCanvas, 'image/png');
  const file = new File([blob], 'passport-crop.png', { type: 'image/png' });
  const enhanced = await enhanceImageQuality(
    file,
    {
      mode: 'photo-clarity',
      scale,
      sharpness: 32,
      clarity: 22,
      denoise: 18,
      format: 'png',
      quality: 96,
    },
    onProgress
  );
  const loaded = await loadImageElement(enhanced.blob);
  try {
    const out = document.createElement('canvas');
    out.width = loaded.width;
    out.height = loaded.height;
    const ctx = out.getContext('2d');
    if (ctx) {
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(loaded.img, 0, 0);
    }
    return out;
  } finally {
    if (loaded.objectUrl) URL.revokeObjectURL(loaded.objectUrl);
  }
}

/**
 * Applies brightness, contrast, edge-preserving skin smoothing (YCbCr skin-band),
 * and luminance-safe unsharp masking directly on a copy of the source canvas.
 */
export function applyPassportEnhancements(
  srcCanvas: HTMLCanvasElement,
  cfg: Pick<EnhancementConfig, 'brightness' | 'contrast' | 'sharpness' | 'skinSmooth'>
): HTMLCanvasElement {
  const w = srcCanvas.width;
  const h = srcCanvas.height;
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const ctx = out.getContext('2d', { willReadFrequently: true });
  if (!ctx) return srcCanvas;

  // Step 1: Brightness & Contrast
  const bPct = clampNumber(100 + cfg.brightness * 1.15, 50, 160);
  const cPct = clampNumber(100 + cfg.contrast * 1.25, 50, 175);
  ctx.filter = `brightness(${bPct}%) contrast(${cPct}%)`;
  ctx.drawImage(srcCanvas, 0, 0);
  ctx.filter = 'none';

  if (cfg.skinSmooth <= 0 && cfg.sharpness <= 0) {
    return out;
  }

  const baseImg = ctx.getImageData(0, 0, w, h);
  const base = baseImg.data;
  const result = new Uint8ClampedArray(base);

  // Step 2: Edge-preserving skin smoothing (only smooths low-gradient skin-tone pixels)
  if (cfg.skinSmooth > 0) {
    const smoothCanvas = document.createElement('canvas');
    smoothCanvas.width = w;
    smoothCanvas.height = h;
    const sCtx = smoothCanvas.getContext('2d', { willReadFrequently: true });
    if (sCtx) {
      const blurPx = clampNumber((Math.min(w, h) / 480) * (1.2 + cfg.skinSmooth * 0.032), 0.8, 4.5);
      sCtx.filter = `blur(${blurPx.toFixed(2)}px)`;
      sCtx.drawImage(out, 0, 0);
      const blurData = sCtx.getImageData(0, 0, w, h).data;
      const strength = clampNumber(cfg.skinSmooth / 100, 0, 1) * 0.62;

      for (let i = 0; i < base.length; i += 4) {
        const r = base[i];
        const g = base[i + 1];
        const b = base[i + 2];
        const Cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
        const Cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
        const Y = 0.299 * r + 0.587 * g + 0.114 * b;

        if (Y > 36 && Y < 244 && Cb >= 76 && Cb <= 130 && Cr >= 131 && Cr <= 178) {
          const diff =
            Math.abs(r - blurData[i]) +
            Math.abs(g - blurData[i + 1]) +
            Math.abs(b - blurData[i + 2]);
          // Preserve eyes, lashes, nostrils, lips, glasses & hair edges
          if (diff < 52) {
            const edgeWeight = 1 - diff / 52;
            const alpha = strength * edgeWeight;
            result[i] = Math.round(r + (blurData[i] - r) * alpha);
            result[i + 1] = Math.round(g + (blurData[i + 1] - g) * alpha);
            result[i + 2] = Math.round(b + (blurData[i + 2] - b) * alpha);
          }
        }
      }
    }
  }

  // Step 3: Luminance-safe unsharp masking
  if (cfg.sharpness > 0) {
    const sharpAmount = clampNumber(cfg.sharpness / 100, 0, 1) * 0.85;
    const copy = new Uint8ClampedArray(result);
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const idx = (y * w + x) * 4;
        const top = idx - w * 4;
        const bot = idx + w * 4;
        const left = idx - 4;
        const right = idx + 4;

        const rBlur = (copy[top] + copy[bot] + copy[left] + copy[right] + copy[idx] * 2) / 6;
        const gBlur =
          (copy[top + 1] + copy[bot + 1] + copy[left + 1] + copy[right + 1] + copy[idx + 1] * 2) /
          6;
        const bBlur =
          (copy[top + 2] + copy[bot + 2] + copy[left + 2] + copy[right + 2] + copy[idx + 2] * 2) /
          6;

        const lumOrig = 0.299 * copy[idx] + 0.587 * copy[idx + 1] + 0.114 * copy[idx + 2];
        const lumBlur = 0.299 * rBlur + 0.587 * gBlur + 0.114 * bBlur;
        const delta = (lumOrig - lumBlur) * sharpAmount;

        if (Math.abs(delta) > 0.6) {
          result[idx] = clampNumber(Math.round(copy[idx] + delta), 0, 255);
          result[idx + 1] = clampNumber(Math.round(copy[idx + 1] + delta), 0, 255);
          result[idx + 2] = clampNumber(Math.round(copy[idx + 2] + delta), 0, 255);
        }
      }
    }
  }

  baseImg.data.set(result);
  ctx.putImageData(baseImg, 0, 0);
  return out;
}

/**
 * Samples average brightness & warmth of the portrait center so the free
 * on-device outfit overlay matches photo lighting naturally.
 */
function samplePortraitLighting(canvas: HTMLCanvasElement): {
  luma: number; // 0..1
  warmShift: number; // -0.1..0.1
} {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return { luma: 0.58, warmShift: 0 };
  const x0 = Math.floor(canvas.width * 0.34);
  const y0 = Math.floor(canvas.height * 0.28);
  const sw = Math.max(8, Math.floor(canvas.width * 0.32));
  const sh = Math.max(8, Math.floor(canvas.height * 0.32));
  const data = ctx.getImageData(x0, y0, sw, sh).data;
  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  const count = Math.max(1, data.length / 4);
  for (let i = 0; i < data.length; i += 4) {
    sumR += data[i];
    sumG += data[i + 1];
    sumB += data[i + 2];
  }
  const r = sumR / count / 255;
  const g = sumG / count / 255;
  const b = sumB / count / 255;
  const luma = 0.299 * r + 0.587 * g + 0.114 * b;
  const warmShift = clampNumber((r - b) * 0.25, -0.06, 0.08);
  return { luma: clampNumber(luma, 0.28, 0.88), warmShift };
}

/**
 * Builds a subtle woven fabric micro-grain pattern for photorealistic garment shading.
 */
function createFabricPattern(
  ctx: CanvasRenderingContext2D,
  alpha = 0.05
): CanvasPattern | null {
  const p = document.createElement('canvas');
  p.width = 6;
  p.height = 6;
  const pCtx = p.getContext('2d');
  if (!pCtx) return null;
  pCtx.fillStyle = `rgba(255,255,255,${alpha})`;
  pCtx.fillRect(0, 0, 2, 1);
  pCtx.fillRect(3, 3, 2, 1);
  pCtx.fillStyle = `rgba(0,0,0,${alpha * 1.4})`;
  pCtx.fillRect(0, 2, 1, 2);
  pCtx.fillRect(3, 5, 1, 1);
  return ctx.createPattern(p, 'repeat');
}

/**
 * 100% Free, on-device tailored outfit overlay renderer.
 * Preserves the user's exact face, hair, ears, and skin tone — only renders below the neck/collar.
 */
export function renderProfessionalOutfitOverlay(
  srcCanvas: HTMLCanvasElement,
  fit: OutfitFitConfig
): HTMLCanvasElement {
  const w = srcCanvas.width;
  const h = srcCanvas.height;
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const ctx = out.getContext('2d');
  if (!ctx) return srcCanvas;

  ctx.drawImage(srcCanvas, 0, 0);
  if (fit.outfitId === 'original') return out;

  // Render outfit onto a separate layer first so we can apply lighting match cleanly
  const layer = document.createElement('canvas');
  layer.width = w;
  layer.height = h;
  const g = layer.getContext('2d');
  if (!g) return out;

  const cx = w * (0.5 + fit.offsetX / 100);
  const collarY = h * (0.765 + fit.offsetY / 100);
  const u = Math.min(w, h * 0.8) * fit.scale; // base unit tied to portrait width

  const fabricPat = createFabricPattern(g, 0.045);

  const drawJacketBase = (
    topColor: string,
    midColor: string,
    edgeColor: string,
    lapelColor: string,
    lapelHighlight: string,
    shirtTop: string,
    shirtShadow: string,
    tieMode: 'none' | 'burgundy' | 'navy-stripe'
  ) => {
    const neckHalfW = u * 0.19;
    const shoulderHalfW = u * 0.64;
    const bottomY = h + u * 0.25;
    const vBottomY = collarY + u * 0.56;

    // 1. Subtle contact shadow cast on the user's lower neck just above collar
    g.save();
    const neckShadow = g.createRadialGradient(
      cx,
      collarY + u * 0.02,
      u * 0.06,
      cx,
      collarY + u * 0.03,
      u * 0.26
    );
    neckShadow.addColorStop(0, 'rgba(15, 18, 25, 0.26)');
    neckShadow.addColorStop(1, 'rgba(15, 18, 25, 0)');
    g.fillStyle = neckShadow;
    g.beginPath();
    g.ellipse(cx, collarY + u * 0.01, u * 0.25, u * 0.08, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();

    // 2. Crisp dress shirt V-insert
    g.save();
    const shirtGrad = g.createLinearGradient(cx - neckHalfW, collarY, cx + neckHalfW, vBottomY);
    shirtGrad.addColorStop(0, shirtShadow);
    shirtGrad.addColorStop(0.5, shirtTop);
    shirtGrad.addColorStop(1, shirtShadow);
    g.fillStyle = shirtGrad;
    g.beginPath();
    g.moveTo(cx - neckHalfW * 1.12, collarY - u * 0.04);
    g.quadraticCurveTo(cx, collarY + u * 0.14, cx + neckHalfW * 1.12, collarY - u * 0.04);
    g.lineTo(cx + neckHalfW * 1.35, bottomY);
    g.lineTo(cx - neckHalfW * 1.35, bottomY);
    g.closePath();
    g.fill();

    // Soft shirt centerline placket / crease
    if (tieMode === 'none') {
      g.fillStyle = 'rgba(100,116,139,0.14)';
      g.fillRect(cx - u * 0.018, collarY + u * 0.16, u * 0.036, bottomY - collarY);
      // Small subtle buttons
      for (let bi = 0; bi < 2; bi++) {
        const by = collarY + u * (0.28 + bi * 0.14);
        g.fillStyle = '#cbd5e1';
        g.beginPath();
        g.arc(cx, by, u * 0.011, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = 'rgba(71,85,105,0.45)';
        g.lineWidth = Math.max(1, u * 0.0025);
        g.stroke();
      }
    }
    g.restore();

    // 3. Silk Tie (for Black Suit & Navy Suit)
    if (tieMode !== 'none') {
      g.save();
      const tieTop = collarY + u * 0.095;
      const knotH = u * 0.085;
      const knotW = u * 0.056;
      const c1 = tieMode === 'burgundy' ? '#58111a' : '#172e5c';
      const c2 = tieMode === 'burgundy' ? '#8f1d2c' : '#2b55a3';
      const c3 = tieMode === 'burgundy' ? '#360910' : '#0f1f40';

      // Drop shadow under tie
      g.shadowColor = 'rgba(0,0,0,0.34)';
      g.shadowBlur = u * 0.032;
      g.shadowOffsetY = u * 0.01;

      // Tie blade
      const bladeGrad = g.createLinearGradient(cx - knotW * 1.4, tieTop, cx + knotW * 1.4, tieTop);
      bladeGrad.addColorStop(0, c3);
      bladeGrad.addColorStop(0.42, c2);
      bladeGrad.addColorStop(0.68, c1);
      bladeGrad.addColorStop(1, c3);
      g.fillStyle = bladeGrad;
      g.beginPath();
      g.moveTo(cx - knotW * 0.56, tieTop + knotH * 0.8);
      g.lineTo(cx + knotW * 0.56, tieTop + knotH * 0.8);
      g.lineTo(cx + knotW * 1.38, bottomY);
      g.lineTo(cx - knotW * 1.38, bottomY);
      g.closePath();
      g.fill();

      // Subtle diagonal silk twill stripes for navy tie
      if (tieMode === 'navy-stripe') {
        g.save();
        g.clip();
        g.shadowColor = 'transparent';
        g.strokeStyle = 'rgba(226, 232, 240, 0.22)';
        g.lineWidth = Math.max(1.2, u * 0.009);
        for (let sy = tieTop; sy < bottomY + u * 0.2; sy += u * 0.058) {
          g.beginPath();
          g.moveTo(cx - u * 0.16, sy + u * 0.09);
          g.lineTo(cx + u * 0.16, sy - u * 0.09);
          g.stroke();
        }
        g.restore();
      }

      // Tie dimple
      g.shadowColor = 'transparent';
      g.fillStyle = 'rgba(0,0,0,0.28)';
      g.beginPath();
      g.ellipse(cx, tieTop + knotH * 1.15, knotW * 0.18, knotH * 0.46, 0, 0, Math.PI * 2);
      g.fill();

      // Windsor knot
      const knotGrad = g.createLinearGradient(cx - knotW, tieTop, cx + knotW, tieTop + knotH);
      knotGrad.addColorStop(0, c2);
      knotGrad.addColorStop(0.55, c1);
      knotGrad.addColorStop(1, c3);
      g.fillStyle = knotGrad;
      g.shadowColor = 'rgba(0,0,0,0.35)';
      g.shadowBlur = u * 0.025;
      g.beginPath();
      g.moveTo(cx - knotW, tieTop);
      g.quadraticCurveTo(cx, tieTop - u * 0.012, cx + knotW, tieTop);
      g.lineTo(cx + knotW * 0.62, tieTop + knotH);
      g.quadraticCurveTo(cx, tieTop + knotH * 1.12, cx - knotW * 0.62, tieTop + knotH);
      g.closePath();
      g.fill();
      g.restore();
    }

    // 4. Crisp spread shirt collar points (left & right)
    g.save();
    g.shadowColor = 'rgba(15, 23, 42, 0.22)';
    g.shadowBlur = u * 0.025;
    g.shadowOffsetY = u * 0.008;
    for (const dir of [-1, 1]) {
      const colGrad = g.createLinearGradient(
        cx + dir * u * 0.02,
        collarY - u * 0.04,
        cx + dir * u * 0.22,
        collarY + u * 0.16
      );
      colGrad.addColorStop(0, '#ffffff');
      colGrad.addColorStop(0.75, shirtTop);
      colGrad.addColorStop(1, '#d8e0ea');
      g.fillStyle = colGrad;
      g.beginPath();
      g.moveTo(cx + dir * neckHalfW * 0.96, collarY - u * 0.07);
      g.quadraticCurveTo(
        cx + dir * u * 0.11,
        collarY + u * (tieMode === 'none' ? 0.08 : 0.045),
        cx + dir * (tieMode === 'none' ? u * 0.038 : u * 0.018),
        collarY + u * (tieMode === 'none' ? 0.17 : 0.095)
      );
      g.lineTo(
        cx + dir * neckHalfW * (tieMode === 'none' ? 0.94 : 0.88),
        collarY + u * (tieMode === 'none' ? 0.24 : 0.19)
      );
      g.lineTo(cx + dir * neckHalfW * 1.24, collarY + u * 0.04);
      g.closePath();
      g.fill();

      // Subtle collar edge stitching
      g.shadowColor = 'transparent';
      g.strokeStyle = 'rgba(148,163,184,0.35)';
      g.lineWidth = Math.max(0.8, u * 0.0022);
      g.stroke();
    }
    g.restore();

    // 5. Tailored Jacket Shoulders & Torso
    g.save();
    const jacketGrad = g.createLinearGradient(cx - shoulderHalfW, collarY, cx + shoulderHalfW, bottomY);
    jacketGrad.addColorStop(0, edgeColor);
    jacketGrad.addColorStop(0.24, midColor);
    jacketGrad.addColorStop(0.5, topColor);
    jacketGrad.addColorStop(0.76, midColor);
    jacketGrad.addColorStop(1, edgeColor);

    g.fillStyle = jacketGrad;
    g.beginPath();
    g.moveTo(cx - neckHalfW * 1.02, collarY - u * 0.065);
    g.bezierCurveTo(
      cx - u * 0.34,
      collarY + u * 0.02,
      cx - shoulderHalfW * 0.9,
      collarY + u * 0.085,
      cx - shoulderHalfW * 1.15,
      collarY + u * 0.28
    );
    g.lineTo(cx - shoulderHalfW * 1.28, bottomY);
    g.lineTo(cx + shoulderHalfW * 1.28, bottomY);
    g.lineTo(cx + shoulderHalfW * 1.15, collarY + u * 0.28);
    g.bezierCurveTo(
      cx + shoulderHalfW * 0.9,
      collarY + u * 0.085,
      cx + u * 0.34,
      collarY + u * 0.02,
      cx + neckHalfW * 1.02,
      collarY - u * 0.065
    );
    // Cutout V-neck for shirt & tie
    g.lineTo(cx + neckHalfW * 0.92, collarY + u * 0.05);
    g.quadraticCurveTo(cx + u * 0.14, collarY + u * 0.34, cx, vBottomY);
    g.quadraticCurveTo(cx - u * 0.14, collarY + u * 0.34, cx - neckHalfW * 0.92, collarY + u * 0.05);
    g.closePath();
    g.fill();

    // Subtle fabric grain weave
    if (fabricPat) {
      g.save();
      g.clip();
      g.fillStyle = fabricPat;
      g.fillRect(0, collarY - u * 0.15, w, h - collarY + u * 0.4);

      // Soft studio highlight across upper shoulders
      const shHighlight = g.createRadialGradient(
        cx,
        collarY + u * 0.03,
        u * 0.1,
        cx,
        collarY + u * 0.12,
        u * 0.72
      );
      shHighlight.addColorStop(0, 'rgba(255,255,255,0.08)');
      shHighlight.addColorStop(0.55, 'rgba(255,255,255,0.02)');
      shHighlight.addColorStop(1, 'rgba(0,0,0,0.22)');
      g.fillStyle = shHighlight;
      g.fillRect(0, collarY - u * 0.15, w, h - collarY + u * 0.4);
      g.restore();
    }
    g.restore();

    // 6. Notched Suit Lapels (left & right) with realistic shadow
    g.save();
    for (const dir of [-1, 1]) {
      g.shadowColor = 'rgba(0,0,0,0.42)';
      g.shadowBlur = u * 0.028;
      g.shadowOffsetX = dir * u * 0.008;
      g.shadowOffsetY = u * 0.006;

      const lapGrad = g.createLinearGradient(
        cx + dir * u * 0.04,
        collarY,
        cx + dir * u * 0.34,
        collarY + u * 0.36
      );
      lapGrad.addColorStop(0, lapelHighlight);
      lapGrad.addColorStop(0.55, lapelColor);
      lapGrad.addColorStop(1, edgeColor);
      g.fillStyle = lapGrad;

      g.beginPath();
      g.moveTo(cx + dir * neckHalfW * 0.96, collarY - u * 0.068);
      g.lineTo(cx + dir * neckHalfW * 1.46, collarY - u * 0.02);
      g.lineTo(cx + dir * u * 0.31, collarY + u * 0.12);
      // Notch indent
      g.lineTo(cx + dir * u * 0.245, collarY + u * 0.16);
      g.lineTo(cx + dir * u * 0.325, collarY + u * 0.215);
      // Taper down to V point
      g.quadraticCurveTo(cx + dir * u * 0.21, collarY + u * 0.42, cx, vBottomY + u * 0.02);
      g.quadraticCurveTo(
        cx + dir * u * 0.14,
        collarY + u * 0.32,
        cx + dir * neckHalfW * 0.9,
        collarY + u * 0.04
      );
      g.closePath();
      g.fill();

      // Subtle pick-stitch highlight along lapel edge
      g.shadowColor = 'transparent';
      g.strokeStyle = 'rgba(255,255,255,0.12)';
      g.lineWidth = Math.max(0.8, u * 0.0025);
      g.stroke();
    }
    g.restore();
  };

  if (fit.outfitId === 'black-suit') {
    drawJacketBase(
      '#1e2128',
      '#16181e',
      '#0b0d11',
      '#1b1e25',
      '#2c313b',
      '#f8fafc',
      '#dce3ec',
      'burgundy'
    );
  } else if (fit.outfitId === 'navy-suit') {
    drawJacketBase(
      '#203562',
      '#162647',
      '#0d182e',
      '#1b2f58',
      '#304b84',
      '#f8fafc',
      '#dbe4ef',
      'navy-stripe'
    );
  } else if (fit.outfitId === 'grey-blazer') {
    drawJacketBase(
      '#586577',
      '#475363',
      '#303946',
      '#4f5c6e',
      '#6c7a8e',
      '#ffffff',
      '#dfe6ee',
      'none'
    );
  } else if (fit.outfitId === 'white-shirt') {
    const neckHalfW = u * 0.2;
    const shoulderHalfW = u * 0.62;
    const bottomY = h + u * 0.25;

    // Soft shirt body
    const sGrad = g.createLinearGradient(cx - shoulderHalfW, collarY, cx + shoulderHalfW, bottomY);
    sGrad.addColorStop(0, '#cfd8e3');
    sGrad.addColorStop(0.25, '#eef2f6');
    sGrad.addColorStop(0.5, '#ffffff');
    sGrad.addColorStop(0.75, '#eef2f6');
    sGrad.addColorStop(1, '#cfd8e3');
    g.fillStyle = sGrad;
    g.beginPath();
    g.moveTo(cx - neckHalfW * 1.0, collarY - u * 0.05);
    g.bezierCurveTo(
      cx - u * 0.34,
      collarY + u * 0.025,
      cx - shoulderHalfW * 0.88,
      collarY + u * 0.095,
      cx - shoulderHalfW * 1.15,
      collarY + u * 0.28
    );
    g.lineTo(cx - shoulderHalfW * 1.25, bottomY);
    g.lineTo(cx + shoulderHalfW * 1.25, bottomY);
    g.lineTo(cx + shoulderHalfW * 1.15, collarY + u * 0.28);
    g.bezierCurveTo(
      cx + shoulderHalfW * 0.88,
      collarY + u * 0.095,
      cx + u * 0.34,
      collarY + u * 0.025,
      cx + neckHalfW * 1.0,
      collarY - u * 0.05
    );
    g.quadraticCurveTo(cx, collarY + u * 0.16, cx - neckHalfW * 1.0, collarY - u * 0.05);
    g.closePath();
    g.fill();

    // Shoulder seams & placket
    g.strokeStyle = 'rgba(148,163,184,0.38)';
    g.lineWidth = Math.max(1, u * 0.003);
    g.fillStyle = 'rgba(226,232,240,0.65)';
    g.fillRect(cx - u * 0.024, collarY + u * 0.14, u * 0.048, bottomY - collarY);
    g.strokeRect(cx - u * 0.024, collarY + u * 0.14, u * 0.048, bottomY - collarY);

    for (let bi = 0; bi < 3; bi++) {
      const by = collarY + u * (0.24 + bi * 0.13);
      g.fillStyle = '#f8fafc';
      g.beginPath();
      g.arc(cx, by, u * 0.011, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = 'rgba(100,116,139,0.5)';
      g.stroke();
    }

    // Crisp collar points
    g.save();
    g.shadowColor = 'rgba(15, 23, 42, 0.2)';
    g.shadowBlur = u * 0.024;
    g.shadowOffsetY = u * 0.008;
    for (const dir of [-1, 1]) {
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.moveTo(cx + dir * neckHalfW * 0.96, collarY - u * 0.07);
      g.quadraticCurveTo(
        cx + dir * u * 0.11,
        collarY + u * 0.08,
        cx + dir * u * 0.032,
        collarY + u * 0.155
      );
      g.lineTo(cx + dir * neckHalfW * 0.98, collarY + u * 0.235);
      g.lineTo(cx + dir * neckHalfW * 1.24, collarY + u * 0.045);
      g.closePath();
      g.fill();
      g.strokeStyle = 'rgba(148,163,184,0.4)';
      g.stroke();
    }
    g.restore();
  } else if (fit.outfitId === 'traditional') {
    // Classic tailored dark charcoal/obsidian sherwani / shalwar kameez with mandarin collar & subtle gold trim
    const neckHalfW = u * 0.205;
    const shoulderHalfW = u * 0.63;
    const bottomY = h + u * 0.25;

    const bodyGrad = g.createLinearGradient(cx - shoulderHalfW, collarY, cx + shoulderHalfW, bottomY);
    bodyGrad.addColorStop(0, '#12100e');
    bodyGrad.addColorStop(0.26, '#231f1c');
    bodyGrad.addColorStop(0.5, '#2e2925');
    bodyGrad.addColorStop(0.74, '#231f1c');
    bodyGrad.addColorStop(1, '#12100e');

    g.fillStyle = bodyGrad;
    g.beginPath();
    g.moveTo(cx - neckHalfW, collarY - u * 0.01);
    g.bezierCurveTo(
      cx - u * 0.35,
      collarY + u * 0.04,
      cx - shoulderHalfW * 0.88,
      collarY + u * 0.1,
      cx - shoulderHalfW * 1.16,
      collarY + u * 0.29
    );
    g.lineTo(cx - shoulderHalfW * 1.26, bottomY);
    g.lineTo(cx + shoulderHalfW * 1.26, bottomY);
    g.lineTo(cx + shoulderHalfW * 1.16, collarY + u * 0.29);
    g.bezierCurveTo(
      cx + shoulderHalfW * 0.88,
      collarY + u * 0.1,
      cx + u * 0.35,
      collarY + u * 0.04,
      cx + neckHalfW,
      collarY - u * 0.01
    );
    g.quadraticCurveTo(cx, collarY + u * 0.075, cx - neckHalfW, collarY - u * 0.01);
    g.closePath();
    g.fill();

    if (fabricPat) {
      g.save();
      g.clip();
      g.fillStyle = fabricPat;
      g.fillRect(0, collarY - u * 0.15, w, h - collarY + u * 0.4);
      g.restore();
    }

    // Raised Mandarin / Bandhgala collar
    g.save();
    g.shadowColor = 'rgba(0,0,0,0.45)';
    g.shadowBlur = u * 0.025;
    g.shadowOffsetY = u * 0.008;
    const bandGrad = g.createLinearGradient(cx - neckHalfW, collarY, cx + neckHalfW, collarY);
    bandGrad.addColorStop(0, '#171412');
    bandGrad.addColorStop(0.5, '#342e29');
    bandGrad.addColorStop(1, '#171412');
    g.fillStyle = bandGrad;
    g.beginPath();
    g.moveTo(cx - neckHalfW * 1.02, collarY - u * 0.09);
    g.quadraticCurveTo(cx, collarY + u * 0.015, cx + neckHalfW * 1.02, collarY - u * 0.09);
    g.lineTo(cx + neckHalfW * 1.07, collarY + u * 0.02);
    g.quadraticCurveTo(cx, collarY + u * 0.115, cx - neckHalfW * 1.07, collarY + u * 0.02);
    g.closePath();
    g.fill();

    // Subtle antique gold embroidery piping on collar & front placket
    g.shadowColor = 'transparent';
    g.strokeStyle = 'rgba(214, 179, 106, 0.72)';
    g.lineWidth = Math.max(1.2, u * 0.0045);
    g.beginPath();
    g.moveTo(cx - neckHalfW * 0.96, collarY - u * 0.072);
    g.quadraticCurveTo(cx, collarY + u * 0.028, cx + neckHalfW * 0.96, collarY - u * 0.072);
    g.stroke();

    // Front placket seam & antique gold buttons
    g.strokeStyle = 'rgba(214, 179, 106, 0.5)';
    g.lineWidth = Math.max(1, u * 0.0038);
    g.beginPath();
    g.moveTo(cx, collarY + u * 0.06);
    g.lineTo(cx, bottomY);
    g.stroke();

    for (let bi = 0; bi < 3; bi++) {
      const by = collarY + u * (0.14 + bi * 0.125);
      const btnGrad = g.createRadialGradient(
        cx - u * 0.004,
        by - u * 0.004,
        u * 0.002,
        cx,
        by,
        u * 0.016
      );
      btnGrad.addColorStop(0, '#f3dba0');
      btnGrad.addColorStop(0.6, '#c7a052');
      btnGrad.addColorStop(1, '#6f5522');
      g.fillStyle = btnGrad;
      g.beginPath();
      g.arc(cx, by, u * 0.015, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  }

  // Apply automatic lighting match so the outfit blends naturally with the photo
  const { luma } = samplePortraitLighting(srcCanvas);
  const matchWeight = clampNumber(fit.lightMatch / 100, 0, 1);
  const targetBrightness = 100 + (luma - 0.54) * 52 * matchWeight;
  ctx.save();
  ctx.filter = `brightness(${clampNumber(targetBrightness, 76, 126).toFixed(1)}%)`;
  ctx.drawImage(layer, 0, 0);
  ctx.restore();

  return out;
}

/**
 * Extracts a standalone alpha mask canvas from a cutout image canvas.
 * Mask stores alpha values in the canvas's alpha channel (white RGB + alpha).
 */
export function extractAlphaMaskCanvas(cutoutCanvas: HTMLCanvasElement): HTMLCanvasElement {
  const w = cutoutCanvas.width;
  const h = cutoutCanvas.height;
  const mask = document.createElement('canvas');
  mask.width = w;
  mask.height = h;
  const sCtx = cutoutCanvas.getContext('2d', { willReadFrequently: true });
  const mCtx = mask.getContext('2d');
  if (!sCtx || !mCtx) return mask;

  const src = sCtx.getImageData(0, 0, w, h);
  const dst = mCtx.createImageData(w, h);
  for (let i = 0; i < src.data.length; i += 4) {
    dst.data[i] = 255;
    dst.data[i + 1] = 255;
    dst.data[i + 2] = 255;
    dst.data[i + 3] = src.data[i + 3];
  }
  mCtx.putImageData(dst, 0, 0);
  return mask;
}

/**
 * Removes background on-device using existing @imgly/background-removal neural model
 * with automatic offline studio flood-fill fallback.
 */
export async function removePassportBackground(
  srcCanvas: HTMLCanvasElement,
  onProgress?: (percent: number, status: string) => void
): Promise<{ maskCanvas: HTMLCanvasElement; engineNotice?: string }> {
  const blob = await canvasToBlob(srcCanvas, 'image/png');
  const file = new File([blob], 'passport-subject.png', { type: 'image/png' });

  const res = await removeImageBackground(
    file,
    {
      engine: 'ai',
      feather: 1.4,
      despill: true,
      fillMode: 'transparent',
      outputFormat: 'png',
    },
    onProgress
  );

  const loaded = await loadImageElement(res.blob);
  try {
    const cutout = document.createElement('canvas');
    cutout.width = srcCanvas.width;
    cutout.height = srcCanvas.height;
    const ctx = cutout.getContext('2d');
    if (ctx) {
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(loaded.img, 0, 0, cutout.width, cutout.height);
    }
    return {
      maskCanvas: extractAlphaMaskCanvas(cutout),
      engineNotice: res.notice,
    };
  } finally {
    if (loaded.objectUrl) URL.revokeObjectURL(loaded.objectUrl);
  }
}

/**
 * Composites the foreground portrait with an optional alpha mask, edge smoothing,
 * chosen background color (or transparent), and optional thin white print border.
 */
export function compositePassportPhoto(
  fgCanvas: HTMLCanvasElement,
  maskCanvas: HTMLCanvasElement | null,
  options: {
    bgColor: string; // 'transparent' or hex
    edgeSmooth: number; // 0..100
    thinWhiteBorder: boolean;
    outW?: number;
    outH?: number;
  }
): HTMLCanvasElement {
  const w = options.outW ?? fgCanvas.width;
  const h = options.outH ?? fgCanvas.height;

  // Build masked foreground at target size
  const fg = document.createElement('canvas');
  fg.width = w;
  fg.height = h;
  const fCtx = fg.getContext('2d');
  if (!fCtx) return fgCanvas;

  fCtx.imageSmoothingEnabled = true;
  fCtx.imageSmoothingQuality = 'high';
  fCtx.drawImage(fgCanvas, 0, 0, w, h);

  if (maskCanvas) {
    const smoothMask = document.createElement('canvas');
    smoothMask.width = w;
    smoothMask.height = h;
    const smCtx = smoothMask.getContext('2d');
    if (smCtx) {
      const featherPx = (options.edgeSmooth / 100) * Math.max(1.2, Math.min(w, h) * 0.0085);
      if (featherPx > 0.25) {
        smCtx.filter = `blur(${featherPx.toFixed(2)}px)`;
      }
      smCtx.drawImage(maskCanvas, 0, 0, w, h);
      smCtx.filter = 'none';

      // Slight alpha contrast tighten so hair edges stay crisp instead of foggy
      if (options.edgeSmooth > 0) {
        const mImg = smCtx.getImageData(0, 0, w, h);
        const md = mImg.data;
        for (let i = 3; i < md.length; i += 4) {
          const a = md[i];
          if (a > 0 && a < 255) {
            md[i] = clampNumber(Math.round((a - 18) * 1.14), 0, 255);
          }
        }
        smCtx.putImageData(mImg, 0, 0);
      }

      fCtx.globalCompositeOperation = 'destination-in';
      fCtx.drawImage(smoothMask, 0, 0);
      fCtx.globalCompositeOperation = 'source-over';
    }
  }

  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const oCtx = out.getContext('2d');
  if (!oCtx) return fg;

  if (options.bgColor !== 'transparent') {
    oCtx.fillStyle = options.bgColor;
    oCtx.fillRect(0, 0, w, h);
  }
  oCtx.drawImage(fg, 0, 0);

  if (options.thinWhiteBorder) {
    const bw = Math.max(2, Math.round(Math.min(w, h) * 0.012));
    oCtx.strokeStyle = '#FFFFFF';
    oCtx.lineWidth = bw * 2;
    oCtx.strokeRect(0, 0, w, h);
    // Faint inner hairline when background is also white so the border stays cut-visible
    if (options.bgColor.toUpperCase() === '#FFFFFF') {
      oCtx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
      oCtx.lineWidth = Math.max(1, Math.round(bw * 0.35));
      oCtx.strokeRect(0.5, 0.5, w - 1, h - 1);
    }
  }

  return out;
}

export interface PrintSheetResult {
  canvas: HTMLCanvasElement;
  paperWidthMm: number;
  paperHeightMm: number;
  cols: number;
  rows: number;
  renderedCopies: number;
  scaleFactor: number; // 1 = exact physical size
}

/**
 * Generates a 300 DPI printable sheet (4x6 inch or A4) with hairline cut marks and clean gaps.
 */
export function renderPrintSheetCanvas(
  photoCanvas: HTMLCanvasElement,
  photoWidthMm: number,
  photoHeightMm: number,
  paper: PrintPaperId,
  copies: PrintCopyCount
): PrintSheetResult {
  const basePaper =
    paper === '4x6'
      ? { w: 101.6, h: 152.4 } // 4x6 in
      : { w: 210, h: 297 }; // A4

  const marginMm = paper === '4x6' ? 4 : 8;
  const gapMm = paper === '4x6' ? 2.4 : 3.5;

  // Evaluate candidate (paper orientation, cols, rows) that maximizes photo scale (capped at 1.0 = exact size)
  const orientations = [
    { pw: basePaper.w, ph: basePaper.h },
    { pw: basePaper.h, ph: basePaper.w },
  ];

  let best = {
    pw: basePaper.w,
    ph: basePaper.h,
    cols: 2,
    rows: Math.ceil(copies / 2),
    scale: 0,
  };

  for (const o of orientations) {
    const availW = o.pw - marginMm * 2;
    const availH = o.ph - marginMm * 2 - 4; // room for tiny bottom spec note
    for (let cols = 1; cols <= copies; cols++) {
      const rows = Math.ceil(copies / cols);
      if (cols * rows - copies > Math.max(1, Math.floor(cols / 2)) && copies > 4) continue;
      const cellMaxW = (availW - gapMm * (cols - 1)) / cols;
      const cellMaxH = (availH - gapMm * (rows - 1)) / rows;
      if (cellMaxW <= 5 || cellMaxH <= 5) continue;
      const s = Math.min(1, cellMaxW / photoWidthMm, cellMaxH / photoHeightMm);
      if (s > best.scale + 0.001) {
        best = { pw: o.pw, ph: o.ph, cols, rows, scale: s };
      }
    }
  }

  const sheetW = mmToPx300(best.pw);
  const sheetH = mmToPx300(best.ph);
  const tileW = Math.round(mmToPx300(photoWidthMm) * best.scale);
  const tileH = Math.round(mmToPx300(photoHeightMm) * best.scale);
  const gapPx = Math.round((gapMm / 25.4) * 300);

  const gridW = best.cols * tileW + (best.cols - 1) * gapPx;
  const gridH = best.rows * tileH + (best.rows - 1) * gapPx;
  const startX = Math.round((sheetW - gridW) * 0.5);
  const startY = Math.round((sheetH - gridH) * 0.48);

  const canvas = document.createElement('canvas');
  canvas.width = sheetW;
  canvas.height = sheetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return {
      canvas,
      paperWidthMm: best.pw,
      paperHeightMm: best.ph,
      cols: best.cols,
      rows: best.rows,
      renderedCopies: copies,
      scaleFactor: best.scale,
    };
  }

  // Clean pure white photo paper
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, sheetW, sheetH);

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const markLen = Math.max(10, Math.round(gapPx * 0.52));
  const markOffset = Math.max(2, Math.round(gapPx * 0.14));
  let drawn = 0;

  for (let r = 0; r < best.rows; r++) {
    for (let c = 0; c < best.cols; c++) {
      if (drawn >= copies) break;
      const x = startX + c * (tileW + gapPx);
      const y = startY + r * (tileH + gapPx);

      ctx.drawImage(photoCanvas, x, y, tileW, tileH);

      // Subtle guide hairline border
      ctx.strokeStyle = 'rgba(100, 116, 139, 0.35)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 0.5, y + 0.5, tileW - 1, tileH - 1);

      // Corner precision cut marks
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = Math.max(1.2, Math.round(sheetW / 1200));
      ctx.beginPath();
      // Top-left
      ctx.moveTo(x - markOffset - markLen, y);
      ctx.lineTo(x - markOffset, y);
      ctx.moveTo(x, y - markOffset - markLen);
      ctx.lineTo(x, y - markOffset);
      // Top-right
      ctx.moveTo(x + tileW + markOffset, y);
      ctx.lineTo(x + tileW + markOffset + markLen, y);
      ctx.moveTo(x + tileW, y - markOffset - markLen);
      ctx.lineTo(x + tileW, y - markOffset);
      // Bottom-left
      ctx.moveTo(x - markOffset - markLen, y + tileH);
      ctx.lineTo(x - markOffset, y + tileH);
      ctx.moveTo(x, y + tileH + markOffset);
      ctx.lineTo(x, y + tileH + markOffset + markLen);
      // Bottom-right
      ctx.moveTo(x + tileW + markOffset, y + tileH);
      ctx.lineTo(x + tileW + markOffset + markLen, y + tileH);
      ctx.moveTo(x + tileW, y + tileH + markOffset);
      ctx.lineTo(x + tileW, y + tileH + markOffset + markLen);
      ctx.stroke();

      drawn++;
    }
  }

  // Tiny unobtrusive print calibration footer
  const fontSize = Math.max(18, Math.round(sheetW * 0.015));
  ctx.fillStyle = '#64748b';
  ctx.font = `500 ${fontSize}px system-ui, -apple-system, sans-serif`;
  ctx.textAlign = 'center';
  const paperLabel = paper === '4x6' ? '4×6 in' : 'A4';
  const scaleNote =
    best.scale < 0.995
      ? ` · Scaled ${Math.round(best.scale * 100)}% to fit ${copies} copies`
      : ' · Print at 100% (Actual Size)';
  ctx.fillText(
    `${Math.round(photoWidthMm * 10) / 10}×${Math.round(photoHeightMm * 10) / 10} mm · ${copies} copies · ${paperLabel} @ 300 DPI${scaleNote}`,
    sheetW * 0.5,
    sheetH - Math.max(18, Math.round(sheetH * 0.016))
  );

  return {
    canvas,
    paperWidthMm: best.pw,
    paperHeightMm: best.ph,
    cols: best.cols,
    rows: best.rows,
    renderedCopies: drawn,
    scaleFactor: best.scale,
  };
}

/**
 * Encodes a canvas to JPEG or PNG; if JPEG and targetMaxKb is set, uses binary search
 * on quality (0.12..userQuality) to fit inside the target file size limit.
 */
export async function encodeCanvasToTargetSize(
  canvas: HTMLCanvasElement,
  format: 'jpg' | 'png',
  preferredQuality: number, // 0.3..1.0
  targetMaxKb: number | null
): Promise<{ blob: Blob; qualityUsed: number; metTarget: boolean }> {
  if (format === 'png') {
    const blob = await canvasToBlob(canvas, 'image/png');
    return {
      blob,
      qualityUsed: 1,
      metTarget: targetMaxKb ? blob.size <= targetMaxKb * 1024 : true,
    };
  }

  const maxQ = clampNumber(preferredQuality, 0.25, 0.98);
  const initial = await canvasToBlob(canvas, 'image/jpeg', maxQ);
  if (!targetMaxKb || initial.size <= targetMaxKb * 1024) {
    return { blob: initial, qualityUsed: maxQ, metTarget: true };
  }

  const limitBytes = targetMaxKb * 1024;
  let low = 0.1;
  let high = maxQ;
  let bestBlob: Blob | null = null;
  let bestQ = low;

  for (let i = 0; i < 8; i++) {
    const mid = (low + high) * 0.5;
    const candidate = await canvasToBlob(canvas, 'image/jpeg', mid);
    if (candidate.size <= limitBytes) {
      bestBlob = candidate;
      bestQ = mid;
      low = mid;
    } else {
      high = mid;
    }
  }

  if (bestBlob) {
    return { blob: bestBlob, qualityUsed: Math.round(bestQ * 100) / 100, metTarget: true };
  }

  const minBlob = await canvasToBlob(canvas, 'image/jpeg', 0.1);
  return {
    blob: minBlob,
    qualityUsed: 0.1,
    metTarget: minBlob.size <= limitBytes,
  };
}

/**
 * Wraps a 300 DPI print sheet canvas in an exact physical-dimension PDF using pdf-lib.
 */
export async function buildPrintSheetPdf(
  sheetCanvas: HTMLCanvasElement,
  paperWidthMm: number,
  paperHeightMm: number,
  jpgQuality = 0.94
): Promise<Blob> {
  const jpgBlob = await canvasToBlob(sheetCanvas, 'image/jpeg', clampNumber(jpgQuality, 0.5, 0.98));
  const jpgBytes = new Uint8Array(await jpgBlob.arrayBuffer());

  const pdfDoc = await PDFDocument.create();
  const ptW = (paperWidthMm / 25.4) * 72;
  const ptH = (paperHeightMm / 25.4) * 72;
  const page = pdfDoc.addPage([ptW, ptH]);
  const img = await pdfDoc.embedJpg(jpgBytes);
  page.drawImage(img, { x: 0, y: 0, width: ptW, height: ptH });

  const pdfBytes = await pdfDoc.save();
  return new Blob([pdfBytes.slice().buffer], { type: 'application/pdf' });
}

/**
 * Packages single photo + print sheet PDF + print sheet JPG into one ZIP download.
 */
export async function buildPassportZip(files: Array<{ name: string; blob: Blob }>): Promise<Blob> {
  const zip = new JSZip();
  for (const f of files) {
    zip.file(f.name, f.blob);
  }
  return zip.generateAsync({ type: 'blob' });
}
