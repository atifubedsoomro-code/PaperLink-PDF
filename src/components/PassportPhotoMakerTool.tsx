import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Upload,
  Camera,
  Crop,
  Sparkles,
  Shirt,
  Palette,
  Download,
  Archive,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  FlipHorizontal,
  ZoomIn,
  ZoomOut,
  Check,
  AlertTriangle,
  AlertCircle,
  Info,
  ShieldCheck,
  Eraser,
  Paintbrush,
  Undo2,
  Loader2,
  Eye,
  EyeOff,
  Trash2,
  FileText,
  Image as ImageIcon,
  Wand2,
  ChevronDown,
  ChevronUp,
  SlidersHorizontal,
  Grid2x2,
} from 'lucide-react';
import {
  CropTransform,
  DEFAULT_CROP_TRANSFORM,
  DEFAULT_ENHANCEMENT_CONFIG,
  DEFAULT_OUTFIT_FIT,
  EnhancementConfig,
  FaceDetectionResult,
  OutfitFitConfig,
  PASSPORT_BG_PRESETS,
  PASSPORT_OUTFIT_OPTIONS,
  PASSPORT_SIZE_PRESETS,
  PassportBgPresetId,
  PassportOutfitId,
  PassportSizePresetId,
  PrintCopyCount,
  PrintPaperId,
  applyPassportEnhancements,
  buildPassportZip,
  buildPrintSheetPdf,
  clampNumber,
  compositePassportPhoto,
  computeAutoCrop,
  detectFaceOnDevice,
  encodeCanvasToTargetSize,
  estimateCroppedSourcePixels,
  formatFileSize,
  loadPassportPrefs,
  mmToPx300,
  removePassportBackground,
  renderCroppedPhoto,
  renderPrintSheetCanvas,
  renderProfessionalOutfitOverlay,
  resolveBackgroundHex,
  resolveDimensionsMm,
  savePassportPrefs,
  upscalePassportCanvas,
} from '../services/passportPhotoService';
import { typewriterAudio } from '../services/soundEffects';
import type { ReadyDownloadPayload } from './RobotDownloadPopup';

interface PassportPhotoMakerToolProps {
  onTaskComplete?: (info: {
    headline: string;
    subtext: string;
    statusLabel?: string;
    downloadFile?: ReadyDownloadPayload;
  }) => void;
}

type WizardStep = 1 | 2 | 3 | 4 | 5;

const MAX_FILE_BYTES = 20 * 1024 * 1024; // 20 MB

const STEPS: Array<{
  id: WizardStep;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 1, label: 'Upload Photo', shortLabel: 'Upload', icon: Upload },
  { id: 2, label: 'Crop to Face', shortLabel: 'Crop', icon: Crop },
  { id: 3, label: 'Enhance Quality', shortLabel: 'Enhance', icon: Sparkles },
  { id: 4, label: 'Style Outfit', shortLabel: 'Style', icon: Shirt },
  { id: 5, label: 'Background & Export', shortLabel: 'Export', icon: Palette },
];

const TARGET_KB_OPTIONS: Array<{ label: string; value: number | null }> = [
  { label: 'No limit', value: null },
  { label: 'Under 50 KB', value: 50 },
  { label: 'Under 100 KB', value: 100 },
  { label: 'Under 200 KB', value: 200 },
  { label: 'Under 500 KB', value: 500 },
];

const PHOTO_TIPS = [
  'Stand in front of a plain, evenly lit wall without harsh shadows.',
  'Face the camera directly with your head straight and shoulders square.',
  'Remove glasses if they cause glare or hide your eyes.',
  'Keep a neutral expression with both eyes open and mouth closed.',
  'Use natural front daylight rather than strong overhead or back lighting.',
];

const CHECKERBOARD_BG: React.CSSProperties = {
  backgroundImage:
    'linear-gradient(45deg, #cbd5e1 25%, transparent 25%), linear-gradient(-45deg, #cbd5e1 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #cbd5e1 75%), linear-gradient(-45deg, transparent 75%, #cbd5e1 75%)',
  backgroundSize: '16px 16px',
  backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
  backgroundColor: '#f1f5f9',
};

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/** Interactive Before/After split-comparison canvas viewer */
const BeforeAfterSlider: React.FC<{
  beforeUrl: string;
  afterUrl: string;
  aspectRatio: number;
  beforeLabel?: string;
  afterLabel?: string;
  alt: string;
}> = ({
  beforeUrl,
  afterUrl,
  aspectRatio,
  beforeLabel = 'Before',
  afterLabel = 'After',
  alt,
}) => {
  const [split, setSplit] = useState(50);
  const boxRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);

  const updateFromClientX = (clientX: number) => {
    const el = boxRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    const pct = clampNumber(((clientX - rect.left) / rect.width) * 100, 2, 98);
    setSplit(pct);
  };

  return (
    <div className="flex flex-col items-center gap-2 w-full">
      <div
        ref={boxRef}
        className="relative w-full max-w-[340px] rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 shadow-sm select-none touch-none cursor-ew-resize bg-slate-100 dark:bg-slate-900"
        style={{ aspectRatio: String(aspectRatio) }}
        onPointerDown={(e) => {
          draggingRef.current = true;
          (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
          updateFromClientX(e.clientX);
        }}
        onPointerMove={(e) => {
          if (draggingRef.current) updateFromClientX(e.clientX);
        }}
        onPointerUp={() => {
          draggingRef.current = false;
        }}
        onPointerCancel={() => {
          draggingRef.current = false;
        }}
        aria-label={`${alt} before and after comparison`}
      >
        {/* After (full underneath) */}
        <img
          src={afterUrl}
          alt={`${alt} after`}
          draggable={false}
          className="absolute inset-0 w-full h-full object-cover pointer-events-none"
        />
        {/* Before (clipped left) */}
        <div
          className="absolute inset-0 overflow-hidden pointer-events-none"
          style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}
        >
          <img
            src={beforeUrl}
            alt={`${alt} before`}
            draggable={false}
            className="w-full h-full object-cover"
          />
        </div>
        {/* Divider line & handle */}
        <div
          className="absolute top-0 bottom-0 w-0.5 bg-white shadow-[0_0_6px_rgba(0,0,0,0.5)] pointer-events-none"
          style={{ left: `${split}%` }}
        >
          <div className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-white text-slate-800 shadow-md border border-slate-300 flex items-center justify-center text-[10px] font-bold">
            ↔
          </div>
        </div>
        {/* Corner labels */}
        <span className="absolute top-2 left-2 px-1.5 py-0.5 rounded bg-black/55 text-white text-[10px] font-medium pointer-events-none">
          {beforeLabel}
        </span>
        <span className="absolute top-2 right-2 px-1.5 py-0.5 rounded bg-blue-600/85 text-white text-[10px] font-medium pointer-events-none">
          {afterLabel}
        </span>
      </div>
      <div className="w-full max-w-[340px] flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
        <span>{beforeLabel}</span>
        <input
          type="range"
          min={2}
          max={98}
          value={Math.round(split)}
          onChange={(e) => setSplit(Number(e.target.value))}
          aria-label="Compare before and after slider"
          title="Slide to compare before and after"
          className="flex-1 accent-blue-600 h-1.5 cursor-pointer"
        />
        <span>{afterLabel}</span>
      </div>
    </div>
  );
};

export const PassportPhotoMakerTool: React.FC<PassportPhotoMakerToolProps> = ({
  onTaskComplete,
}) => {
  // Saved user preferences (ONLY size & background — never photos)
  const initialPrefs = useMemo(() => loadPassportPrefs(), []);
  const [sizePreset, setSizePreset] = useState<PassportSizePresetId>(initialPrefs.sizePreset);
  const [customWidthMm, setCustomWidthMm] = useState<number>(initialPrefs.customWidthMm);
  const [customHeightMm, setCustomHeightMm] = useState<number>(initialPrefs.customHeightMm);
  const [bgPreset, setBgPreset] = useState<PassportBgPresetId>(initialPrefs.bgPreset);
  const [customBgColor, setCustomBgColor] = useState<string>(initialPrefs.customBgColor);

  // Persist prefs when changed
  useEffect(() => {
    savePassportPrefs({
      sizePreset,
      customWidthMm,
      customHeightMm,
      bgPreset,
      customBgColor,
    });
  }, [sizePreset, customWidthMm, customHeightMm, bgPreset, customBgColor]);

  const dims = useMemo(
    () => resolveDimensionsMm(sizePreset, customWidthMm, customHeightMm),
    [sizePreset, customWidthMm, customHeightMm]
  );
  const targetAspect = dims.widthMm / Math.max(1, dims.heightMm);
  const exportPxW = mmToPx300(dims.widthMm);
  const exportPxH = mmToPx300(dims.heightMm);
  const bgHex = useMemo(
    () => resolveBackgroundHex(bgPreset, customBgColor),
    [bgPreset, customBgColor]
  );

  // Wizard state
  const [step, setStep] = useState<WizardStep>(1);
  const [maxUnlockedStep, setMaxUnlockedStep] = useState<WizardStep>(1);
  const [showTips, setShowTips] = useState(false);

  // Offline status indicator (graceful notice only when offline)
  const [isOffline, setIsOffline] = useState(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );
  useEffect(() => {
    const goOnline = () => setIsOffline(false);
    const goOffline = () => setIsOffline(true);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  // Step 1: Uploaded photo
  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [sourceUrl, setSourceUrl] = useState<string | null>(null);
  const [sourceImg, setSourceImg] = useState<HTMLImageElement | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);

  // Track object URLs so every single one is revoked cleanly
  const sourceUrlRef = useRef<string | null>(null);
  const revokeSourceUrl = useCallback(() => {
    if (sourceUrlRef.current) {
      URL.revokeObjectURL(sourceUrlRef.current);
      sourceUrlRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      revokeSourceUrl();
    };
  }, [revokeSourceUrl]);

  // Step 2: Face detection & crop
  const [crop, setCrop] = useState<CropTransform>(DEFAULT_CROP_TRANSFORM);
  const [autoCropRef, setAutoCropRef] = useState<CropTransform>(DEFAULT_CROP_TRANSFORM);
  const [faceDetection, setFaceDetection] = useState<FaceDetectionResult | null>(null);
  const [isDetectingFace, setIsDetectingFace] = useState(false);
  const [showGuide, setShowGuide] = useState(true);
  const cropBoxRef = useRef<HTMLDivElement | null>(null);
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchStartRef = useRef<{ dist: number; zoom: number } | null>(null);
  const dragLastRef = useRef<{ x: number; y: number } | null>(null);

  // Step 3: Enhance & upscale
  const [enhanceCfg, setEnhanceCfg] = useState<EnhancementConfig>(DEFAULT_ENHANCEMENT_CONFIG);
  const [isUpscaling, setIsUpscaling] = useState(false);
  const [upscaleProgress, setUpscaleProgress] = useState<{ pct: number; msg: string } | null>(
    null
  );
  const [upscaleError, setUpscaleError] = useState<string | null>(null);
  const [baseCropCanvas, setBaseCropCanvas] = useState<HTMLCanvasElement | null>(null);
  const [upscaledCanvas, setUpscaledCanvas] = useState<HTMLCanvasElement | null>(null);
  const [enhancedCanvas, setEnhancedCanvas] = useState<HTMLCanvasElement | null>(null);
  const [beforeEnhanceUrl, setBeforeEnhanceUrl] = useState<string>('');
  const [afterEnhanceUrl, setAfterEnhanceUrl] = useState<string>('');

  // Step 4: Free on-device outfit studio
  const [outfitFit, setOutfitFit] = useState<OutfitFitConfig>(DEFAULT_OUTFIT_FIT);
  const [styledCanvas, setStyledCanvas] = useState<HTMLCanvasElement | null>(null);
  const [styledPreviewUrl, setStyledPreviewUrl] = useState<string>('');

  // Step 5: Background removal, refine mask, print sheet & export
  const [maskCanvas, setMaskCanvas] = useState<HTMLCanvasElement | null>(null);
  const [maskHistory, setMaskHistory] = useState<ImageData[]>([]);
  const [originalMaskData, setOriginalMaskData] = useState<ImageData | null>(null);
  const [maskVersion, setMaskVersion] = useState(0);
  const [isRemovingBg, setIsRemovingBg] = useState(false);
  const [bgProgress, setBgProgress] = useState<{ pct: number; msg: string } | null>(null);
  const [bgNotice, setBgNotice] = useState<string | null>(null);
  const [bgError, setBgError] = useState<string | null>(null);
  const [edgeSmooth, setEdgeSmooth] = useState<number>(28);
  const [thinWhiteBorder, setThinWhiteBorder] = useState<boolean>(false);

  // Refine edges brush state
  const [isRefining, setIsRefining] = useState(false);
  const [brushMode, setBrushMode] = useState<'erase' | 'restore'>('erase');
  const [brushSize, setBrushSize] = useState<number>(22);
  const refineCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const isPaintingRef = useRef(false);
  const lastBrushPtRef = useRef<{ x: number; y: number } | null>(null);

  // Sheet & export options
  const [paper, setPaper] = useState<PrintPaperId>('4x6');
  const [copies, setCopies] = useState<PrintCopyCount>(6);
  const [previewTab, setPreviewTab] = useState<'single' | 'sheet'>('single');
  const [singleFormat, setSingleFormat] = useState<'jpg' | 'png'>('jpg');
  const [jpgQuality, setJpgQuality] = useState<number>(92);
  const [targetMaxKb, setTargetMaxKb] = useState<number | null>(null);
  const [estimatedSizeText, setEstimatedSizeText] = useState<string>('');
  const [estimatedTargetMet, setEstimatedTargetMet] = useState<boolean>(true);
  const [isExporting, setIsExporting] = useState<string | null>(null);

  const [finalPhotoUrl, setFinalPhotoUrl] = useState<string>('');
  const [sheetPreviewUrl, setSheetPreviewUrl] = useState<string>('');
  const [sheetScaleNote, setSheetScaleNote] = useState<string | null>(null);

  // Force PNG when transparent background is selected
  useEffect(() => {
    if (bgPreset === 'transparent' && singleFormat !== 'png') {
      setSingleFormat('png');
    }
  }, [bgPreset, singleFormat]);

  // Sound helper (subtle, safe)
  const playTick = useCallback(() => {
    try {
      typewriterAudio.playSendTick();
    } catch {
      // ignore
    }
  }, []);

  const playDoneSound = useCallback(() => {
    try {
      typewriterAudio.playSoftBell();
    } catch {
      // ignore
    }
  }, []);

  // Handle file upload & validation
  const handleFileSelected = useCallback(
    async (file: File | null) => {
      if (!file) return;
      setUploadError(null);

      if (file.size > MAX_FILE_BYTES) {
        setUploadError(
          `This file is ${formatFileSize(file.size)}, which exceeds the 20 MB limit. Please choose a smaller photo.`
        );
        return;
      }

      const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
      const validExts = ['jpg', 'jpeg', 'png', 'webp', 'heic', 'heif'];
      const validMime =
        file.type.startsWith('image/') || validExts.includes(ext);
      if (!validMime) {
        setUploadError(
          'Unsupported file type. Please upload a JPG, PNG, WEBP, or HEIC photo.'
        );
        return;
      }

      const nextUrl = URL.createObjectURL(file);
      const img = new Image();
      img.decoding = 'async';

      try {
        await new Promise<void>((resolve, reject) => {
          img.onload = () => resolve();
          img.onerror = () => reject(new Error('decode-failed'));
          img.src = nextUrl;
        });
      } catch {
        URL.revokeObjectURL(nextUrl);
        if (ext === 'heic' || ext === 'heif' || file.type.includes('heic')) {
          setUploadError(
            'Your browser cannot decode HEIC images directly. On iPhone/Mac, export or share the photo as JPG or PNG and try again.'
          );
        } else {
          setUploadError(
            'Could not read this image file. It may be corrupted or in an unsupported format.'
          );
        }
        return;
      }

      revokeSourceUrl();
      sourceUrlRef.current = nextUrl;
      setSourceFile(file);
      setSourceUrl(nextUrl);
      setSourceImg(img);

      // Reset downstream editing states
      setFaceDetection(null);
      setCrop(DEFAULT_CROP_TRANSFORM);
      setAutoCropRef(DEFAULT_CROP_TRANSFORM);
      setEnhanceCfg(DEFAULT_ENHANCEMENT_CONFIG);
      setUpscaledCanvas(null);
      setUpscaleError(null);
      setOutfitFit(DEFAULT_OUTFIT_FIT);
      setMaskCanvas(null);
      setMaskHistory([]);
      setOriginalMaskData(null);
      setBgNotice(null);
      setBgError(null);
      setIsRefining(false);
      setMaxUnlockedStep(2);
      playTick();
    },
    [playTick, revokeSourceUrl]
  );

  const handleRemovePhoto = () => {
    revokeSourceUrl();
    setSourceFile(null);
    setSourceUrl(null);
    setSourceImg(null);
    setFaceDetection(null);
    setBaseCropCanvas(null);
    setUpscaledCanvas(null);
    setEnhancedCanvas(null);
    setStyledCanvas(null);
    setMaskCanvas(null);
    setMaskHistory([]);
    setOriginalMaskData(null);
    setBeforeEnhanceUrl('');
    setAfterEnhanceUrl('');
    setStyledPreviewUrl('');
    setFinalPhotoUrl('');
    setSheetPreviewUrl('');
    setStep(1);
    setMaxUnlockedStep(1);
    setUploadError(null);
    playTick();
  };

  // Run automatic on-device face detection once per uploaded image
  const runAutoDetect = useCallback(
    async (img: HTMLImageElement, aspect: number) => {
      setIsDetectingFace(true);
      try {
        const res = await detectFaceOnDevice(img);
        setFaceDetection(res);
        const computed = computeAutoCrop(
          img.naturalWidth || img.width,
          img.naturalHeight || img.height,
          aspect,
          res
        );
        setAutoCropRef(computed);
        setCrop(computed);
      } catch {
        setFaceDetection({
          status: 'none',
          engine: 'on-device-portrait-heuristic',
          count: 0,
          message:
            'Automatic face detection could not run. Position your face inside the oval guide manually.',
        });
      } finally {
        setIsDetectingFace(false);
      }
    },
    []
  );

  useEffect(() => {
    if (sourceImg && step >= 2 && !faceDetection && !isDetectingFace) {
      void runAutoDetect(sourceImg, targetAspect);
    }
  }, [sourceImg, step, faceDetection, isDetectingFace, runAutoDetect, targetAspect]);

  // Step 2: Render high-res base cropped canvas whenever user leaves Step 2 or crop/aspect updates
  const workingCropW = useMemo(() => {
    if (!sourceImg) return exportPxW;
    const native = estimateCroppedSourcePixels(
      sourceImg.naturalWidth,
      sourceImg.naturalHeight,
      targetAspect,
      crop.zoom
    );
    return clampNumber(Math.max(native.width, Math.min(exportPxW, 600)), 240, 1400);
  }, [sourceImg, targetAspect, crop.zoom, exportPxW]);

  const workingCropH = Math.max(240, Math.round(workingCropW / targetAspect));

  useEffect(() => {
    if (!sourceImg || step < 3) return;
    const c = renderCroppedPhoto(sourceImg, crop, workingCropW, workingCropH);
    setBaseCropCanvas(c);
    setUpscaledCanvas(null);
    setEnhanceCfg((prev) => (prev.upscale !== 1 ? { ...prev, upscale: 1 } : prev));
    // Clear previous BG mask because crop coordinates changed
    setMaskCanvas(null);
    setMaskHistory([]);
    setOriginalMaskData(null);
    setBeforeEnhanceUrl(c.toDataURL('image/jpeg', 0.9));
  }, [sourceImg, crop, workingCropW, workingCropH, step >= 3]);

  // Step 3: One-click Upscale (2x / 4x)
  const handleUpscale = async (scale: 1 | 2 | 4) => {
    if (!baseCropCanvas) return;
    playTick();
    setUpscaleError(null);
    if (scale === 1) {
      setUpscaledCanvas(null);
      setEnhanceCfg((prev) => ({ ...prev, upscale: 1 }));
      return;
    }
    setIsUpscaling(true);
    setUpscaleProgress({ pct: 10, msg: `Starting ${scale}× photo upscale...` });
    try {
      const up = await upscalePassportCanvas(baseCropCanvas, scale, (pct, msg) => {
        setUpscaleProgress({ pct, msg });
      });
      setUpscaledCanvas(up);
      setEnhanceCfg((prev) => ({ ...prev, upscale: scale }));
      playDoneSound();
    } catch (err) {
      setUpscaleError(
        err instanceof Error
          ? err.message
          : 'Upscaling failed on this device. Try 2× instead.'
      );
    } finally {
      setIsUpscaling(false);
      setUpscaleProgress(null);
    }
  };

  // Step 3: Live enhancement calculation (debounced slightly for smooth sliders)
  useEffect(() => {
    const src = upscaledCanvas ?? baseCropCanvas;
    if (!src || step < 3) return;
    const timer = window.setTimeout(() => {
      const out = applyPassportEnhancements(src, enhanceCfg);
      setEnhancedCanvas(out);
      setAfterEnhanceUrl(out.toDataURL('image/jpeg', 0.92));
    }, 45);
    return () => window.clearTimeout(timer);
  }, [
    baseCropCanvas,
    upscaledCanvas,
    enhanceCfg.brightness,
    enhanceCfg.contrast,
    enhanceCfg.sharpness,
    enhanceCfg.skinSmooth,
    step >= 3,
  ]);

  // Compute effective pixel resolution & DPI at chosen print size
  const effectivePixels = useMemo(() => {
    if (!sourceImg) return { w: exportPxW, h: exportPxH, dpi: 300 };
    const native = estimateCroppedSourcePixels(
      sourceImg.naturalWidth,
      sourceImg.naturalHeight,
      targetAspect,
      crop.zoom
    );
    const mult = enhanceCfg.upscale;
    const w = Math.min(4096, Math.round(native.width * mult));
    const h = Math.min(4096, Math.round(native.height * mult));
    const dpiW = w / (dims.widthMm / 25.4);
    const dpiH = h / (dims.heightMm / 25.4);
    return { w, h, dpi: Math.round(Math.min(dpiW, dpiH)) };
  }, [sourceImg, targetAspect, crop.zoom, enhanceCfg.upscale, dims.widthMm, dims.heightMm, exportPxW, exportPxH]);

  // Step 4: Live outfit overlay calculation
  useEffect(() => {
    if (!enhancedCanvas || step < 4) return;
    const timer = window.setTimeout(() => {
      const out = renderProfessionalOutfitOverlay(enhancedCanvas, outfitFit);
      setStyledCanvas(out);
      setStyledPreviewUrl(out.toDataURL('image/jpeg', 0.92));
    }, 30);
    return () => window.clearTimeout(timer);
  }, [enhancedCanvas, outfitFit, step >= 4]);

  // Step 5: Automatic on-device background removal
  const handleRemoveBg = useCallback(async () => {
    const src = styledCanvas ?? enhancedCanvas;
    if (!src || isRemovingBg) return;
    playTick();
    setBgError(null);
    setBgNotice(null);
    setIsRemovingBg(true);
    setBgProgress({ pct: 8, msg: 'Loading on-device cutout engine...' });
    try {
      const res = await removePassportBackground(src, (pct, msg) => {
        setBgProgress({ pct, msg });
      });
      const mCtx = res.maskCanvas.getContext('2d', { willReadFrequently: true });
      const origData = mCtx
        ? mCtx.getImageData(0, 0, res.maskCanvas.width, res.maskCanvas.height)
        : null;
      setMaskCanvas(res.maskCanvas);
      setOriginalMaskData(origData);
      setMaskHistory([]);
      setMaskVersion((v) => v + 1);
      if (res.engineNotice) setBgNotice(res.engineNotice);
      playDoneSound();
    } catch (err) {
      setBgError(
        err instanceof Error
          ? err.message
          : 'Background removal could not finish. Try again or use a photo with clearer contrast.'
      );
    } finally {
      setIsRemovingBg(false);
      setBgProgress(null);
    }
  }, [styledCanvas, enhancedCanvas, isRemovingBg, playTick, playDoneSound]);

  // Step 5: Composite final single photo & print sheet previews
  const compositeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const sheetResultRef = useRef<ReturnType<typeof renderPrintSheetCanvas> | null>(null);

  useEffect(() => {
    const fg = styledCanvas ?? enhancedCanvas;
    if (!fg || step !== 5) return;

    const timer = window.setTimeout(() => {
      const out = compositePassportPhoto(fg, maskCanvas, {
        bgColor: bgHex,
        edgeSmooth,
        thinWhiteBorder,
        outW: exportPxW,
        outH: exportPxH,
      });
      compositeCanvasRef.current = out;
      setFinalPhotoUrl(
        bgHex === 'transparent'
          ? out.toDataURL('image/png')
          : out.toDataURL('image/jpeg', 0.92)
      );

      // Build print sheet preview (use white beneath transparent photo for print paper)
      const sheetSource =
        bgHex === 'transparent'
          ? compositePassportPhoto(fg, maskCanvas, {
              bgColor: '#FFFFFF',
              edgeSmooth,
              thinWhiteBorder,
              outW: exportPxW,
              outH: exportPxH,
            })
          : out;

      const sheetRes = renderPrintSheetCanvas(
        sheetSource,
        dims.widthMm,
        dims.heightMm,
        paper,
        copies
      );
      sheetResultRef.current = sheetRes;
      setSheetPreviewUrl(sheetRes.canvas.toDataURL('image/jpeg', 0.85));
      setSheetScaleNote(
        sheetRes.scaleFactor < 0.995
          ? `Note: ${copies} copies of ${dims.label} were scaled to ${Math.round(
              sheetRes.scaleFactor * 100
            )}% to fit on ${paper === '4x6' ? '4×6 in' : 'A4'} paper. Pick fewer copies or A4 for exact 100% size.`
          : null
      );
    }, 45);

    return () => window.clearTimeout(timer);
  }, [
    styledCanvas,
    enhancedCanvas,
    maskCanvas,
    maskVersion,
    bgHex,
    edgeSmooth,
    thinWhiteBorder,
    exportPxW,
    exportPxH,
    dims.widthMm,
    dims.heightMm,
    dims.label,
    paper,
    copies,
    step,
  ]);

  // Live file size estimate for single photo export
  useEffect(() => {
    if (step !== 5 || !compositeCanvasRef.current) return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      const c = compositeCanvasRef.current;
      if (!c) return;
      try {
        const res = await encodeCanvasToTargetSize(
          c,
          singleFormat,
          jpgQuality / 100,
          singleFormat === 'jpg' ? targetMaxKb : null
        );
        if (!cancelled) {
          setEstimatedSizeText(
            `${formatFileSize(res.blob.size)}${
              singleFormat === 'jpg' && targetMaxKb
                ? ` (Q ${Math.round(res.qualityUsed * 100)}%)`
                : ''
            }`
          );
          setEstimatedTargetMet(res.metTarget);
        }
      } catch {
        // ignore estimate errors
      }
    }, 140);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [step, finalPhotoUrl, singleFormat, jpgQuality, targetMaxKb]);

  // Step 5: Refine Edges brush live rendering
  const redrawRefineCanvas = useCallback(() => {
    const view = refineCanvasRef.current;
    const fg = styledCanvas ?? enhancedCanvas;
    if (!view || !fg || !maskCanvas) return;
    view.width = fg.width;
    view.height = fg.height;
    const ctx = view.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, view.width, view.height);

    // Draw dimmed ghost of original so user can see hair/edges to restore
    ctx.save();
    ctx.globalAlpha = 0.28;
    ctx.drawImage(fg, 0, 0);
    ctx.restore();

    // Draw masked active subject over chosen color backdrop tint
    const comp = compositePassportPhoto(fg, maskCanvas, {
      bgColor: 'transparent',
      edgeSmooth: 0,
      thinWhiteBorder: false,
      outW: fg.width,
      outH: fg.height,
    });
    ctx.drawImage(comp, 0, 0);
  }, [styledCanvas, enhancedCanvas, maskCanvas]);

  useEffect(() => {
    if (isRefining) redrawRefineCanvas();
  }, [isRefining, maskVersion, redrawRefineCanvas]);

  const paintMaskPoint = (clientX: number, clientY: number, isStart: boolean) => {
    const view = refineCanvasRef.current;
    if (!view || !maskCanvas) return;
    const rect = view.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const x = ((clientX - rect.left) / rect.width) * maskCanvas.width;
    const y = ((clientY - rect.top) / rect.height) * maskCanvas.height;
    const mCtx = maskCanvas.getContext('2d', { willReadFrequently: true });
    if (!mCtx) return;

    if (isStart) {
      const snap = mCtx.getImageData(0, 0, maskCanvas.width, maskCanvas.height);
      setMaskHistory((prev) => [...prev.slice(-14), snap]);
    }

    const r = (brushSize / 280) * Math.min(maskCanvas.width, maskCanvas.height);
    mCtx.save();
    mCtx.globalCompositeOperation =
      brushMode === 'erase' ? 'destination-out' : 'source-over';
    mCtx.lineCap = 'round';
    mCtx.lineJoin = 'round';
    mCtx.lineWidth = Math.max(2, r * 2);
    mCtx.strokeStyle = 'rgba(255,255,255,1)';
    mCtx.fillStyle = 'rgba(255,255,255,1)';

    const prev = lastBrushPtRef.current;
    if (!isStart && prev) {
      mCtx.beginPath();
      mCtx.moveTo(prev.x, prev.y);
      mCtx.lineTo(x, y);
      mCtx.stroke();
    } else {
      mCtx.beginPath();
      mCtx.arc(x, y, Math.max(1, r), 0, Math.PI * 2);
      mCtx.fill();
    }
    mCtx.restore();
    lastBrushPtRef.current = { x, y };
    redrawRefineCanvas();
  };

  const handleUndoMask = () => {
    if (!maskCanvas || maskHistory.length === 0) return;
    const mCtx = maskCanvas.getContext('2d');
    if (!mCtx) return;
    const last = maskHistory[maskHistory.length - 1];
    mCtx.putImageData(last, 0, 0);
    setMaskHistory((prev) => prev.slice(0, -1));
    setMaskVersion((v) => v + 1);
    playTick();
  };

  const handleResetMask = () => {
    if (!maskCanvas || !originalMaskData) return;
    const mCtx = maskCanvas.getContext('2d');
    if (!mCtx) return;
    mCtx.putImageData(originalMaskData, 0, 0);
    setMaskHistory([]);
    setMaskVersion((v) => v + 1);
    playTick();
  };

  // Step navigation
  const goToStep = (next: WizardStep) => {
    if (next > 1 && !sourceImg) return;
    playTick();
    setStep(next);
    if (next > maxUnlockedStep) setMaxUnlockedStep(next);
  };

  // Keyboard crop controls
  const handleCropKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const moveStep = e.shiftKey ? 0.04 : 0.012;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setCrop((c) => ({ ...c, panX: clampNumber(c.panX - moveStep, -1.5, 1.5) }));
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      setCrop((c) => ({ ...c, panX: clampNumber(c.panX + moveStep, -1.5, 1.5) }));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setCrop((c) => ({ ...c, panY: clampNumber(c.panY - moveStep, -1.5, 1.5) }));
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setCrop((c) => ({ ...c, panY: clampNumber(c.panY + moveStep, -1.5, 1.5) }));
    } else if (e.key === '+' || e.key === '=') {
      e.preventDefault();
      setCrop((c) => ({ ...c, zoom: clampNumber(+(c.zoom + 0.08).toFixed(2), 1, 4.2) }));
    } else if (e.key === '-' || e.key === '_') {
      e.preventDefault();
      setCrop((c) => ({ ...c, zoom: clampNumber(+(c.zoom - 0.08).toFixed(2), 1, 4.2) }));
    } else if (e.key === '[') {
      e.preventDefault();
      setCrop((c) => ({ ...c, rotate: clampNumber(+(c.rotate - 0.5).toFixed(1), -15, 15) }));
    } else if (e.key === ']') {
      e.preventDefault();
      setCrop((c) => ({ ...c, rotate: clampNumber(+(c.rotate + 0.5).toFixed(1), -15, 15) }));
    } else if (e.key.toLowerCase() === 'f') {
      e.preventDefault();
      setCrop((c) => ({ ...c, flipX: !c.flipX }));
    } else if (e.key.toLowerCase() === 'r') {
      e.preventDefault();
      setCrop(autoCropRef);
    }
  };

  // Export downloads
  const singleFilename = `passport-photo-${dims.slug}.${singleFormat}`;
  const sheetPdfFilename = `passport-sheet-${paper}.pdf`;
  const sheetJpgFilename = `passport-sheet-${paper}.jpg`;
  const zipFilename = `passport-photo-${dims.slug}-pack.zip`;

  const handleDownloadSingle = async () => {
    const c = compositeCanvasRef.current;
    if (!c) return;
    setIsExporting('single');
    try {
      const { blob } = await encodeCanvasToTargetSize(
        c,
        singleFormat,
        jpgQuality / 100,
        singleFormat === 'jpg' ? targetMaxKb : null
      );
      triggerBlobDownload(blob, singleFilename);
      playDoneSound();
      onTaskComplete?.({
        headline: 'Passport photo downloaded!',
        subtext: `${singleFilename} (${exportPxW}×${exportPxH} px @ 300 DPI · ${formatFileSize(blob.size)})`,
        statusLabel: '300 DPI Ready',
      });
    } finally {
      setIsExporting(null);
    }
  };

  const handleDownloadSheetPdf = async () => {
    const s = sheetResultRef.current;
    if (!s) return;
    setIsExporting('pdf');
    try {
      const blob = await buildPrintSheetPdf(
        s.canvas,
        s.paperWidthMm,
        s.paperHeightMm,
        jpgQuality / 100
      );
      triggerBlobDownload(blob, sheetPdfFilename);
      playDoneSound();
      onTaskComplete?.({
        headline: 'Print sheet PDF ready!',
        subtext: `${sheetPdfFilename} · ${copies} copies with cut marks (${formatFileSize(blob.size)})`,
        statusLabel: 'Print Ready',
      });
    } finally {
      setIsExporting(null);
    }
  };

  const handleDownloadSheetJpg = async () => {
    const s = sheetResultRef.current;
    if (!s) return;
    setIsExporting('jpg');
    try {
      const { blob } = await encodeCanvasToTargetSize(
        s.canvas,
        'jpg',
        jpgQuality / 100,
        null
      );
      triggerBlobDownload(blob, sheetJpgFilename);
      playDoneSound();
      onTaskComplete?.({
        headline: 'Print sheet JPG downloaded!',
        subtext: `${sheetJpgFilename} · ${copies} copies @ 300 DPI (${formatFileSize(blob.size)})`,
        statusLabel: 'Print Ready',
      });
    } finally {
      setIsExporting(null);
    }
  };

  const handleDownloadZip = async () => {
    const c = compositeCanvasRef.current;
    const s = sheetResultRef.current;
    if (!c || !s) return;
    setIsExporting('zip');
    try {
      const [singleEnc, sheetJpgEnc, sheetPdfBlob] = await Promise.all([
        encodeCanvasToTargetSize(
          c,
          singleFormat,
          jpgQuality / 100,
          singleFormat === 'jpg' ? targetMaxKb : null
        ),
        encodeCanvasToTargetSize(s.canvas, 'jpg', jpgQuality / 100, null),
        buildPrintSheetPdf(s.canvas, s.paperWidthMm, s.paperHeightMm, jpgQuality / 100),
      ]);
      const zipBlob = await buildPassportZip([
        { name: singleFilename, blob: singleEnc.blob },
        { name: sheetPdfFilename, blob: sheetPdfBlob },
        { name: sheetJpgFilename, blob: sheetJpgEnc.blob },
      ]);
      triggerBlobDownload(zipBlob, zipFilename);
      playDoneSound();
      onTaskComplete?.({
        headline: 'All passport files downloaded!',
        subtext: `${zipFilename} contains single photo, print PDF & print JPG (${formatFileSize(zipBlob.size)})`,
        statusLabel: 'Complete Pack',
      });
    } finally {
      setIsExporting(null);
    }
  };

  // Crop CSS preview transform matching renderCroppedPhoto math
  const cropImgStyle = useMemo<React.CSSProperties>(() => {
    if (!sourceImg) return {};
    const imgAspect =
      (sourceImg.naturalWidth || sourceImg.width) /
      Math.max(1, sourceImg.naturalHeight || sourceImg.height);
    const widthPct = imgAspect >= targetAspect ? (imgAspect / targetAspect) * 100 : 100;
    const heightPct = imgAspect >= targetAspect ? 100 : (targetAspect / imgAspect) * 100;
    return {
      width: `${widthPct}%`,
      height: `${heightPct}%`,
      left: '50%',
      top: '50%',
      maxWidth: 'none',
      transform: `translate(-50%, -50%) translate(${(crop.panX * 100) / (widthPct / 100)}%, ${
        (crop.panY * 100) / (heightPct / 100)
      }%) rotate(${crop.rotate}deg) scale(${crop.flipX ? -crop.zoom : crop.zoom}, ${crop.zoom})`,
      transformOrigin: 'center center',
    };
  }, [sourceImg, targetAspect, crop]);

  return (
    <div className="w-full max-w-5xl mx-auto space-y-4">
      {/* Top Header Card */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-4 sm:p-5 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                Passport Photo Maker
              </h2>
              <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/60">
                <ShieldCheck className="w-3 h-3" />
                Free · 100% On-Device
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1">
              Turn any portrait into a print-ready 300 DPI passport or visa photo right in your browser.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              playTick();
              setShowTips((v) => !v);
            }}
            data-compact-control="true"
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors self-start sm:self-auto"
          >
            <Info className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
            Tips for a good photo
            {showTips ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>

        {/* Collapsible Tips Panel */}
        {showTips && (
          <div className="mt-3 pt-3 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {PHOTO_TIPS.map((tip, idx) => (
              <div
                key={idx}
                className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/50 rounded-lg p-2.5 border border-slate-200/70 dark:border-slate-700/60"
              >
                <span className="shrink-0 w-4 h-4 rounded-full bg-blue-600 text-white text-[10px] font-bold flex items-center justify-center mt-0.5">
                  {idx + 1}
                </span>
                <span>{tip}</span>
              </div>
            ))}
          </div>
        )}

        {/* Offline notice */}
        {isOffline && (
          <div className="mt-3 flex items-center gap-2 text-xs px-3 py-2 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 border border-amber-200 dark:border-amber-800/60">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>
              You are offline. Upload, auto-crop, enhancement, outfits, and export work locally; first-time neural background removal uses a fast offline fallback.
            </span>
          </div>
        )}

        {/* 5-Step Progress Bar */}
        <nav aria-label="Passport photo wizard steps" className="mt-4">
          <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
            {STEPS.map((s) => {
              const Icon = s.icon;
              const isActive = step === s.id;
              const isCompleted = step > s.id;
              const isUnlocked = s.id === 1 || (sourceImg !== null && s.id <= maxUnlockedStep);

              return (
                <button
                  key={s.id}
                  type="button"
                  disabled={!isUnlocked}
                  onClick={() => goToStep(s.id)}
                  data-compact-control="true"
                  title={s.label}
                  className={`group flex flex-col items-center gap-1 p-2 rounded-xl border text-center transition-all ${
                    isActive
                      ? 'border-blue-600 bg-blue-50/90 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 shadow-xs'
                      : isCompleted
                      ? 'border-emerald-200 dark:border-emerald-800/60 bg-emerald-50/50 dark:bg-emerald-950/20 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/35'
                      : isUnlocked
                      ? 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/50 text-slate-600 dark:text-slate-300 hover:border-slate-300'
                      : 'border-slate-200/70 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 text-slate-400 dark:text-slate-600 cursor-not-allowed'
                  }`}
                >
                  <div
                    className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold ${
                      isActive
                        ? 'bg-blue-600 text-white'
                        : isCompleted
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {isCompleted ? <Check className="w-3.5 h-3.5" /> : <Icon className="w-3.5 h-3.5" />}
                  </div>
                  <span className="text-[10px] sm:text-xs font-medium leading-tight truncate max-w-full">
                    <span className="hidden sm:inline">{s.label}</span>
                    <span className="sm:hidden">{s.shortLabel}</span>
                  </span>
                </button>
              );
            })}
          </div>
          {/* Thin linear progress bar */}
          <div className="mt-2 h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-blue-600 transition-all duration-300 rounded-full"
              style={{ width: `${(step / 5) * 100}%` }}
            />
          </div>
        </nav>
      </div>

      {/* Active Step Content Card */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-4 sm:p-6 shadow-sm">
        {/* ==================== STEP 1: UPLOAD ==================== */}
        {step === 1 && (
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <h3 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-white">
                  1. Upload or take a photo
                </h3>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                  JPG, PNG, WEBP, or HEIC up to 20 MB.
                </p>
              </div>
              <div className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-2.5 py-1.5 rounded-lg">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>Nothing is uploaded to any server</span>
              </div>
            </div>

            {uploadError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 p-3.5 rounded-xl border border-red-200 dark:border-red-800/70 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 text-xs sm:text-sm"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{uploadError}</span>
              </div>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.jpg,.jpeg,.png,.webp,.heic,.heif"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0] ?? null;
                e.target.value = '';
                void handleFileSelected(f);
              }}
            />
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="user"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0] ?? null;
                e.target.value = '';
                void handleFileSelected(f);
              }}
            />

            {!sourceUrl ? (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragOver(true);
                }}
                onDragLeave={() => setIsDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragOver(false);
                  const f = e.dataTransfer.files?.[0] ?? null;
                  void handleFileSelected(f);
                }}
                className={`border-2 border-dashed rounded-2xl p-7 sm:p-10 text-center transition-colors ${
                  isDragOver
                    ? 'border-blue-500 bg-blue-50/70 dark:bg-blue-950/30'
                    : 'border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/30 hover:border-blue-400'
                }`}
              >
                <div className="mx-auto w-14 h-14 rounded-2xl bg-blue-600/10 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400 flex items-center justify-center mb-3">
                  <Upload className="w-7 h-7" />
                </div>
                <p className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white">
                  Drag &amp; drop your portrait photo here
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 mb-5">
                  Processed privately inside your browser — never stored or logged.
                </p>
                <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold shadow-sm transition-colors"
                  >
                    <Upload className="w-4 h-4" />
                    Choose Photo
                  </button>
                  <button
                    type="button"
                    onClick={() => cameraInputRef.current?.click()}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-sm font-semibold transition-colors"
                  >
                    <Camera className="w-4 h-4" />
                    Take Photo
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-center bg-slate-50 dark:bg-slate-800/40 rounded-2xl p-4 sm:p-5 border border-slate-200 dark:border-slate-700/80">
                <div className="flex justify-center">
                  <img
                    src={sourceUrl}
                    alt="Uploaded portrait preview"
                    className="max-h-72 w-auto rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm object-contain bg-white dark:bg-slate-900"
                  />
                </div>
                <div className="space-y-4">
                  <div>
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-300 mb-1">
                      <Check className="w-3.5 h-3.5" /> Photo loaded locally
                    </span>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white break-all">
                      {sourceFile?.name}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {sourceImg?.naturalWidth} × {sourceImg?.naturalHeight} px ·{' '}
                      {sourceFile ? formatFileSize(sourceFile.size) : ''}
                    </p>
                  </div>

                  {/* Quick photo size picker */}
                  <div>
                    <label
                      htmlFor="step1-size-preset"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5"
                    >
                      Target photo size (remembered automatically)
                    </label>
                    <select
                      id="step1-size-preset"
                      value={sizePreset}
                      onChange={(e) => setSizePreset(e.target.value as PassportSizePresetId)}
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-sm px-3 py-2.5"
                    >
                      {PASSPORT_SIZE_PRESETS.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.label} — {p.regionHint}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      data-compact-control="true"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      Replace
                    </button>
                    <button
                      type="button"
                      onClick={() => cameraInputRef.current?.click()}
                      data-compact-control="true"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
                    >
                      <Camera className="w-3.5 h-3.5" />
                      Retake
                    </button>
                    <button
                      type="button"
                      onClick={handleRemovePhoto}
                      data-compact-control="true"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border border-red-200 dark:border-red-800/60 bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-950/50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Remove
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ==================== STEP 2: CROP TO FACE ==================== */}
        {step === 2 && sourceUrl && sourceImg && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <h3 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-white">
                  2. Crop &amp; align face
                </h3>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                  Drag to move, pinch or scroll to zoom. Fit your head inside the oval (70–80% of frame height).
                </p>
              </div>
              <span className="text-xs font-medium px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 self-start sm:self-auto">
                {dims.label} · {exportPxW}×{exportPxH} px
              </span>
            </div>

            {/* Face detection banner */}
            {isDetectingFace ? (
              <div className="flex items-center gap-2 text-xs px-3 py-2.5 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800/60">
                <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                <span>Detecting face on-device...</span>
              </div>
            ) : faceDetection ? (
              <div
                className={`flex items-start gap-2 text-xs px-3 py-2.5 rounded-xl border ${
                  faceDetection.status === 'ok'
                    ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-200 border-emerald-200 dark:border-emerald-800/60'
                    : 'bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-200 border-amber-200 dark:border-amber-800/60'
                }`}
              >
                {faceDetection.status === 'ok' ? (
                  <Check className="w-4 h-4 shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                )}
                <span>{faceDetection.message}</span>
              </div>
            ) : null}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Interactive Crop Box */}
              <div className="lg:col-span-6 flex flex-col items-center">
                <div
                  ref={cropBoxRef}
                  tabIndex={0}
                  role="application"
                  aria-label="Passport photo crop area. Use arrow keys to move, plus and minus to zoom, brackets to rotate, F to flip, R to reset."
                  onKeyDown={handleCropKeyDown}
                  onWheel={(e) => {
                    e.preventDefault();
                    const delta = -e.deltaY * 0.0016;
                    setCrop((c) => ({
                      ...c,
                      zoom: clampNumber(+(c.zoom + delta).toFixed(3), 1, 4.2),
                    }));
                  }}
                  onPointerDown={(e) => {
                    (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
                    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
                    if (activePointersRef.current.size === 1) {
                      dragLastRef.current = { x: e.clientX, y: e.clientY };
                      pinchStartRef.current = null;
                    } else if (activePointersRef.current.size === 2) {
                      const pts = Array.from(activePointersRef.current.values());
                      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
                      pinchStartRef.current = { dist: Math.max(1, dist), zoom: crop.zoom };
                      dragLastRef.current = null;
                    }
                  }}
                  onPointerMove={(e) => {
                    if (!activePointersRef.current.has(e.pointerId)) return;
                    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
                    const rect = cropBoxRef.current?.getBoundingClientRect();
                    if (!rect || rect.width <= 0 || rect.height <= 0) return;

                    if (activePointersRef.current.size === 2 && pinchStartRef.current) {
                      const pts = Array.from(activePointersRef.current.values());
                      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
                      const nextZoom = clampNumber(
                        +(pinchStartRef.current.zoom * (dist / pinchStartRef.current.dist)).toFixed(3),
                        1,
                        4.2
                      );
                      setCrop((c) => ({ ...c, zoom: nextZoom }));
                    } else if (activePointersRef.current.size === 1 && dragLastRef.current) {
                      const dx = (e.clientX - dragLastRef.current.x) / rect.width;
                      const dy = (e.clientY - dragLastRef.current.y) / rect.height;
                      dragLastRef.current = { x: e.clientX, y: e.clientY };
                      setCrop((c) => ({
                        ...c,
                        panX: clampNumber(c.panX + dx, -1.5, 1.5),
                        panY: clampNumber(c.panY + dy, -1.5, 1.5),
                      }));
                    }
                  }}
                  onPointerUp={(e) => {
                    activePointersRef.current.delete(e.pointerId);
                    if (activePointersRef.current.size < 2) pinchStartRef.current = null;
                    if (activePointersRef.current.size === 0) dragLastRef.current = null;
                  }}
                  onPointerCancel={(e) => {
                    activePointersRef.current.delete(e.pointerId);
                    pinchStartRef.current = null;
                    dragLastRef.current = null;
                  }}
                  className="relative w-full max-w-[330px] rounded-xl overflow-hidden border-2 border-blue-500/80 bg-slate-200 dark:bg-slate-800 shadow-md select-none touch-none cursor-grab active:cursor-grabbing focus:ring-2 focus:ring-blue-500/60 focus:outline-none"
                  style={{ aspectRatio: String(targetAspect) }}
                >
                  <img
                    src={sourceUrl}
                    alt="Portrait being cropped"
                    draggable={false}
                    className="absolute pointer-events-none select-none"
                    style={cropImgStyle}
                  />

                  {/* ICAO Passport Guide Overlay */}
                  {showGuide && (
                    <svg
                      viewBox="0 0 100 100"
                      preserveAspectRatio="none"
                      className="absolute inset-0 w-full h-full pointer-events-none"
                      aria-hidden="true"
                    >
                      {/* Center vertical line */}
                      <line
                        x1="50"
                        y1="0"
                        x2="50"
                        y2="100"
                        stroke="rgba(255,255,255,0.5)"
                        strokeWidth="0.4"
                        strokeDasharray="2 2"
                      />
                      {/* Eye-level band (36% to 44% from top) */}
                      <rect
                        x="0"
                        y="36"
                        width="100"
                        height="8"
                        fill="rgba(37, 99, 235, 0.14)"
                      />
                      <line
                        x1="0"
                        y1="40"
                        x2="100"
                        y2="40"
                        stroke="rgba(96, 165, 250, 0.9)"
                        strokeWidth="0.5"
                        strokeDasharray="3 2"
                      />
                      {/* Crown top limit (~9%) & chin bottom limit (~81%) => ~72% head height */}
                      <line
                        x1="20"
                        y1="9"
                        x2="80"
                        y2="9"
                        stroke="rgba(255,255,255,0.85)"
                        strokeWidth="0.55"
                      />
                      <line
                        x1="28"
                        y1="80"
                        x2="72"
                        y2="80"
                        stroke="rgba(255,255,255,0.85)"
                        strokeWidth="0.55"
                      />
                      {/* Head oval guide */}
                      <ellipse
                        cx="50"
                        cy="44.5"
                        rx="27"
                        ry="35"
                        fill="none"
                        stroke="rgba(255,255,255,0.92)"
                        strokeWidth="0.85"
                        strokeDasharray="3 2"
                      />
                    </svg>
                  )}

                  {showGuide && (
                    <>
                      <span className="absolute top-[7%] right-2 text-[9px] font-semibold px-1 py-0.5 rounded bg-black/50 text-white pointer-events-none">
                        Top of head
                      </span>
                      <span className="absolute top-[38%] left-2 text-[9px] font-semibold px-1 py-0.5 rounded bg-blue-600/80 text-white pointer-events-none">
                        Eye line
                      </span>
                      <span className="absolute top-[78%] right-2 text-[9px] font-semibold px-1 py-0.5 rounded bg-black/50 text-white pointer-events-none">
                        Chin
                      </span>
                    </>
                  )}
                </div>
                <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400 text-center">
                  Keyboard: Arrow keys move · <kbd className="px-1 rounded bg-slate-100 dark:bg-slate-800">+</kbd>/<kbd className="px-1 rounded bg-slate-100 dark:bg-slate-800">-</kbd> zoom · <kbd className="px-1 rounded bg-slate-100 dark:bg-slate-800">[</kbd>/<kbd className="px-1 rounded bg-slate-100 dark:bg-slate-800">]</kbd> rotate · <kbd className="px-1 rounded bg-slate-100 dark:bg-slate-800">R</kbd> reset
                </p>
              </div>

              {/* Manual Controls */}
              <div className="lg:col-span-6 space-y-4">
                <div className="rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/40 p-4 space-y-4">
                  {/* Size Preset */}
                  <div>
                    <label
                      htmlFor="step2-size-preset"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5"
                    >
                      Photo Size Ratio
                    </label>
                    <select
                      id="step2-size-preset"
                      value={sizePreset}
                      onChange={(e) => {
                        const next = e.target.value as PassportSizePresetId;
                        setSizePreset(next);
                        if (sourceImg && faceDetection) {
                          const d = resolveDimensionsMm(next, customWidthMm, customHeightMm);
                          const c = computeAutoCrop(
                            sourceImg.naturalWidth,
                            sourceImg.naturalHeight,
                            d.widthMm / d.heightMm,
                            faceDetection
                          );
                          setAutoCropRef(c);
                          setCrop(c);
                        }
                      }}
                      title="Choose passport or ID print dimensions"
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-sm px-3 py-2"
                    >
                      {PASSPORT_SIZE_PRESETS.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.label} — {p.regionHint}
                        </option>
                      ))}
                    </select>
                    {sizePreset === 'custom' && (
                      <div className="grid grid-cols-2 gap-2 mt-2">
                        <div>
                          <label className="text-[11px] text-slate-500 dark:text-slate-400">
                            Width (mm)
                          </label>
                          <input
                            type="number"
                            min={15}
                            max={150}
                            value={customWidthMm}
                            onChange={(e) =>
                              setCustomWidthMm(clampNumber(Number(e.target.value) || 35, 15, 150))
                            }
                            className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-sm text-slate-900 dark:text-white"
                          />
                        </div>
                        <div>
                          <label className="text-[11px] text-slate-500 dark:text-slate-400">
                            Height (mm)
                          </label>
                          <input
                            type="number"
                            min={15}
                            max={200}
                            value={customHeightMm}
                            onChange={(e) =>
                              setCustomHeightMm(clampNumber(Number(e.target.value) || 45, 15, 200))
                            }
                            className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-sm text-slate-900 dark:text-white"
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Zoom */}
                  <div>
                    <div className="flex items-center justify-between text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                      <span className="inline-flex items-center gap-1.5">
                        <ZoomIn className="w-3.5 h-3.5 text-blue-600" />
                        Zoom
                      </span>
                      <span className="tabular-nums text-slate-500 dark:text-slate-400">
                        {crop.zoom.toFixed(2)}×
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        data-compact-control="true"
                        title="Zoom out"
                        aria-label="Zoom out"
                        onClick={() =>
                          setCrop((c) => ({
                            ...c,
                            zoom: clampNumber(+(c.zoom - 0.1).toFixed(2), 1, 4.2),
                          }))
                        }
                        className="p-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100"
                      >
                        <ZoomOut className="w-3.5 h-3.5" />
                      </button>
                      <input
                        type="range"
                        min={1}
                        max={4.2}
                        step={0.02}
                        value={crop.zoom}
                        title="Zoom in or out on the face"
                        aria-label="Zoom"
                        onChange={(e) =>
                          setCrop((c) => ({ ...c, zoom: Number(e.target.value) }))
                        }
                        className="flex-1 accent-blue-600 cursor-pointer"
                      />
                      <button
                        type="button"
                        data-compact-control="true"
                        title="Zoom in"
                        aria-label="Zoom in"
                        onClick={() =>
                          setCrop((c) => ({
                            ...c,
                            zoom: clampNumber(+(c.zoom + 0.1).toFixed(2), 1, 4.2),
                          }))
                        }
                        className="p-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100"
                      >
                        <ZoomIn className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Rotate (-15 to +15) */}
                  <div>
                    <div className="flex items-center justify-between text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                      <span>Straighten / Rotate</span>
                      <span className="tabular-nums text-slate-500 dark:text-slate-400">
                        {crop.rotate > 0 ? `+${crop.rotate.toFixed(1)}°` : `${crop.rotate.toFixed(1)}°`}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={-15}
                      max={15}
                      step={0.5}
                      value={crop.rotate}
                      title="Tilt photo between -15 and +15 degrees to level the eyes"
                      aria-label="Rotate degrees"
                      onChange={(e) =>
                        setCrop((c) => ({ ...c, rotate: Number(e.target.value) }))
                      }
                      className="w-full accent-blue-600 cursor-pointer"
                    />
                    <div className="flex justify-between text-[10px] text-slate-400 mt-0.5">
                      <span>-15°</span>
                      <span>0°</span>
                      <span>+15°</span>
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1">
                    <button
                      type="button"
                      data-compact-control="true"
                      title="Mirror photo horizontally"
                      onClick={() => {
                        playTick();
                        setCrop((c) => ({ ...c, flipX: !c.flipX }));
                      }}
                      className={`inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-semibold border transition-colors ${
                        crop.flipX
                          ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                          : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <FlipHorizontal className="w-3.5 h-3.5" />
                      Flip
                    </button>
                    <button
                      type="button"
                      data-compact-control="true"
                      title="Show or hide head height & eye-level guide overlay"
                      onClick={() => {
                        playTick();
                        setShowGuide((g) => !g);
                      }}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-semibold border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      {showGuide ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      {showGuide ? 'Hide Guide' : 'Show Guide'}
                    </button>
                    <button
                      type="button"
                      data-compact-control="true"
                      title="Re-run automatic face framing and reset adjustments"
                      onClick={() => {
                        playTick();
                        void runAutoDetect(sourceImg, targetAspect);
                      }}
                      className="col-span-2 sm:col-span-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-semibold border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-950/50"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Reset to auto
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ==================== STEP 3: ENHANCE QUALITY ==================== */}
        {step === 3 && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <h3 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-white">
                  3. Enhance quality &amp; clarity
                </h3>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                  Subtle studio defaults are applied automatically. Upscale 2× or 4× for low-res photos.
                </p>
              </div>
              <span
                className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-lg self-start sm:self-auto ${
                  effectivePixels.dpi >= 300
                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60'
                    : 'bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-200 border border-amber-200 dark:border-amber-800/60'
                }`}
              >
                {effectivePixels.w}×{effectivePixels.h} px · {effectivePixels.dpi} DPI
              </span>
            </div>

            {/* Under 300 DPI warning */}
            {effectivePixels.dpi < 300 && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-amber-800 dark:text-amber-200 text-xs">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    Current crop is <strong>{effectivePixels.dpi} DPI</strong> at {dims.label} (recommended: <strong>300+ DPI</strong>, {exportPxW}×{exportPxH} px). Use one-click upscale below to sharpen for printing.
                  </span>
                </div>
                {enhanceCfg.upscale === 1 && (
                  <button
                    type="button"
                    data-compact-control="true"
                    disabled={isUpscaling}
                    onClick={() => void handleUpscale(2)}
                    className="shrink-0 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-semibold"
                  >
                    Upscale 2×
                  </button>
                )}
              </div>
            )}

            {upscaleError && (
              <div className="flex items-center gap-2 text-xs p-3 rounded-xl bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800/60">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{upscaleError}</span>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Before / After Preview */}
              <div className="lg:col-span-6 flex flex-col items-center">
                {beforeEnhanceUrl && afterEnhanceUrl ? (
                  <BeforeAfterSlider
                    beforeUrl={beforeEnhanceUrl}
                    afterUrl={afterEnhanceUrl}
                    aspectRatio={targetAspect}
                    beforeLabel="Original"
                    afterLabel={
                      enhanceCfg.upscale > 1 ? `Enhanced ${enhanceCfg.upscale}×` : 'Enhanced'
                    }
                    alt="Passport photo enhancement"
                  />
                ) : (
                  <div className="h-64 w-full max-w-[330px] rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
                    <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
                  </div>
                )}
              </div>

              {/* Upscale + Fine Sliders */}
              <div className="lg:col-span-6 space-y-4">
                <div className="rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/40 p-4 space-y-4">
                  {/* One-click Upscale */}
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5">
                        <Wand2 className="w-3.5 h-3.5 text-blue-600" />
                        One-click Upscaler (On-Device)
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {([1, 2, 4] as const).map((s) => (
                        <button
                          key={s}
                          type="button"
                          data-compact-control="true"
                          disabled={isUpscaling}
                          title={
                            s === 1
                              ? 'Use original cropped resolution'
                              : `Enhance & upscale photo resolution ${s}×`
                          }
                          onClick={() => void handleUpscale(s)}
                          className={`px-3 py-2.5 rounded-xl text-xs font-semibold border transition-colors ${
                            enhanceCfg.upscale === s
                              ? 'border-blue-600 bg-blue-600 text-white shadow-xs'
                              : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                          }`}
                        >
                          {s === 1 ? '1× Original' : `Enhance ${s}×`}
                        </button>
                      ))}
                    </div>
                    {isUpscaling && upscaleProgress && (
                      <div className="mt-2.5 space-y-1">
                        <div className="flex justify-between text-[11px] text-blue-700 dark:text-blue-300">
                          <span>{upscaleProgress.msg}</span>
                          <span>{Math.round(upscaleProgress.pct)}%</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                          <div
                            className="h-full bg-blue-600 transition-all"
                            style={{ width: `${upscaleProgress.pct}%` }}
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Sliders */}
                  <div className="space-y-3 pt-1">
                    <div>
                      <div className="flex justify-between text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                        <span>Brightness</span>
                        <span className="tabular-nums text-slate-500">
                          {enhanceCfg.brightness > 0 ? `+${enhanceCfg.brightness}` : enhanceCfg.brightness}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={-40}
                        max={40}
                        value={enhanceCfg.brightness}
                        title="Adjust overall photo exposure and brightness"
                        aria-label="Brightness"
                        onChange={(e) =>
                          setEnhanceCfg((p) => ({ ...p, brightness: Number(e.target.value) }))
                        }
                        className="w-full accent-blue-600 cursor-pointer"
                      />
                    </div>

                    <div>
                      <div className="flex justify-between text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                        <span>Contrast</span>
                        <span className="tabular-nums text-slate-500">
                          {enhanceCfg.contrast > 0 ? `+${enhanceCfg.contrast}` : enhanceCfg.contrast}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={-40}
                        max={40}
                        value={enhanceCfg.contrast}
                        title="Adjust light-to-dark contrast balance"
                        aria-label="Contrast"
                        onChange={(e) =>
                          setEnhanceCfg((p) => ({ ...p, contrast: Number(e.target.value) }))
                        }
                        className="w-full accent-blue-600 cursor-pointer"
                      />
                    </div>

                    <div>
                      <div className="flex justify-between text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                        <span>Sharpness</span>
                        <span className="tabular-nums text-slate-500">{enhanceCfg.sharpness}%</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={enhanceCfg.sharpness}
                        title="Crisp luminance sharpening for eyes and hair details"
                        aria-label="Sharpness"
                        onChange={(e) =>
                          setEnhanceCfg((p) => ({ ...p, sharpness: Number(e.target.value) }))
                        }
                        className="w-full accent-blue-600 cursor-pointer"
                      />
                    </div>

                    <div>
                      <div className="flex justify-between text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                        <span>Skin Smoothing</span>
                        <span className="tabular-nums text-slate-500">{enhanceCfg.skinSmooth}%</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={enhanceCfg.skinSmooth}
                        title="Gentle edge-preserving skin smoothing (keeps eyes and hair sharp)"
                        aria-label="Skin smoothing"
                        onChange={(e) =>
                          setEnhanceCfg((p) => ({ ...p, skinSmooth: Number(e.target.value) }))
                        }
                        className="w-full accent-blue-600 cursor-pointer"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      data-compact-control="true"
                      title="Apply mild balanced studio values"
                      onClick={() => {
                        playTick();
                        setEnhanceCfg((p) => ({
                          ...DEFAULT_ENHANCEMENT_CONFIG,
                          upscale: p.upscale,
                        }));
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300 hover:bg-blue-100"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      Studio Default
                    </button>
                    <button
                      type="button"
                      data-compact-control="true"
                      title="Reset all enhancement sliders to zero"
                      onClick={() => {
                        playTick();
                        setUpscaledCanvas(null);
                        setEnhanceCfg({
                          brightness: 0,
                          contrast: 0,
                          sharpness: 0,
                          skinSmooth: 0,
                          upscale: 1,
                        });
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Reset All
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ==================== STEP 4: STYLE OUTFIT (FREE ON-DEVICE) ==================== */}
        {step === 4 && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <h3 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-white">
                  4. Professional outfit (optional · 100% free)
                </h3>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                  Tailored on-device overlays preserve your exact face, hair, and skin tone — zero external upload.
                </p>
              </div>
              {outfitFit.outfitId !== 'original' && (
                <button
                  type="button"
                  data-compact-control="true"
                  title="Undo outfit and restore your original clothing"
                  onClick={() => {
                    playTick();
                    setOutfitFit(DEFAULT_OUTFIT_FIT);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 self-start sm:self-auto"
                >
                  <Undo2 className="w-3.5 h-3.5" />
                  Undo Outfit
                </button>
              )}
            </div>

            {/* Required compliance note */}
            <div className="flex items-start gap-2.5 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/60 text-amber-800 dark:text-amber-200 text-xs">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                <strong>Compliance note:</strong> Many passport and visa offices do not accept edited clothing. Check your country&apos;s rules before submitting.
              </span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Preview */}
              <div className="lg:col-span-5 flex flex-col items-center">
                {outfitFit.outfitId !== 'original' && afterEnhanceUrl && styledPreviewUrl ? (
                  <BeforeAfterSlider
                    beforeUrl={afterEnhanceUrl}
                    afterUrl={styledPreviewUrl}
                    aspectRatio={targetAspect}
                    beforeLabel="Original"
                    afterLabel="Styled"
                    alt="Outfit preview"
                  />
                ) : styledPreviewUrl ? (
                  <div
                    className="w-full max-w-[330px] rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 shadow-sm bg-slate-100 dark:bg-slate-900"
                    style={{ aspectRatio: String(targetAspect) }}
                  >
                    <img
                      src={styledPreviewUrl}
                      alt="Passport portrait with original clothing"
                      className="w-full h-full object-cover"
                    />
                  </div>
                ) : null}
              </div>

              {/* Outfit Selector + Fit Sliders */}
              <div className="lg:col-span-7 space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {PASSPORT_OUTFIT_OPTIONS.map((opt) => {
                    const selected = outfitFit.outfitId === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          playTick();
                          setOutfitFit((prev) => ({
                            ...prev,
                            outfitId: opt.id as PassportOutfitId,
                          }));
                        }}
                        className={`flex flex-col items-start gap-2 p-3 rounded-xl border text-left transition-all ${
                          selected
                            ? 'border-blue-600 bg-blue-50/80 dark:bg-blue-950/40 ring-1 ring-blue-600'
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 hover:border-slate-300 dark:hover:border-slate-600'
                        }`}
                      >
                        <div className="w-full flex items-center justify-between">
                          <div className="flex items-center -space-x-1.5">
                            <span
                              className="w-5 h-5 rounded-full border border-white dark:border-slate-900 shadow-xs"
                              style={{ backgroundColor: opt.swatchPrimary }}
                            />
                            <span
                              className="w-5 h-5 rounded-full border border-white dark:border-slate-900 shadow-xs"
                              style={{ backgroundColor: opt.swatchSecondary }}
                            />
                            <span
                              className="w-4 h-4 rounded-full border border-white dark:border-slate-900 shadow-xs"
                              style={{ backgroundColor: opt.swatchAccent }}
                            />
                          </div>
                          {selected && (
                            <span className="w-4 h-4 rounded-full bg-blue-600 text-white flex items-center justify-center">
                              <Check className="w-2.5 h-2.5" />
                            </span>
                          )}
                        </div>
                        <div>
                          <p className="text-xs font-semibold text-slate-900 dark:text-white leading-tight">
                            {opt.label}
                          </p>
                          <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                            {opt.subtitle}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Fine-tune garment fit */}
                {outfitFit.outfitId !== 'original' && (
                  <div className="rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/40 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5">
                        <SlidersHorizontal className="w-3.5 h-3.5 text-blue-600" />
                        Fine-tune Collar &amp; Shoulders
                      </span>
                      <button
                        type="button"
                        data-compact-control="true"
                        onClick={() => {
                          playTick();
                          setOutfitFit((p) => ({
                            ...DEFAULT_OUTFIT_FIT,
                            outfitId: p.outfitId,
                          }));
                        }}
                        className="text-[11px] font-medium text-blue-600 dark:text-blue-400 hover:underline"
                      >
                        Reset fit
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <div className="flex justify-between text-[11px] text-slate-600 dark:text-slate-300 mb-1">
                          <span>Vertical Position</span>
                          <span className="tabular-nums">{outfitFit.offsetY}%</span>
                        </div>
                        <input
                          type="range"
                          min={-25}
                          max={25}
                          step={0.5}
                          value={outfitFit.offsetY}
                          title="Move collar up or down to match your neck"
                          aria-label="Outfit vertical position"
                          onChange={(e) =>
                            setOutfitFit((p) => ({ ...p, offsetY: Number(e.target.value) }))
                          }
                          className="w-full accent-blue-600 cursor-pointer"
                        />
                      </div>

                      <div>
                        <div className="flex justify-between text-[11px] text-slate-600 dark:text-slate-300 mb-1">
                          <span>Width / Scale</span>
                          <span className="tabular-nums">{Math.round(outfitFit.scale * 100)}%</span>
                        </div>
                        <input
                          type="range"
                          min={0.72}
                          max={1.38}
                          step={0.01}
                          value={outfitFit.scale}
                          title="Scale outfit width to match your shoulders"
                          aria-label="Outfit width scale"
                          onChange={(e) =>
                            setOutfitFit((p) => ({ ...p, scale: Number(e.target.value) }))
                          }
                          className="w-full accent-blue-600 cursor-pointer"
                        />
                      </div>

                      <div>
                        <div className="flex justify-between text-[11px] text-slate-600 dark:text-slate-300 mb-1">
                          <span>Horizontal Shift</span>
                          <span className="tabular-nums">{outfitFit.offsetX}%</span>
                        </div>
                        <input
                          type="range"
                          min={-20}
                          max={20}
                          step={0.5}
                          value={outfitFit.offsetX}
                          title="Center collar left or right"
                          aria-label="Outfit horizontal shift"
                          onChange={(e) =>
                            setOutfitFit((p) => ({ ...p, offsetX: Number(e.target.value) }))
                          }
                          className="w-full accent-blue-600 cursor-pointer"
                        />
                      </div>

                      <div>
                        <div className="flex justify-between text-[11px] text-slate-600 dark:text-slate-300 mb-1">
                          <span>Lighting Match</span>
                          <span className="tabular-nums">{outfitFit.lightMatch}%</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          step={1}
                          value={outfitFit.lightMatch}
                          title="Automatically blend outfit brightness to match your photo lighting"
                          aria-label="Outfit lighting match"
                          onChange={(e) =>
                            setOutfitFit((p) => ({ ...p, lightMatch: Number(e.target.value) }))
                          }
                          className="w-full accent-blue-600 cursor-pointer"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ==================== STEP 5: BACKGROUND & EXPORT ==================== */}
        {step === 5 && (
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <h3 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-white">
                  5. Background, print sheet &amp; export
                </h3>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                  Remove the background automatically on-device, refine hair edges, and download at 300 DPI.
                </p>
              </div>
              <span className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800/60 self-start sm:self-auto">
                {dims.label} · {exportPxW}×{exportPxH} px @ 300 DPI
              </span>
            </div>

            {bgError && (
              <div className="flex items-center gap-2 text-xs p-3 rounded-xl bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800/60">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{bgError}</span>
              </div>
            )}
            {bgNotice && (
              <div className="flex items-center gap-2 text-xs p-3 rounded-xl bg-blue-50 dark:bg-blue-950/35 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800/60">
                <Info className="w-4 h-4 shrink-0" />
                <span>{bgNotice}</span>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* LEFT: Live Single / Print Sheet / Refine Brush Preview */}
              <div className="lg:col-span-6 space-y-3">
                {/* Preview Switcher */}
                {!isRefining && (
                  <div className="flex items-center justify-center gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 w-fit mx-auto">
                    <button
                      type="button"
                      data-compact-control="true"
                      onClick={() => {
                        playTick();
                        setPreviewTab('single');
                      }}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                        previewTab === 'single'
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                      }`}
                    >
                      <ImageIcon className="w-3.5 h-3.5" />
                      Single Photo
                    </button>
                    <button
                      type="button"
                      data-compact-control="true"
                      onClick={() => {
                        playTick();
                        setPreviewTab('sheet');
                      }}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                        previewTab === 'sheet'
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                      }`}
                    >
                      <Grid2x2 className="w-3.5 h-3.5" />
                      Print Sheet ({copies}×)
                    </button>
                  </div>
                )}

                {isRefining && maskCanvas ? (
                  <div className="flex flex-col items-center gap-3 p-3 rounded-2xl border-2 border-blue-500 bg-slate-50 dark:bg-slate-800/60">
                    <div className="w-full flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-blue-700 dark:text-blue-300">
                        Refine Edges Brush — Paint over hair or edges
                      </span>
                      <button
                        type="button"
                        data-compact-control="true"
                        onClick={() => {
                          setIsRefining(false);
                          setMaskVersion((v) => v + 1);
                          playTick();
                        }}
                        className="px-3 py-1 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700"
                      >
                        Done
                      </button>
                    </div>
                    <div
                      className="relative w-full max-w-[330px] rounded-xl overflow-hidden border border-slate-300 dark:border-slate-600 touch-none cursor-crosshair"
                      style={{ ...CHECKERBOARD_BG, aspectRatio: String(targetAspect) }}
                    >
                      <canvas
                        ref={refineCanvasRef}
                        className="w-full h-full block"
                        onPointerDown={(e) => {
                          isPaintingRef.current = true;
                          (e.currentTarget as HTMLCanvasElement).setPointerCapture(e.pointerId);
                          paintMaskPoint(e.clientX, e.clientY, true);
                        }}
                        onPointerMove={(e) => {
                          if (isPaintingRef.current) paintMaskPoint(e.clientX, e.clientY, false);
                        }}
                        onPointerUp={() => {
                          isPaintingRef.current = false;
                          lastBrushPtRef.current = null;
                          setMaskVersion((v) => v + 1);
                        }}
                        onPointerCancel={() => {
                          isPaintingRef.current = false;
                          lastBrushPtRef.current = null;
                        }}
                      />
                    </div>
                    <div className="w-full flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          data-compact-control="true"
                          onClick={() => setBrushMode('erase')}
                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border ${
                            brushMode === 'erase'
                              ? 'bg-red-600 text-white border-red-600'
                              : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-600'
                          }`}
                        >
                          <Eraser className="w-3.5 h-3.5" />
                          Erase BG
                        </button>
                        <button
                          type="button"
                          data-compact-control="true"
                          onClick={() => setBrushMode('restore')}
                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border ${
                            brushMode === 'restore'
                              ? 'bg-emerald-600 text-white border-emerald-600'
                              : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-600'
                          }`}
                        >
                          <Paintbrush className="w-3.5 h-3.5" />
                          Restore
                        </button>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          data-compact-control="true"
                          disabled={maskHistory.length === 0}
                          onClick={handleUndoMask}
                          title="Undo last brush stroke"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 disabled:opacity-40"
                        >
                          <Undo2 className="w-3.5 h-3.5" />
                          Undo
                        </button>
                        <button
                          type="button"
                          data-compact-control="true"
                          onClick={handleResetMask}
                          title="Reset mask to automatic cutout"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          Reset
                        </button>
                      </div>
                    </div>
                    <div className="w-full flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                      <span>Brush size</span>
                      <input
                        type="range"
                        min={6}
                        max={64}
                        value={brushSize}
                        onChange={(e) => setBrushSize(Number(e.target.value))}
                        aria-label="Refine brush size"
                        className="flex-1 accent-blue-600 cursor-pointer"
                      />
                      <span className="tabular-nums w-8 text-right">{brushSize}</span>
                    </div>
                  </div>
                ) : previewTab === 'single' ? (
                  <div className="flex flex-col items-center">
                    <div
                      className="w-full max-w-[320px] rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 shadow-md"
                      style={{
                        ...(bgHex === 'transparent' ? CHECKERBOARD_BG : {}),
                        aspectRatio: String(targetAspect),
                      }}
                    >
                      {finalPhotoUrl ? (
                        <img
                          src={finalPhotoUrl}
                          alt={`Final ${dims.label} passport photo preview`}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center bg-slate-100 dark:bg-slate-800">
                          <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
                        </div>
                      )}
                    </div>
                    {!maskCanvas && (
                      <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400 text-center">
                        Click <strong>Remove Background</strong> to swap to passport blue, white, or transparent.
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-2">
                    <div className="w-full rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 shadow-md bg-white p-2">
                      {sheetPreviewUrl ? (
                        <img
                          src={sheetPreviewUrl}
                          alt={`Print sheet preview with ${copies} copies on ${paper.toUpperCase()} paper`}
                          className="w-full h-auto max-h-[420px] object-contain mx-auto rounded"
                        />
                      ) : (
                        <div className="h-64 flex items-center justify-center">
                          <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
                        </div>
                      )}
                    </div>
                    {sheetScaleNote && (
                      <p className="text-[11px] text-amber-700 dark:text-amber-300 text-center">
                        {sheetScaleNote}
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* RIGHT: Background, Size, Sheet & Export Controls */}
              <div className="lg:col-span-6 space-y-4">
                {/* Background Removal & Color Swatches */}
                <div className="rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/40 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                      Background
                    </span>
                    <div className="flex items-center gap-1.5">
                      {maskCanvas && (
                        <button
                          type="button"
                          data-compact-control="true"
                          title="Manually erase or restore hair and edge areas"
                          onClick={() => {
                            playTick();
                            setIsRefining(true);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100"
                        >
                          <Paintbrush className="w-3 h-3 text-blue-600" />
                          Refine edges
                        </button>
                      )}
                      <button
                        type="button"
                        data-compact-control="true"
                        disabled={isRemovingBg}
                        title="Automatically remove the background on-device"
                        onClick={() => void handleRemoveBg()}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-semibold bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-60"
                      >
                        {isRemovingBg ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <Eraser className="w-3 h-3" />
                        )}
                        {maskCanvas ? 'Re-run cutout' : 'Remove Background'}
                      </button>
                    </div>
                  </div>

                  {isRemovingBg && bgProgress && (
                    <div className="space-y-1">
                      <div className="flex justify-between text-[11px] text-blue-700 dark:text-blue-300">
                        <span>{bgProgress.msg}</span>
                        <span>{Math.round(bgProgress.pct)}%</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                        <div
                          className="h-full bg-blue-600 transition-all"
                          style={{ width: `${bgProgress.pct}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {/* Color Swatches */}
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                    {PASSPORT_BG_PRESETS.map((b) => {
                      const active = bgPreset === b.id;
                      return (
                        <button
                          key={b.id}
                          type="button"
                          data-compact-control="true"
                          title={`${b.label} — ${b.description}`}
                          onClick={() => {
                            playTick();
                            setBgPreset(b.id);
                          }}
                          className={`flex flex-col items-center gap-1 p-1.5 rounded-xl border text-center transition-all ${
                            active
                              ? 'border-blue-600 bg-blue-50/80 dark:bg-blue-950/40 ring-1 ring-blue-600'
                              : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-slate-300'
                          }`}
                        >
                          <span
                            className="w-7 h-7 rounded-lg border border-slate-300 dark:border-slate-600 shadow-inner"
                            style={
                              b.color === 'transparent'
                                ? CHECKERBOARD_BG
                                : { backgroundColor: b.color }
                            }
                          />
                          <span className="text-[10px] font-medium text-slate-700 dark:text-slate-200 leading-tight truncate w-full">
                            {b.label.replace('Passport ', '')}
                          </span>
                        </button>
                      );
                    })}

                    {/* Custom color picker */}
                    <label
                      title="Pick any custom background color"
                      className={`flex flex-col items-center gap-1 p-1.5 rounded-xl border text-center cursor-pointer transition-all ${
                        bgPreset === 'custom'
                          ? 'border-blue-600 bg-blue-50/80 dark:bg-blue-950/40 ring-1 ring-blue-600'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-slate-300'
                      }`}
                    >
                      <input
                        type="color"
                        value={customBgColor}
                        aria-label="Custom background color"
                        onChange={(e) => {
                          setCustomBgColor(e.target.value);
                          setBgPreset('custom');
                        }}
                        className="w-7 h-7 rounded-lg border border-slate-300 cursor-pointer p-0 bg-transparent"
                      />
                      <span className="text-[10px] font-medium text-slate-700 dark:text-slate-200 leading-tight">
                        Custom
                      </span>
                    </label>
                  </div>

                  {/* Edge smoothing slider */}
                  {maskCanvas && (
                    <div className="pt-1 space-y-2">
                      <div>
                        <div className="flex justify-between text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                          <span>Edge Smoothing</span>
                          <span className="tabular-nums">{edgeSmooth}%</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={edgeSmooth}
                          title="Soften cutout halo around hair and shoulders"
                          aria-label="Edge smoothing"
                          onChange={(e) => setEdgeSmooth(Number(e.target.value))}
                          className="w-full accent-blue-600 cursor-pointer"
                        />
                      </div>
                      <button
                        type="button"
                        data-compact-control="true"
                        onClick={() => {
                          playTick();
                          setMaskCanvas(null);
                          setMaskHistory([]);
                          setOriginalMaskData(null);
                          setBgNotice(null);
                        }}
                        className="text-[11px] text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 underline"
                      >
                        Keep original photo background
                      </button>
                    </div>
                  )}
                </div>

                {/* Size, Border & Print Sheet Settings */}
                <div className="rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/40 p-4 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="step5-size-preset"
                        className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1"
                      >
                        Photo Size (300 DPI)
                      </label>
                      <select
                        id="step5-size-preset"
                        value={sizePreset}
                        onChange={(e) => setSizePreset(e.target.value as PassportSizePresetId)}
                        className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs px-2.5 py-2"
                      >
                        {PASSPORT_SIZE_PRESETS.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <span className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1">
                        Border
                      </span>
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          data-compact-control="true"
                          onClick={() => {
                            playTick();
                            setThinWhiteBorder(false);
                          }}
                          className={`py-2 rounded-lg text-xs font-medium border ${
                            !thinWhiteBorder
                              ? 'border-blue-600 bg-blue-600 text-white'
                              : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          None
                        </button>
                        <button
                          type="button"
                          data-compact-control="true"
                          onClick={() => {
                            playTick();
                            setThinWhiteBorder(true);
                          }}
                          className={`py-2 rounded-lg text-xs font-medium border ${
                            thinWhiteBorder
                              ? 'border-blue-600 bg-blue-600 text-white'
                              : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          Thin White
                        </button>
                      </div>
                    </div>
                  </div>

                  {sizePreset === 'custom' && (
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[11px] text-slate-500">Width (mm)</label>
                        <input
                          type="number"
                          min={15}
                          max={150}
                          value={customWidthMm}
                          onChange={(e) =>
                            setCustomWidthMm(clampNumber(Number(e.target.value) || 35, 15, 150))
                          }
                          className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-900 dark:text-white"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] text-slate-500">Height (mm)</label>
                        <input
                          type="number"
                          min={15}
                          max={200}
                          value={customHeightMm}
                          onChange={(e) =>
                            setCustomHeightMm(clampNumber(Number(e.target.value) || 45, 15, 200))
                          }
                          className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-900 dark:text-white"
                        />
                      </div>
                    </div>
                  )}

                  {/* Sheet Paper & Copies */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div>
                      <span className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1">
                        Print Sheet Paper
                      </span>
                      <div className="grid grid-cols-2 gap-1.5">
                        {(['4x6', 'a4'] as const).map((p) => (
                          <button
                            key={p}
                            type="button"
                            data-compact-control="true"
                            onClick={() => {
                              playTick();
                              setPaper(p);
                              setPreviewTab('sheet');
                            }}
                            className={`py-2 rounded-lg text-xs font-semibold border ${
                              paper === p
                                ? 'border-blue-600 bg-blue-600 text-white'
                                : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200'
                            }`}
                          >
                            {p === '4x6' ? '4×6 inch' : 'A4'}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <span className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1">
                        Copies (with cut marks)
                      </span>
                      <div className="grid grid-cols-4 gap-1.5">
                        {([4, 6, 8, 12] as const).map((cnt) => (
                          <button
                            key={cnt}
                            type="button"
                            data-compact-control="true"
                            onClick={() => {
                              playTick();
                              setCopies(cnt);
                              setPreviewTab('sheet');
                            }}
                            className={`py-2 rounded-lg text-xs font-semibold border ${
                              copies === cnt
                                ? 'border-blue-600 bg-blue-600 text-white'
                                : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200'
                            }`}
                          >
                            {cnt}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Compression & Download Options */}
                <div className="rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/40 p-4 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <span className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1">
                        Single Photo Format
                      </span>
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          data-compact-control="true"
                          disabled={bgPreset === 'transparent'}
                          title={
                            bgPreset === 'transparent'
                              ? 'Transparent backgrounds require PNG'
                              : 'Export single photo as JPG'
                          }
                          onClick={() => {
                            playTick();
                            setSingleFormat('jpg');
                          }}
                          className={`py-1.5 rounded-lg text-xs font-semibold border disabled:opacity-40 ${
                            singleFormat === 'jpg'
                              ? 'border-blue-600 bg-blue-600 text-white'
                              : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          JPG
                        </button>
                        <button
                          type="button"
                          data-compact-control="true"
                          title="Export lossless PNG (supports transparency)"
                          onClick={() => {
                            playTick();
                            setSingleFormat('png');
                          }}
                          className={`py-1.5 rounded-lg text-xs font-semibold border ${
                            singleFormat === 'png'
                              ? 'border-blue-600 bg-blue-600 text-white'
                              : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          PNG
                        </button>
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="target-kb-select"
                        className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1"
                      >
                        Target File Size (online forms)
                      </label>
                      <select
                        id="target-kb-select"
                        disabled={singleFormat === 'png'}
                        value={targetMaxKb === null ? '' : String(targetMaxKb)}
                        onChange={(e) =>
                          setTargetMaxKb(e.target.value ? Number(e.target.value) : null)
                        }
                        className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs px-2.5 py-1.5 disabled:opacity-50"
                      >
                        {TARGET_KB_OPTIONS.map((o) => (
                          <option key={o.label} value={o.value ?? ''}>
                            {o.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {singleFormat === 'jpg' && (
                    <div>
                      <div className="flex justify-between text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                        <span>JPG Quality</span>
                        <span className="tabular-nums">
                          {jpgQuality}%
                          {estimatedSizeText ? ` · Est. ${estimatedSizeText}` : ''}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={40}
                        max={98}
                        value={jpgQuality}
                        title="Choose JPEG compression quality"
                        aria-label="JPG quality"
                        onChange={(e) => setJpgQuality(Number(e.target.value))}
                        className="w-full accent-blue-600 cursor-pointer"
                      />
                      {!estimatedTargetMet && (
                        <p className="text-[10px] text-amber-600 dark:text-amber-400 mt-0.5">
                          Minimum JPEG quality reached — image is still slightly above {targetMaxKb} KB at 300 DPI.
                        </p>
                      )}
                    </div>
                  )}

                  {/* Download Action Buttons */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      disabled={isExporting !== null || !finalPhotoUrl}
                      onClick={() => void handleDownloadSingle()}
                      className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold shadow-sm transition-colors disabled:opacity-50"
                    >
                      {isExporting === 'single' ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Download className="w-4 h-4" />
                      )}
                      Single {singleFormat.toUpperCase()}
                    </button>

                    <button
                      type="button"
                      disabled={isExporting !== null || !sheetPreviewUrl}
                      onClick={() => void handleDownloadSheetPdf()}
                      className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-900 text-xs sm:text-sm font-semibold shadow-sm transition-colors disabled:opacity-50"
                    >
                      {isExporting === 'pdf' ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <FileText className="w-4 h-4" />
                      )}
                      Print Sheet PDF
                    </button>

                    <button
                      type="button"
                      disabled={isExporting !== null || !sheetPreviewUrl}
                      onClick={() => void handleDownloadSheetJpg()}
                      className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs font-semibold transition-colors disabled:opacity-50"
                    >
                      {isExporting === 'jpg' ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <ImageIcon className="w-4 h-4" />
                      )}
                      Print Sheet JPG
                    </button>

                    <button
                      type="button"
                      disabled={isExporting !== null || !sheetPreviewUrl}
                      onClick={() => void handleDownloadZip()}
                      className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/35 hover:bg-emerald-100 dark:hover:bg-emerald-950/55 text-emerald-800 dark:text-emerald-200 text-xs font-semibold transition-colors disabled:opacity-50"
                    >
                      {isExporting === 'zip' ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Archive className="w-4 h-4" />
                      )}
                      Download all as ZIP
                    </button>
                  </div>

                  <p className="text-[10px] text-slate-500 dark:text-slate-400 text-center">
                    Files: <span className="font-mono">{singleFilename}</span> ·{' '}
                    <span className="font-mono">{sheetPdfFilename}</span> ·{' '}
                    <span className="font-mono">{sheetJpgFilename}</span>
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ==================== BACK / NEXT FOOTER BAR ==================== */}
        <div className="mt-6 pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <button
            type="button"
            disabled={step === 1}
            onClick={() => goToStep(Math.max(1, step - 1) as WizardStep)}
            className="inline-flex items-center justify-center gap-1.5 px-4 sm:px-5 py-3 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-sm font-semibold transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <ChevronLeft className="w-4 h-4" />
            Back
          </button>

          <span className="text-xs text-slate-500 dark:text-slate-400 font-medium tabular-nums">
            Step {step} of 5
          </span>

          {step < 5 ? (
            <button
              type="button"
              disabled={!sourceImg || isUpscaling}
              onClick={() => goToStep(Math.min(5, step + 1) as WizardStep)}
              className="inline-flex items-center justify-center gap-1.5 px-5 sm:px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold shadow-sm transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Next
              <ChevronRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void handleDownloadZip()}
              disabled={isExporting !== null || !sheetPreviewUrl}
              className="inline-flex items-center justify-center gap-1.5 px-4 sm:px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-sm transition-colors disabled:opacity-40"
            >
              {isExporting === 'zip' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Archive className="w-4 h-4" />
              )}
              Save ZIP
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
