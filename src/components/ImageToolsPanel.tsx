import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { ToolLoadingFallback } from './ToolLoadingFallback';
import { validateUploadedFiles } from '../services/fileValidation';
import { RobotProgressBar } from './RobotProgressBar';
import { ReadyDownloadPayload } from './RobotDownloadPopup';
import {
  Eraser,
  Layers,
  FileImage,
  Maximize2,
  RefreshCw,
  Crop,
  Minimize2,
  Sliders,
  Upload,
  Download,
  Archive,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Lock,
  Unlock,
  RotateCw,
  RotateCcw,
  FlipHorizontal,
  FlipVertical,
  Pipette,
  Copy,
  Check,
  Trash2,
  Plus,
  ShieldCheck,
  Droplets,
  EyeOff,
  LayoutGrid,
  Images,
  Wand2,
  Sparkles,
  Film,
  Stamp,
  Scissors,
  Search,
  UserSquare2,
  X,
  PanelLeftClose,
  PanelLeftOpen,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import {
  BgFillMode,
  BgRemoveEngine,
  DEFAULT_IMAGE_FILTERS,
  ImageFiltersConfig,
  ImageOutputFormat,
  ImageResizeFit,
  ProcessedImageResult,
  applyImageFilters,
  compressImageFile,
  convertImageFormat,
  createImagesZip,
  cropRotateFlipImage,
  extractDominantPalette,
  getImageDimensions,
  removeImageBackground,
  resizeImageFile,
  enhanceImageQuality,
  ImageEnhanceMode,
} from '../services/imageToolkit';
import type { VideoSubTool } from './VideoStudioTools';
import { PreviewTarget } from './DocumentPreviewModal';
import { FieldPreviewButton } from './FieldPreviewButton';

const PdfToImageTool = lazy(() =>
  import('./PdfToImageTool').then((m) => ({ default: m.PdfToImageTool }))
);
const ImageRoutineTools = lazy(() =>
  import('./ImageRoutineTools').then((m) => ({ default: m.ImageRoutineTools }))
);
const PhotoBatchStudio = lazy(() =>
  import('./PhotoBatchStudio').then((m) => ({ default: m.PhotoBatchStudio }))
);
const VideoStudioTools = lazy(() =>
  import('./VideoStudioTools').then((m) => ({ default: m.VideoStudioTools }))
);
const PassportPhotoMakerTool = lazy(() =>
  import('./PassportPhotoMakerTool').then((m) => ({ default: m.PassportPhotoMakerTool }))
);

export type ImageToolTab =
  | 'passport-photo'
  | 'quality-enhance'
  | 'video-watermark'
  | 'video-enhance'
  | 'video-trim'
  | 'video-compress'
  | 'photo-batch'
  | 'bg-remove'
  | 'bulk-bg-remove'
  | 'watermark-remove'
  | 'blur-redact'
  | 'grid-collage'
  | 'pdf-to-image'
  | 'resize'
  | 'convert'
  | 'crop'
  | 'compress'
  | 'filters';

interface ImageToolsPanelProps {
  activeTool: ImageToolTab;
  onToolChange: (tool: ImageToolTab) => void;
  userEmail?: string;
  onUseAsCoverLogo?: (dataUrl: string) => void;
  onTaskComplete?: (info: {
    headline: string;
    subtext: string;
    statusLabel?: string;
    downloadFile?: ReadyDownloadPayload;
  }) => void;
  onPreviewDocument?: (target: PreviewTarget) => void;
  onSendImageToPdfTool?: (file: File) => void;
  pendingImageHandoff?: { file: File; targetTool?: ImageToolTab; id: string } | null;
  onClearPendingImageHandoff?: () => void;
}

interface BulkBgItem {
  id: string;
  file: File;
  previewUrl: string;
  status: 'queued' | 'processing' | 'done' | 'error';
  result?: ProcessedImageResult;
  error?: string;
}

const IMAGE_TOOL_TABS: {
  id: ImageToolTab;
  label: string;
  section: 'image' | 'video';
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'passport-photo', label: 'Passport Photo Maker', section: 'image', icon: UserSquare2 },
  { id: 'quality-enhance', label: 'Quality Enhancer', section: 'image', icon: Wand2 },
  { id: 'bg-remove', label: 'BG Remover', section: 'image', icon: Eraser },
  { id: 'bulk-bg-remove', label: 'Bulk BG Remover', section: 'image', icon: Layers },
  { id: 'photo-batch', label: 'Photo Batch Studio', section: 'image', icon: Images },
  { id: 'watermark-remove', label: 'Watermark Remover', section: 'image', icon: Droplets },
  { id: 'blur-redact', label: 'Blur & Redact', section: 'image', icon: EyeOff },
  { id: 'grid-collage', label: 'Photo Grid / IDs', section: 'image', icon: LayoutGrid },
  { id: 'pdf-to-image', label: 'PDF to Image', section: 'image', icon: FileImage },
  { id: 'resize', label: 'Resize', section: 'image', icon: Maximize2 },
  { id: 'convert', label: 'Convert Format', section: 'image', icon: RefreshCw },
  { id: 'crop', label: 'Crop & Rotate', section: 'image', icon: Crop },
  { id: 'compress', label: 'Compress', section: 'image', icon: Minimize2 },
  { id: 'filters', label: 'Filters & Palette', section: 'image', icon: Sliders },

  { id: 'video-watermark', label: 'Video Watermark', section: 'video', icon: Stamp },
  { id: 'video-enhance', label: 'Video HD Enhancer', section: 'video', icon: Film },
  { id: 'video-trim', label: 'Trim, Crop & Speed', section: 'video', icon: Scissors },
  { id: 'video-compress', label: 'Video Compress', section: 'video', icon: Minimize2 },
];

const VIDEO_TOOL_IDS = new Set<string>([
  'video-watermark',
  'video-enhance',
  'video-trim',
  'video-compress',
]);

const CHECKERBOARD_STYLE: React.CSSProperties = {
  backgroundImage:
    'linear-gradient(45deg, #d4d4d8 25%, transparent 25%), linear-gradient(-45deg, #d4d4d8 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #d4d4d8 75%), linear-gradient(-45deg, transparent 75%, #d4d4d8 75%)',
  backgroundSize: '18px 18px',
  backgroundPosition: '0 0, 0 9px, 9px -9px, -9px 0px',
  backgroundColor: '#f4f4f5',
};

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function triggerDownload(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function isImageFile(file: File): boolean {
  return (
    file.type.startsWith('image/') ||
    /\.(png|jpe?g|webp|bmp|gif|svg|ico)$/i.test(file.name)
  );
}

export const ImageToolsPanel: React.FC<ImageToolsPanelProps> = ({
  activeTool,
  onToolChange,
  userEmail,
  onUseAsCoverLogo,
  onTaskComplete,
  onPreviewDocument,
  onSendImageToPdfTool,
  pendingImageHandoff,
  onClearPendingImageHandoff,
}) => {
  const [isWorking, setIsWorking] = useState(false);
  const [isPreviewingField, setIsPreviewingField] = useState(false);
  const [progress, setProgress] = useState<{ percent: number; status: string } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [dirtyFields, setDirtyFields] = useState<Record<string, boolean>>({});
  const [sidebarQuery, setSidebarQuery] = useState('');
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(false);
  const [mobileToolsOpen, setMobileToolsOpen] = useState<boolean>(false);
  const [railTooltip, setRailTooltip] = useState<{ label: string; top: number; left: number } | null>(null);

  const showRailTooltip = (e: React.MouseEvent<HTMLElement>, label: string) => {
    if (!sidebarCollapsed) return;
    const rect = e.currentTarget.getBoundingClientRect();
    setRailTooltip({
      label,
      top: rect.top + rect.height / 2,
      left: rect.right + 10,
    });
  };
  const hideRailTooltip = () => setRailTooltip(null);

  useEffect(() => {
    setMobileToolsOpen(false);
    setRailTooltip(null);
  }, [activeTool]);

  const resetFeedback = () => {
    setErrorMsg(null);
    setProgress(null);
  };

  const markDirty = (key: string) =>
    setDirtyFields((prev) => (prev[key] ? prev : { ...prev, [key]: true }));

  // =========================================================
  // 1. SINGLE BACKGROUND REMOVER
  // =========================================================
  const bgInputRef = useRef<HTMLInputElement>(null);
  const eyedropperImgRef = useRef<HTMLImageElement>(null);
  const [bgFile, setBgFile] = useState<File | null>(null);
  const [bgOrigUrl, setBgOrigUrl] = useState<string | null>(null);
  const [bgEngine, setBgEngine] = useState<BgRemoveEngine>('ai');
  const [bgKeyHex, setBgKeyHex] = useState<string>('#FFFFFF');
  const [bgUseCustomKey, setBgUseCustomKey] = useState<boolean>(false);
  const [eyedropperActive, setEyedropperActive] = useState<boolean>(false);
  const [bgTolerance, setBgTolerance] = useState<number>(28);
  const [bgFeather, setBgFeather] = useState<number>(2);
  const [bgDespill, setBgDespill] = useState<boolean>(true);
  const [bgFillMode, setBgFillMode] = useState<BgFillMode>('transparent');
  const [bgFillColor, setBgFillColor] = useState<string>('#FFFFFF');
  const [bgFillGradEnd, setBgFillGradEnd] = useState<string>('#FACC15');
  const [bgDropShadow, setBgDropShadow] = useState<boolean>(false);
  const [bgOutFmt, setBgOutFmt] = useState<'png' | 'webp'>('png');
  const [bgPreviewSurface, setBgPreviewSurface] = useState<'checker' | 'light' | 'dark'>('checker');
  const [bgSplitPct, setBgSplitPct] = useState<number>(50);
  const [bgResult, setBgResult] = useState<ProcessedImageResult | null>(null);

  const handleLoadSingleBgFile = (file: File) => {
    resetFeedback();
    if (!isImageFile(file)) {
      setErrorMsg('Please select a PNG, JPG, WebP, or BMP image.');
      return;
    }
    if (bgOrigUrl) URL.revokeObjectURL(bgOrigUrl);
    setBgFile(file);
    setBgOrigUrl(URL.createObjectURL(file));
    setBgResult(null);
    setEyedropperActive(false);
  };

  const handlePickPixelFromPreview = (e: React.MouseEvent<HTMLImageElement>) => {
    if (!eyedropperActive || !eyedropperImgRef.current) return;
    const imgEl = eyedropperImgRef.current;
    const rect = imgEl.getBoundingClientRect();
    const rx = (e.clientX - rect.left) / Math.max(1, rect.width);
    const ry = (e.clientY - rect.top) / Math.max(1, rect.height);
    const canvas = document.createElement('canvas');
    canvas.width = imgEl.naturalWidth || 1;
    canvas.height = imgEl.naturalHeight || 1;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(imgEl, 0, 0);
    const px = Math.max(0, Math.min(canvas.width - 1, Math.floor(rx * canvas.width)));
    const py = Math.max(0, Math.min(canvas.height - 1, Math.floor(ry * canvas.height)));
    const pixel = ctx.getImageData(px, py, 1, 1).data;
    const hex =
      '#' +
      [pixel[0], pixel[1], pixel[2]]
        .map((v) => v.toString(16).padStart(2, '0'))
        .join('')
        .toUpperCase();
    setBgKeyHex(hex);
    setBgUseCustomKey(true);
    setEyedropperActive(false);
    if (bgEngine === 'ai') setBgEngine('studio-flood');
  };

  const handleRunBgRemove = async () => {
    if (!bgFile) return;
    resetFeedback();
    setBgResult(null);
    setIsWorking(true);
    try {
      const res = await removeImageBackground(
        bgFile,
        {
          engine: bgEngine,
          targetColorHex: bgUseCustomKey ? bgKeyHex : undefined,
          tolerance: bgTolerance,
          feather: bgFeather,
          despill: bgDespill,
          fillMode: bgFillMode,
          fillColor: bgFillColor,
          fillGradientEnd: bgFillGradEnd,
          dropShadow: bgDropShadow,
          outputFormat: bgOutFmt,
        },
        (percent, status) => setProgress({ percent, status })
      );
      setBgResult(res);
      onTaskComplete?.({
        headline: 'Background Removed Successfully',
        subtext: `${res.fileName} (${res.width}×${res.height}px) is ready for download.`,
        statusLabel: 'Image Cutout Ready',
        downloadFile: {
          blob: res.blob,
          fileName: res.fileName,
          fileSizeBytes: res.sizeBytes,
          toolLabel: 'BG Remover',
        },
      });
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to remove background.');
    } finally {
      setIsWorking(false);
    }
  };

  // =========================================================
  // 1B. VECTOR & PICTURE QUALITY ENHANCER
  // =========================================================
  const enhanceInputRef = useRef<HTMLInputElement>(null);
  const [enhFile, setEnhFile] = useState<File | null>(null);
  const [enhPreviewUrl, setEnhPreviewUrl] = useState<string | null>(null);
  const [enhMode, setEnhMode] = useState<ImageEnhanceMode>('vector-sharp');
  const [enhScale, setEnhScale] = useState<1 | 2 | 4>(2);
  const [enhSharpness, setEnhSharpness] = useState<number>(68);
  const [enhClarity, setEnhClarity] = useState<number>(42);
  const [enhDenoise, setEnhDenoise] = useState<number>(38);
  const [enhFormat, setEnhFormat] = useState<'png' | 'jpg' | 'webp'>('png');
  const [enhResult, setEnhResult] = useState<ProcessedImageResult | null>(null);
  const [enhCompareSplit, setEnhCompareSplit] = useState<number>(52);

  const handleLoadEnhFile = (file: File) => {
    if (!isImageFile(file)) {
      setErrorMsg('Please select a PNG, JPG, WebP, SVG, or BMP file to enhance.');
      return;
    }
    if (enhPreviewUrl) URL.revokeObjectURL(enhPreviewUrl);
    setEnhFile(file);
    setEnhPreviewUrl(URL.createObjectURL(file));
    setEnhResult(null);
    setErrorMsg(null);
    const isVectorLike = /\.svg$/i.test(file.name) || file.type === 'image/png';
    setEnhMode(isVectorLike ? 'vector-sharp' : 'photo-clarity');
  };

  const handleRunEnhanceQuality = async () => {
    if (!enhFile) return;
    resetFeedback();
    setEnhResult(null);
    setIsWorking(true);
    try {
      const res = await enhanceImageQuality(
        enhFile,
        {
          mode: enhMode,
          scale: enhScale,
          sharpness: enhSharpness,
          clarity: enhClarity,
          denoise: enhDenoise,
          format: enhFormat,
          quality: 0.94,
        },
        (percent, status) => setProgress({ percent, status })
      );
      setEnhResult(res);
      onTaskComplete?.({
        headline: 'Vector / Image Quality Enhanced',
        subtext: `Upscaled & refined to ${res.width}×${res.height}px (${formatBytes(res.sizeBytes)})`,
        statusLabel: 'Quality Enhancement Complete',
        downloadFile: {
          blob: res.blob,
          fileName: res.fileName,
          fileSizeBytes: res.sizeBytes,
          toolLabel: 'Quality Enhancer',
        },
      });
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to enhance image quality.');
    } finally {
      setIsWorking(false);
    }
  };

  // =========================================================
  // 2. BULK BACKGROUND REMOVER
  // =========================================================
  const bulkInputRef = useRef<HTMLInputElement>(null);
  const [bulkItems, setBulkItems] = useState<BulkBgItem[]>([]);
  const [bulkEngine, setBulkEngine] = useState<BgRemoveEngine>('ai');
  const [bulkTolerance, setBulkTolerance] = useState<number>(28);
  const [bulkFeather, setBulkFeather] = useState<number>(2);
  const [bulkFillMode, setBulkFillMode] = useState<BgFillMode>('transparent');
  const [bulkFillColor, setBulkFillColor] = useState<string>('#FFFFFF');
  const [bulkOutFmt, setBulkOutFmt] = useState<'png' | 'webp'>('png');
  const [bulkZipBlob, setBulkZipBlob] = useState<Blob | null>(null);

  const handleAddBulkFiles = async (files: FileList | File[]) => {
    resetFeedback();
    const { valid, errors } = await validateUploadedFiles(files, ['image']);
    if (errors.length > 0) setErrorMsg(errors.join(' '));
    if (valid.length === 0) return;
    setBulkZipBlob(null);
    const next: BulkBgItem[] = valid.map((f) => ({
      id: `bulk_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      file: f,
      previewUrl: URL.createObjectURL(f),
      status: 'queued',
    }));
    setBulkItems((prev) => [...prev, ...next]);
  };

  const handleRunBulkBgRemove = async () => {
    if (bulkItems.length === 0) return;
    resetFeedback();
    setBulkZipBlob(null);
    setIsWorking(true);

    const snapshot = [...bulkItems];
    const completedForZip: { fileName: string; blob: Blob }[] = [];

    try {
      for (let i = 0; i < snapshot.length; i++) {
        const current = snapshot[i];
        setBulkItems((prev) =>
          prev.map((it) => (it.id === current.id ? { ...it, status: 'processing', error: undefined } : it))
        );
        setProgress({
          percent: Math.round((i / snapshot.length) * 90),
          status: `Removing background ${i + 1} of ${snapshot.length}: ${current.file.name}`,
        });

        try {
          const res = await removeImageBackground(current.file, {
            engine: bulkEngine,
            tolerance: bulkTolerance,
            feather: bulkFeather,
            despill: true,
            fillMode: bulkFillMode,
            fillColor: bulkFillColor,
            outputFormat: bulkOutFmt,
          });
          completedForZip.push({ fileName: res.fileName, blob: res.blob });
          setBulkItems((prev) =>
            prev.map((it) =>
              it.id === current.id ? { ...it, status: 'done', result: res } : it
            )
          );
        } catch (itemErr: any) {
          setBulkItems((prev) =>
            prev.map((it) =>
              it.id === current.id
                ? { ...it, status: 'error', error: itemErr?.message || 'Failed' }
                : it
            )
          );
        }
      }

      let zipBlob: Blob | null = null;
      if (completedForZip.length > 0) {
        setProgress({ percent: 95, status: 'Bundling transparent cutouts into ZIP...' });
        zipBlob = await createImagesZip(completedForZip);
        setBulkZipBlob(zipBlob);
      }
      setProgress({
        percent: 100,
        status: `Processed ${completedForZip.length} of ${snapshot.length} image(s).`,
      });
      if (completedForZip.length > 0) {
        const single = completedForZip.length === 1 ? completedForZip[0] : null;
        onTaskComplete?.({
          headline: `Bulk Cutout Finished (${completedForZip.length} Images)`,
          subtext: 'All clean cutouts are packed and ready to download.',
          statusLabel: 'Bulk BG Remover Complete',
          downloadFile: zipBlob
            ? {
                blob: single ? single.blob : zipBlob,
                fileName: single
                  ? single.fileName
                  : `PaperLink_Cutouts_${completedForZip.length}.zip`,
                fileSizeBytes: single ? single.blob.size : zipBlob.size,
                toolLabel: 'Bulk BG Remover',
              }
            : undefined,
        });
      }
    } finally {
      setIsWorking(false);
    }
  };

  // =========================================================
  // 4. IMAGE RESIZER (SINGLE OR BATCH)
  // =========================================================
  const resizeInputRef = useRef<HTMLInputElement>(null);
  const [resizeFiles, setResizeFiles] = useState<File[]>([]);
  const [resizeOrigDims, setResizeOrigDims] = useState<{ w: number; h: number } | null>(null);
  const [resizeW, setResizeW] = useState<number>(1080);
  const [resizeH, setResizeH] = useState<number>(1080);
  const [lockAspect, setLockAspect] = useState<boolean>(true);
  const [resizeFit, setResizeFit] = useState<ImageResizeFit>('contain');
  const [resizeFormat, setResizeFormat] = useState<'original' | 'png' | 'jpg' | 'webp'>('original');
  const [resizeQuality, setResizeQuality] = useState<number>(0.92);
  const [resizePadColor, setResizePadColor] = useState<string>('#FFFFFF');
  const [resizeResults, setResizeResults] = useState<ProcessedImageResult[]>([]);
  const [resizeZipBlob, setResizeZipBlob] = useState<Blob | null>(null);

  const handleAddResizeFiles = async (files: FileList | File[]) => {
    resetFeedback();
    const { valid, errors } = await validateUploadedFiles(files, ['image']);
    if (errors.length > 0) setErrorMsg(errors.join(' '));
    if (valid.length === 0) return;
    setResizeFiles(valid);
    setResizeResults([]);
    setResizeZipBlob(null);
    try {
      const dims = await getImageDimensions(valid[0]);
      setResizeOrigDims({ w: dims.width, h: dims.height });
      setResizeW(dims.width);
      setResizeH(dims.height);
    } catch {
      // ignore dimension read failure
    }
  };

  const handleWidthChange = (nextW: number) => {
    const clean = Math.max(1, nextW);
    setResizeW(clean);
    if (lockAspect && resizeOrigDims && resizeOrigDims.w > 0) {
      setResizeH(Math.max(1, Math.round((clean * resizeOrigDims.h) / resizeOrigDims.w)));
    }
  };

  const handleHeightChange = (nextH: number) => {
    const clean = Math.max(1, nextH);
    setResizeH(clean);
    if (lockAspect && resizeOrigDims && resizeOrigDims.h > 0) {
      setResizeW(Math.max(1, Math.round((clean * resizeOrigDims.w) / resizeOrigDims.h)));
    }
  };

  const handleRunResize = async () => {
    if (resizeFiles.length === 0) return;
    resetFeedback();
    setResizeResults([]);
    setResizeZipBlob(null);
    setIsWorking(true);
    try {
      const out: ProcessedImageResult[] = [];
      for (let i = 0; i < resizeFiles.length; i++) {
        setProgress({
          percent: Math.round(((i + 0.5) / resizeFiles.length) * 90),
          status: `Resizing ${i + 1} of ${resizeFiles.length}: ${resizeFiles[i].name}`,
        });
        const res = await resizeImageFile(resizeFiles[i], {
          width: resizeW,
          height: resizeH,
          fit: resizeFit,
          format: resizeFormat,
          quality: resizeQuality,
          padColor: resizePadColor,
        });
        out.push(res);
      }
      setResizeResults(out);
      let zipBlob: Blob | null = null;
      if (out.length > 1) {
        zipBlob = await createImagesZip(out.map((r) => ({ fileName: r.fileName, blob: r.blob })));
        setResizeZipBlob(zipBlob);
      }
      setProgress({ percent: 100, status: `Resized ${out.length} image(s) cleanly.` });
      onTaskComplete?.({
        headline: `Resized ${out.length} Image${out.length === 1 ? '' : 's'} Cleanly`,
        subtext: `Scaled to ${resizeW}×${resizeH}px (${resizeFit}) and ready to save.`,
        statusLabel: 'Image Resize Complete',
        downloadFile:
          zipBlob || out[0]
            ? {
                blob: zipBlob || out[0].blob,
                fileName: zipBlob ? `PaperLink_Resized_${out.length}.zip` : out[0].fileName,
                fileSizeBytes: zipBlob ? zipBlob.size : out[0].sizeBytes,
                toolLabel: 'Resize Image',
              }
            : undefined,
      });
    } catch (err: any) {
      setErrorMsg(err?.message || 'Resize failed.');
    } finally {
      setIsWorking(false);
    }
  };

  // =========================================================
  // 5. FORMAT CONVERTER (SINGLE OR BATCH)
  // =========================================================
  const convertInputRef = useRef<HTMLInputElement>(null);
  const [convertFiles, setConvertFiles] = useState<File[]>([]);
  const [convertFormat, setConvertFormat] = useState<ImageOutputFormat>('webp');
  const [convertQuality, setConvertQuality] = useState<number>(0.9);
  const [convertMatte, setConvertMatte] = useState<string>('#FFFFFF');
  const [convertResults, setConvertResults] = useState<ProcessedImageResult[]>([]);
  const [convertZipBlob, setConvertZipBlob] = useState<Blob | null>(null);

  const handleAddConvertFiles = async (files: FileList | File[]) => {
    resetFeedback();
    const { valid, errors } = await validateUploadedFiles(files, ['image']);
    if (errors.length > 0) setErrorMsg(errors.join(' '));
    if (valid.length === 0) return;
    setConvertFiles(valid);
    setConvertResults([]);
    setConvertZipBlob(null);
  };

  const handleRunConvert = async () => {
    if (convertFiles.length === 0) return;
    resetFeedback();
    setConvertResults([]);
    setConvertZipBlob(null);
    setIsWorking(true);
    try {
      const out: ProcessedImageResult[] = [];
      for (let i = 0; i < convertFiles.length; i++) {
        setProgress({
          percent: Math.round(((i + 0.5) / convertFiles.length) * 90),
          status: `Converting ${i + 1} of ${convertFiles.length} to ${convertFormat.toUpperCase()}...`,
        });
        out.push(
          await convertImageFormat(convertFiles[i], {
            targetFormat: convertFormat,
            quality: convertQuality,
            backgroundColor: convertMatte,
          })
        );
      }
      setConvertResults(out);
      let zipBlob: Blob | null = null;
      if (out.length > 1) {
        zipBlob = await createImagesZip(out.map((r) => ({ fileName: r.fileName, blob: r.blob })));
        setConvertZipBlob(zipBlob);
      }
      setProgress({ percent: 100, status: `Converted ${out.length} image(s) to .${convertFormat}.` });
      onTaskComplete?.({
        headline: `Converted ${out.length} File${out.length === 1 ? '' : 's'} to .${convertFormat.toUpperCase()}`,
        subtext: 'Your reformatted graphics are ready for download.',
        statusLabel: 'Format Conversion Complete',
        downloadFile:
          zipBlob || out[0]
            ? {
                blob: zipBlob || out[0].blob,
                fileName: zipBlob
                  ? `PaperLink_Converted_${convertFormat.toUpperCase()}_${out.length}.zip`
                  : out[0].fileName,
                fileSizeBytes: zipBlob ? zipBlob.size : out[0].sizeBytes,
                toolLabel: 'Convert Format',
              }
            : undefined,
      });
    } catch (err: any) {
      setErrorMsg(err?.message || 'Conversion failed.');
    } finally {
      setIsWorking(false);
    }
  };

  // =========================================================
  // 6. CROP, ROTATE & FLIP
  // =========================================================
  const cropInputRef = useRef<HTMLInputElement>(null);
  const [cropFile, setCropFile] = useState<File | null>(null);
  const [cropOrigUrl, setCropOrigUrl] = useState<string | null>(null);
  const [cropDims, setCropDims] = useState<{ w: number; h: number }>({ w: 1000, h: 1000 });
  const [cropX, setCropX] = useState<number>(0.05);
  const [cropY, setCropY] = useState<number>(0.05);
  const [cropW, setCropW] = useState<number>(0.9);
  const [cropH, setCropH] = useState<number>(0.9);
  const [cropRotate, setCropRotate] = useState<0 | 90 | 180 | 270>(0);
  const [cropFlipH, setCropFlipH] = useState<boolean>(false);
  const [cropFlipV, setCropFlipV] = useState<boolean>(false);
  const [cropFmt, setCropFmt] = useState<'png' | 'jpg' | 'webp'>('png');
  const [cropResult, setCropResult] = useState<ProcessedImageResult | null>(null);
  const [cropTransformedUrl, setCropTransformedUrl] = useState<string | null>(null);

  // Keep live Crop Frame preview matched pixel-for-pixel with rotate/flip transforms
  useEffect(() => {
    if (!cropOrigUrl || (cropRotate === 0 && !cropFlipH && !cropFlipV)) {
      setCropTransformedUrl(null);
      return;
    }
    let cancelled = false;
    const img = new Image();
    img.onload = () => {
      if (cancelled) return;
      const swap = cropRotate === 90 || cropRotate === 270;
      const rotW = swap ? img.naturalHeight : img.naturalWidth;
      const rotH = swap ? img.naturalWidth : img.naturalHeight;
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, rotW);
      canvas.height = Math.max(1, rotH);
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.save();
      ctx.translate(rotW / 2, rotH / 2);
      ctx.rotate((cropRotate * Math.PI) / 180);
      ctx.scale(cropFlipH ? -1 : 1, cropFlipV ? -1 : 1);
      ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
      ctx.restore();
      setCropTransformedUrl(canvas.toDataURL('image/png'));
    };
    img.src = cropOrigUrl;
    return () => {
      cancelled = true;
    };
  }, [cropOrigUrl, cropRotate, cropFlipH, cropFlipV]);

  const handleLoadCropFile = async (file: File) => {
    resetFeedback();
    if (!isImageFile(file)) {
      setErrorMsg('Please choose a valid image file.');
      return;
    }
    if (cropOrigUrl) URL.revokeObjectURL(cropOrigUrl);
    setCropFile(file);
    setCropOrigUrl(URL.createObjectURL(file));
    setCropX(0);
    setCropY(0);
    setCropW(1);
    setCropH(1);
    setCropRotate(0);
    setCropFlipH(false);
    setCropFlipV(false);
    setCropResult(null);
    try {
      const d = await getImageDimensions(file);
      setCropDims({ w: d.width, h: d.height });
    } catch {
      // ignore
    }
  };

  const applyCropAspectPreset = (ratioW: number | null, ratioH: number | null) => {
    if (!ratioW || !ratioH) {
      setCropX(0);
      setCropY(0);
      setCropW(1);
      setCropH(1);
      return;
    }
    const swap = cropRotate === 90 || cropRotate === 270;
    const effW = swap ? cropDims.h : cropDims.w;
    const effH = swap ? cropDims.w : cropDims.h;
    const imgRatio = effW / Math.max(1, effH);
    const targetRatio = ratioW / ratioH;

    let fracW = 1;
    let fracH = 1;
    if (targetRatio > imgRatio) {
      fracW = 1;
      fracH = imgRatio / targetRatio;
    } else {
      fracH = 1;
      fracW = targetRatio / imgRatio;
    }
    setCropW(Number(fracW.toFixed(3)));
    setCropH(Number(fracH.toFixed(3)));
    setCropX(Number(((1 - fracW) / 2).toFixed(3)));
    setCropY(Number(((1 - fracH) / 2).toFixed(3)));
  };

  const handleRunCrop = async () => {
    if (!cropFile) return;
    resetFeedback();
    setCropResult(null);
    setIsWorking(true);
    try {
      const res = await cropRotateFlipImage(cropFile, {
        cropX,
        cropY,
        cropW,
        cropH,
        rotateDeg: cropRotate,
        flipH: cropFlipH,
        flipV: cropFlipV,
        format: cropFmt,
        quality: 0.94,
      });
      setCropResult(res);
      onTaskComplete?.({
        headline: 'Image Cropped & Exported',
        subtext: `Saved ${res.fileName} (${res.width}×${res.height}px) ready to download.`,
        statusLabel: 'Crop & Rotate Complete',
        downloadFile: {
          blob: res.blob,
          fileName: res.fileName,
          fileSizeBytes: res.sizeBytes,
          toolLabel: 'Crop & Rotate',
        },
      });
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to crop image.');
    } finally {
      setIsWorking(false);
    }
  };

  // =========================================================
  // 7. IMAGE COMPRESSOR (SINGLE OR BATCH)
  // =========================================================
  const compInputRef = useRef<HTMLInputElement>(null);
  const [compFiles, setCompFiles] = useState<File[]>([]);
  const [compFormat, setCompFormat] = useState<'webp' | 'jpg' | 'png'>('webp');
  const [compQuality, setCompQuality] = useState<number>(0.76);
  const [compMaxWidth, setCompMaxWidth] = useState<number | undefined>(1920);
  const [compResults, setCompResults] = useState<ProcessedImageResult[]>([]);
  const [compZipBlob, setCompZipBlob] = useState<Blob | null>(null);

  const handleAddCompFiles = async (files: FileList | File[]) => {
    resetFeedback();
    const { valid, errors } = await validateUploadedFiles(files, ['image']);
    if (errors.length > 0) setErrorMsg(errors.join(' '));
    if (valid.length === 0) return;
    setCompFiles(valid);
    setCompResults([]);
    setCompZipBlob(null);
  };

  const handleRunCompress = async () => {
    if (compFiles.length === 0) return;
    resetFeedback();
    setCompResults([]);
    setCompZipBlob(null);
    setIsWorking(true);
    try {
      const out: ProcessedImageResult[] = [];
      for (let i = 0; i < compFiles.length; i++) {
        setProgress({
          percent: Math.round(((i + 0.5) / compFiles.length) * 90),
          status: `Optimizing ${i + 1} of ${compFiles.length}: ${compFiles[i].name}`,
        });
        out.push(
          await compressImageFile(compFiles[i], {
            format: compFormat,
            quality: compQuality,
            maxWidth: compMaxWidth,
          })
        );
      }
      setCompResults(out);
      let zipBlob: Blob | null = null;
      if (out.length > 1) {
        zipBlob = await createImagesZip(out.map((r) => ({ fileName: r.fileName, blob: r.blob })));
        setCompZipBlob(zipBlob);
      }
      setProgress({ percent: 100, status: `Compressed ${out.length} image(s).` });
      const totalOrig = out.reduce((acc, r) => acc + r.originalSizeBytes, 0);
      const totalFinal = out.reduce((acc, r) => acc + r.sizeBytes, 0);
      const savedPct = Math.max(0, Math.round(((totalOrig - totalFinal) / Math.max(1, totalOrig)) * 100));
      onTaskComplete?.({
        headline: `Compressed ${out.length} Image${out.length === 1 ? '' : 's'}`,
        subtext: `${formatBytes(totalOrig)} → ${formatBytes(totalFinal)} (${savedPct}% smaller).`,
        statusLabel: 'Image Compression Complete',
        downloadFile:
          zipBlob || out[0]
            ? {
                blob: zipBlob || out[0].blob,
                fileName: zipBlob ? `PaperLink_Compressed_${out.length}.zip` : out[0].fileName,
                fileSizeBytes: zipBlob ? zipBlob.size : out[0].sizeBytes,
                toolLabel: 'Compress Image',
              }
            : undefined,
      });
    } catch (err: any) {
      setErrorMsg(err?.message || 'Compression failed.');
    } finally {
      setIsWorking(false);
    }
  };

  // =========================================================
  // 8. FILTERS & PALETTE EXTRACTOR
  // =========================================================
  const filterInputRef = useRef<HTMLInputElement>(null);
  const [filterFile, setFilterFile] = useState<File | null>(null);
  const [filterPreviewUrl, setFilterPreviewUrl] = useState<string | null>(null);
  const [filters, setFilters] = useState<ImageFiltersConfig>(DEFAULT_IMAGE_FILTERS);
  const [filterPresetTab, setFilterPresetTab] = useState<'All' | 'Professional' | 'Minimalist' | 'Creative'>('All');
  const [activeQuickPreset, setActiveQuickPreset] = useState<string>('Reset');
  const [filterFormat, setFilterFormat] = useState<'png' | 'jpg' | 'webp'>('png');
  const [paletteSwatches, setPaletteSwatches] = useState<string[]>([]);
  const [copiedHex, setCopiedHex] = useState<string | null>(null);
  const [filterResult, setFilterResult] = useState<ProcessedImageResult | null>(null);

  const handleLoadFilterFile = async (file: File) => {
    resetFeedback();
    if (!isImageFile(file)) {
      setErrorMsg('Please select a valid image.');
      return;
    }
    if (filterPreviewUrl) URL.revokeObjectURL(filterPreviewUrl);
    setFilterFile(file);
    setFilterPreviewUrl(URL.createObjectURL(file));
    setFilters(DEFAULT_IMAGE_FILTERS);
    setFilterResult(null);
    const swatches = await extractDominantPalette(file, 6);
    setPaletteSwatches(swatches);
  };

  const handleRunFilters = async () => {
    if (!filterFile) return;
    resetFeedback();
    setFilterResult(null);
    setIsWorking(true);
    try {
      const res = await applyImageFilters(filterFile, filters, filterFormat, 0.94);
      setFilterResult(res);
      onTaskComplete?.({
        headline: 'Graded Image Rendered',
        subtext: `${res.fileName} (${formatBytes(res.sizeBytes)}) is ready for download.`,
        statusLabel: 'Color Grade Complete',
        downloadFile: {
          blob: res.blob,
          fileName: res.fileName,
          fileSizeBytes: res.sizeBytes,
          toolLabel: 'Filters & Palette',
        },
      });
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to apply image filters.');
    } finally {
      setIsWorking(false);
    }
  };

  // Preview helpers (generate/open live output without auto-download)
  const renderPreviewBtn = (
    key: string,
    onPreview: () => void | Promise<void>,
    title = 'Preview updated image'
  ) => (
    <FieldPreviewButton
      visible={Boolean(dirtyFields[key]) && Boolean(onPreviewDocument)}
      loading={isPreviewingField}
      title={title}
      onClick={() => void onPreview()}
    />
  );

  const runPreviewAction = async (fn: () => Promise<void>) => {
    if (!onPreviewDocument || isPreviewingField) return;
    setErrorMsg(null);
    setIsPreviewingField(true);
    try {
      await fn();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Preview generation failed.');
    } finally {
      setIsPreviewingField(false);
    }
  };

  const handlePreviewBgRemove = () =>
    runPreviewAction(async () => {
      if (!bgFile) {
        setErrorMsg('Upload an image first to preview your changes.');
        return;
      }
      const res = await removeImageBackground(bgFile, {
        engine: bgEngine,
        targetColorHex: bgUseCustomKey ? bgKeyHex : undefined,
        tolerance: bgTolerance,
        feather: bgFeather,
        despill: bgDespill,
        fillMode: bgFillMode,
        fillColor: bgFillColor,
        fillGradientEnd: bgFillGradEnd,
        dropShadow: bgDropShadow,
        outputFormat: bgOutFmt,
      });
      setBgResult(res);
      onPreviewDocument?.({
        title: res.fileName,
        fileName: res.fileName,
        blob: res.blob,
        subtitle: `${res.width}×${res.height}px · ${formatBytes(res.sizeBytes)}`,
      });
    });

  const handlePreviewBulkBg = () =>
    runPreviewAction(async () => {
      if (bulkItems.length === 0) {
        setErrorMsg('Add at least one image to preview.');
        return;
      }
      const target = bulkItems[0];
      const res = await removeImageBackground(target.file, {
        engine: bulkEngine,
        tolerance: bulkTolerance,
        feather: bulkFeather,
        despill: true,
        fillMode: bulkFillMode,
        fillColor: bulkFillColor,
        outputFormat: bulkOutFmt,
      });
      onPreviewDocument?.({
        title: res.fileName,
        fileName: res.fileName,
        blob: res.blob,
        subtitle: `Sample 1 of ${bulkItems.length} · ${res.width}×${res.height}px`,
      });
    });

  const handlePreviewEnhanceQuality = () =>
    runPreviewAction(async () => {
      if (!enhFile) {
        setErrorMsg('Upload an image first to preview your changes.');
        return;
      }
      const res = await enhanceImageQuality(enhFile, {
        mode: enhMode,
        scale: enhScale,
        sharpness: enhSharpness,
        clarity: enhClarity,
        denoise: enhDenoise,
        format: enhFormat,
        quality: 0.94,
      });
      setEnhResult(res);
      onPreviewDocument?.({
        title: res.fileName,
        fileName: res.fileName,
        blob: res.blob,
        subtitle: `${res.width}×${res.height}px · ${formatBytes(res.sizeBytes)}`,
      });
    });

  const handlePreviewResize = () =>
    runPreviewAction(async () => {
      if (resizeFiles.length === 0) {
        setErrorMsg('Upload an image first to preview your changes.');
        return;
      }
      const res = await resizeImageFile(resizeFiles[0], {
        width: resizeW,
        height: resizeH,
        fit: resizeFit,
        format: resizeFormat,
        quality: resizeQuality,
        padColor: resizePadColor,
      });
      onPreviewDocument?.({
        title: res.fileName,
        fileName: res.fileName,
        blob: res.blob,
        subtitle: `${res.width}×${res.height}px · ${formatBytes(res.sizeBytes)}`,
      });
    });

  const handlePreviewConvert = () =>
    runPreviewAction(async () => {
      if (convertFiles.length === 0) {
        setErrorMsg('Upload an image first to preview your changes.');
        return;
      }
      const res = await convertImageFormat(convertFiles[0], {
        targetFormat: convertFormat,
        quality: convertQuality,
        backgroundColor: convertMatte,
      });
      onPreviewDocument?.({
        title: res.fileName,
        fileName: res.fileName,
        blob: res.blob,
        subtitle: `${res.width}×${res.height}px · ${formatBytes(res.sizeBytes)}`,
      });
    });

  const handlePreviewCrop = () =>
    runPreviewAction(async () => {
      if (!cropFile) {
        setErrorMsg('Upload an image first to preview your changes.');
        return;
      }
      const res = await cropRotateFlipImage(cropFile, {
        cropX,
        cropY,
        cropW,
        cropH,
        rotateDeg: cropRotate,
        flipH: cropFlipH,
        flipV: cropFlipV,
        format: cropFmt,
        quality: 0.94,
      });
      setCropResult(res);
      onPreviewDocument?.({
        title: res.fileName,
        fileName: res.fileName,
        blob: res.blob,
        subtitle: `${res.width}×${res.height}px · ${formatBytes(res.sizeBytes)}`,
      });
    });

  const handlePreviewCompress = () =>
    runPreviewAction(async () => {
      if (compFiles.length === 0) {
        setErrorMsg('Upload an image first to preview your changes.');
        return;
      }
      const res = await compressImageFile(compFiles[0], {
        format: compFormat,
        quality: compQuality,
        maxWidth: compMaxWidth,
      });
      onPreviewDocument?.({
        title: res.fileName,
        fileName: res.fileName,
        blob: res.blob,
        subtitle: `${formatBytes(res.originalSizeBytes)} → ${formatBytes(res.sizeBytes)}`,
      });
    });

  const handlePreviewFilters = () =>
    runPreviewAction(async () => {
      if (!filterFile) {
        setErrorMsg('Upload an image first to preview your changes.');
        return;
      }
      const res = await applyImageFilters(filterFile, filters, filterFormat, 0.94);
      setFilterResult(res);
      onPreviewDocument?.({
        title: res.fileName,
        fileName: res.fileName,
        blob: res.blob,
        subtitle: `${res.width}×${res.height}px · ${formatBytes(res.sizeBytes)}`,
      });
    });

  // Cross-tool handoff helper (keeps designers flowing smoothly!)
  const sendFileToImageTool = (
    file: File,
    target: 'bg-remove' | 'resize' | 'convert' | 'crop' | 'compress' | 'filters'
  ) => {
    resetFeedback();
    onToolChange(target);
    if (target === 'bg-remove') handleLoadSingleBgFile(file);
    else if (target === 'resize') void handleAddResizeFiles([file]);
    else if (target === 'convert') handleAddConvertFiles([file]);
    else if (target === 'crop') void handleLoadCropFile(file);
    else if (target === 'compress') handleAddCompFiles([file]);
    else if (target === 'filters') void handleLoadFilterFile(file);
  };

  const sendResultToTool = (
    res: ProcessedImageResult,
    target: 'bg-remove' | 'resize' | 'convert' | 'crop' | 'compress' | 'filters'
  ) => {
    const mime =
      res.format === 'jpg'
        ? 'image/jpeg'
        : res.format === 'webp'
        ? 'image/webp'
        : 'image/png';
    const nextFile = new File([res.blob], res.fileName, { type: mime });
    sendFileToImageTool(nextFile, target);
  };

  const sendResultToPdfBuilder = (res: ProcessedImageResult) => {
    if (!onSendImageToPdfTool) return;
    const mime =
      res.format === 'jpg'
        ? 'image/jpeg'
        : res.format === 'webp'
        ? 'image/webp'
        : 'image/png';
    onSendImageToPdfTool(new File([res.blob], res.fileName, { type: mime }));
  };

  const renderImageHandoffBar = (res: ProcessedImageResult, exclude: ImageToolTab) => {
    const targets: {
      id: 'resize' | 'compress' | 'crop' | 'filters' | 'bg-remove';
      label: string;
    }[] = [
      { id: 'resize', label: 'Resize' },
      { id: 'compress', label: 'Compress' },
      { id: 'crop', label: 'Crop' },
      { id: 'filters', label: 'Filters' },
      { id: 'bg-remove', label: 'BG Remove' },
    ];
    return (
      <div className="pt-2 border-t border-zinc-200/80 dark:border-zinc-800/80 flex flex-wrap items-center gap-1.5">
        <span className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 mr-0.5">
          Continue in:
        </span>
        {targets
          .filter((t) => t.id !== exclude)
          .slice(0, 3)
          .map((t) => (
            <button
              key={t.id}
              type="button"
              data-compact-control="true"
              onClick={() => sendResultToTool(res, t.id)}
              className="px-2 py-1 rounded-md border border-blue-200 dark:border-blue-800/80 bg-blue-50/80 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/50 text-[11px] font-bold cursor-pointer transition-colors"
            >
              {t.label}
            </button>
          ))}
        {onSendImageToPdfTool && (
          <button
            type="button"
            data-compact-control="true"
            onClick={() => sendResultToPdfBuilder(res)}
            className="px-2 py-1 rounded-md border border-emerald-200 dark:border-emerald-800/80 bg-emerald-50/80 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 text-[11px] font-bold cursor-pointer transition-colors"
          >
            Images to PDF
          </button>
        )}
      </div>
    );
  };

  const lastHandledImageHandoffRef = useRef<string | null>(null);
  useEffect(() => {
    if (!pendingImageHandoff) return;
    if (lastHandledImageHandoffRef.current === pendingImageHandoff.id) return;
    lastHandledImageHandoffRef.current = pendingImageHandoff.id;
    const allowed: Array<'bg-remove' | 'resize' | 'convert' | 'crop' | 'compress' | 'filters'> = [
      'bg-remove',
      'resize',
      'convert',
      'crop',
      'compress',
      'filters',
    ];
    const resolved =
      pendingImageHandoff.targetTool && (allowed as string[]).includes(pendingImageHandoff.targetTool)
        ? (pendingImageHandoff.targetTool as (typeof allowed)[number])
        : (allowed as string[]).includes(activeTool)
        ? (activeTool as (typeof allowed)[number])
        : 'bg-remove';
    sendFileToImageTool(pendingImageHandoff.file, resolved);
    onClearPendingImageHandoff?.();
  });

  // Track latest object URLs in a ref so unmount cleanup never uses stale initial nulls
  const objectUrlsRef = useRef<{
    bgOrigUrl: string | null;
    enhPreviewUrl: string | null;
    cropOrigUrl: string | null;
    filterPreviewUrl: string | null;
    bulkUrls: string[];
  }>({
    bgOrigUrl: null,
    enhPreviewUrl: null,
    cropOrigUrl: null,
    filterPreviewUrl: null,
    bulkUrls: [],
  });
  objectUrlsRef.current = {
    bgOrigUrl,
    enhPreviewUrl,
    cropOrigUrl,
    filterPreviewUrl,
    bulkUrls: bulkItems.map((it) => it.previewUrl),
  };

  useEffect(() => {
    return () => {
      const cur = objectUrlsRef.current;
      if (cur.bgOrigUrl) URL.revokeObjectURL(cur.bgOrigUrl);
      if (cur.enhPreviewUrl) URL.revokeObjectURL(cur.enhPreviewUrl);
      if (cur.cropOrigUrl) URL.revokeObjectURL(cur.cropOrigUrl);
      if (cur.filterPreviewUrl) URL.revokeObjectURL(cur.filterPreviewUrl);
      cur.bulkUrls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, []);

  const normalizedSidebarQuery = sidebarQuery.trim().toLowerCase();
  const filteredVideoTabs = IMAGE_TOOL_TABS.filter(
    (t) =>
      t.section === 'video' &&
      (!normalizedSidebarQuery ||
        t.label.toLowerCase().includes(normalizedSidebarQuery) ||
        t.id.includes(normalizedSidebarQuery))
  );
  const filteredImageTabs = IMAGE_TOOL_TABS.filter(
    (t) =>
      t.section === 'image' &&
      (!normalizedSidebarQuery ||
        t.label.toLowerCase().includes(normalizedSidebarQuery) ||
        t.id.includes(normalizedSidebarQuery))
  );
  const activeToolLabel =
    IMAGE_TOOL_TABS.find((t) => t.id === activeTool)?.label || 'Image & Video Tools';

  return (
    <div className="flex flex-col lg:flex-row lg:items-stretch gap-4 lg:h-[calc(100vh-5.5rem)] lg:overflow-hidden">
      {/* Desktop Left Pro Studio Sidebar Navigation */}
      <aside
        aria-label="Image and video tools"
        className={`hidden lg:flex shrink-0 lg:sticky lg:top-0 lg:h-full flex-col transition-[width] duration-200 ease-out ${
          sidebarCollapsed ? 'lg:w-[54px]' : 'lg:w-[236px]'
        }`}
      >
        <div className="h-full rounded-xl bg-white dark:bg-[#14161c] border border-zinc-200 dark:border-zinc-800/90 flex flex-col overflow-hidden shadow-xs">
          {/* Sidebar Header */}
          <div
            className={`shrink-0 border-b border-zinc-200/80 dark:border-zinc-800/80 flex items-center ${
              sidebarCollapsed ? 'justify-center py-2.5 px-1.5' : 'justify-between px-3 py-2.5 gap-2'
            }`}
          >
            {!sidebarCollapsed && (
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-blue-600 dark:text-blue-400 truncate">
                  PaperLink Studio
                </p>
                <p className="text-[13px] font-semibold text-zinc-900 dark:text-zinc-100 tracking-tight truncate leading-tight">
                  Image &amp; Video Tools
                </p>
              </div>
            )}
            <button
              type="button"
              data-compact-control="true"
              onClick={() => {
                setSidebarCollapsed((c) => !c);
                setRailTooltip(null);
              }}
              onMouseEnter={(e) =>
                showRailTooltip(e, sidebarCollapsed ? 'Expand Image & Video tools' : 'Minimize sidebar')
              }
              onMouseLeave={hideRailTooltip}
              aria-label={sidebarCollapsed ? 'Expand Image and Video tools' : 'Minimize tool sidebar'}
              className="w-8 h-8 rounded-lg flex items-center justify-center text-zinc-500 dark:text-zinc-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-all cursor-pointer shrink-0"
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen className="w-4 h-4" />
              ) : (
                <PanelLeftClose className="w-4 h-4" />
              )}
            </button>
          </div>

          {/* Search input (visible when expanded) */}
          {!sidebarCollapsed && (
            <div className="px-2.5 pt-2.5 pb-1.5 shrink-0">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-zinc-400 dark:text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={sidebarQuery}
                  onChange={(e) => setSidebarQuery(e.target.value)}
                  placeholder="Filter tools..."
                  aria-label="Search image and video tools"
                  className="w-full pl-8 pr-7 py-1.5 rounded-lg text-xs bg-zinc-50 dark:bg-[#0e1015] border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:border-blue-500 dark:focus:border-blue-500 transition-colors"
                />
                {sidebarQuery && (
                  <button
                    type="button"
                    data-compact-control="true"
                    onClick={() => setSidebarQuery('')}
                    aria-label="Clear tool search"
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1 rounded text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Tool list */}
          <div
            onScroll={hideRailTooltip}
            className={`flex-1 min-h-0 overflow-y-auto no-scrollbar ${
              sidebarCollapsed ? 'p-1.5 space-y-1 flex flex-col items-center' : 'p-2 space-y-3'
            }`}
          >
            {filteredVideoTabs.length > 0 && (
              <div className={sidebarCollapsed ? 'space-y-1 flex flex-col items-center w-full' : ''}>
                {!sidebarCollapsed && (
                  <p className="px-2.5 text-[11px] font-medium text-zinc-400 dark:text-zinc-500 mb-1">
                    Video Suite
                  </p>
                )}
                <div className={sidebarCollapsed ? 'space-y-1 flex flex-col items-center' : 'space-y-0.5'}>
                  {filteredVideoTabs.map((tab) => {
                    const Icon = tab.icon;
                    const isActive = activeTool === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        data-sidebar-tool={tab.id}
                        data-compact-control="true"
                        aria-label={tab.label}
                        aria-current={isActive ? 'page' : undefined}
                        onMouseEnter={(e) => showRailTooltip(e, tab.label)}
                        onMouseLeave={hideRailTooltip}
                        onClick={() => {
                          resetFeedback();
                          onToolChange(tab.id);
                        }}
                        className={`shrink-0 flex items-center transition-all duration-150 cursor-pointer ${
                          sidebarCollapsed
                            ? 'w-9 h-9 justify-center rounded-lg hover:scale-105'
                            : 'w-full gap-2.5 px-2.5 py-1.5 rounded-lg text-xs text-left'
                        } ${
                          isActive
                            ? 'bg-blue-600 text-white font-semibold shadow-xs'
                            : 'font-medium text-zinc-600 dark:text-zinc-400 hover:text-blue-700 dark:hover:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-950/40'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5 shrink-0" />
                        {!sidebarCollapsed && <span className="truncate">{tab.label}</span>}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {sidebarCollapsed && filteredVideoTabs.length > 0 && filteredImageTabs.length > 0 && (
              <div className="w-6 h-px bg-zinc-200 dark:bg-zinc-800 my-1 shrink-0" aria-hidden="true" />
            )}

            {filteredImageTabs.length > 0 && (
              <div className={sidebarCollapsed ? 'space-y-1 flex flex-col items-center w-full' : ''}>
                {!sidebarCollapsed && (
                  <p className="px-2.5 text-[11px] font-medium text-zinc-400 dark:text-zinc-500 mb-1">
                    Image Suite
                  </p>
                )}
                <div className={sidebarCollapsed ? 'space-y-1 flex flex-col items-center' : 'space-y-0.5'}>
                  {filteredImageTabs.map((tab) => {
                    const Icon = tab.icon;
                    const isActive = activeTool === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        data-sidebar-tool={tab.id}
                        data-compact-control="true"
                        aria-label={tab.label}
                        aria-current={isActive ? 'page' : undefined}
                        onMouseEnter={(e) => showRailTooltip(e, tab.label)}
                        onMouseLeave={hideRailTooltip}
                        onClick={() => {
                          resetFeedback();
                          onToolChange(tab.id);
                        }}
                        className={`shrink-0 flex items-center transition-all duration-150 cursor-pointer ${
                          sidebarCollapsed
                            ? 'w-9 h-9 justify-center rounded-lg hover:scale-105'
                            : 'w-full gap-2.5 px-2.5 py-1.5 rounded-lg text-xs text-left'
                        } ${
                          isActive
                            ? 'bg-blue-600 text-white font-semibold shadow-xs'
                            : 'font-medium text-zinc-600 dark:text-zinc-400 hover:text-blue-700 dark:hover:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-950/40'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5 shrink-0" />
                        {!sidebarCollapsed && <span className="truncate">{tab.label}</span>}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {!sidebarCollapsed && filteredVideoTabs.length === 0 && filteredImageTabs.length === 0 && (
              <p className="px-2 py-4 text-xs text-zinc-500 dark:text-zinc-400 text-center">
                No tools match &ldquo;{sidebarQuery}&rdquo;.
              </p>
            )}
          </div>

          {!sidebarCollapsed && (
            <div className="shrink-0 px-3 py-2 border-t border-zinc-200/80 dark:border-zinc-800/80 flex items-center justify-between text-[11px] text-zinc-500 dark:text-zinc-400">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                Local &amp; private
              </span>
              <span className="tabular-nums">{IMAGE_TOOL_TABS.length} tools</span>
            </div>
          )}
        </div>

        {/* Fixed floating hover tooltip for minimized icon rail */}
        {sidebarCollapsed && railTooltip && (
          <div
            role="tooltip"
            style={{ top: railTooltip.top, left: railTooltip.left }}
            className="fixed -translate-y-1/2 z-[120] pointer-events-none px-2.5 py-1.5 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 text-xs font-medium shadow-lg whitespace-nowrap flex items-center gap-1.5"
          >
            <span
              aria-hidden="true"
              className="absolute -left-1 top-1/2 -translate-y-1/2 w-2 h-2 rotate-45 bg-zinc-900 dark:bg-zinc-100"
            />
            <span className="relative">{railTooltip.label}</span>
          </div>
        )}
      </aside>

      {/* Mobile & Tablet Compact Switcher (< lg) */}
      <div className="lg:hidden rounded-xl bg-white dark:bg-[#14161c] border border-zinc-200 dark:border-zinc-800/90 p-2.5 space-y-2 shrink-0 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0 flex items-center gap-2">
            <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
              {activeToolLabel}
            </span>
            <span className="text-zinc-300 dark:text-zinc-700" aria-hidden="true">·</span>
            <span className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
              Image &amp; Video
            </span>
          </div>
          <button
            type="button"
            data-compact-control="true"
            onClick={() => setMobileToolsOpen((v) => !v)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200 whitespace-nowrap cursor-pointer shrink-0"
          >
            <span>All Tools</span>
            {mobileToolsOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>

        <div
          data-tool-chip-rail="true"
          className={
            mobileToolsOpen
              ? 'grid grid-cols-2 sm:grid-cols-3 gap-1.5 pt-1 border-t border-zinc-200/80 dark:border-zinc-800/80 max-h-64 overflow-y-auto'
              : 'flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5'
          }
        >
          {IMAGE_TOOL_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTool === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                data-compact-control="true"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => {
                  resetFeedback();
                  onToolChange(tab.id);
                  setMobileToolsOpen(false);
                }}
                className={`inline-flex items-center gap-1.5 min-h-[44px] px-3 py-2 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-blue-600 text-white font-semibold'
                    : 'text-zinc-600 dark:text-zinc-300 bg-zinc-100/80 dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 hover:bg-zinc-200/70 dark:hover:bg-zinc-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Right Scrollable Image Tool Stage */}
      <div
        data-tool-stage="true"
        className="flex-1 min-w-0 lg:h-full lg:overflow-y-auto pr-0.5 space-y-4"
      >
        <div className="flex items-center justify-between gap-2 px-0.5">
          <h1 className="text-base sm:text-lg font-extrabold text-zinc-950 dark:text-white tracking-tight truncate">
            {activeToolLabel}
          </h1>
          <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-400 shrink-0">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Private · Client-side</span>
          </span>
        </div>
        {/* Global Error / Progress */}
        {errorMsg && (
          <div
            role="alert"
            className="p-4 rounded-xl border border-red-200 dark:border-red-500/40 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-200 text-xs flex items-center gap-2.5"
          >
            <AlertCircle className="w-4 h-4 text-red-500 dark:text-red-400 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {isWorking && progress && (
          <RobotProgressBar
            percent={progress.percent}
            status={progress.status}
            subText="Processing pixel buffers privately in browser"
          />
        )}

        {VIDEO_TOOL_IDS.has(activeTool) && (
          <Suspense fallback={<ToolLoadingFallback compact label="Loading Video Studio…" />}>
            <VideoStudioTools
              activeTool={activeTool as VideoSubTool}
              onToolChange={(t) => onToolChange(t)}
              onTaskComplete={onTaskComplete}
              onPreviewDocument={onPreviewDocument}
            />
          </Suspense>
        )}

      {/* ===================================================== */}
      {/* TOOL 1: SINGLE BACKGROUND REMOVER                     */}
      {/* ===================================================== */}
      {activeTool === 'bg-remove' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5 bg-white dark:bg-[var(--pl-surface)] border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-zinc-900 dark:text-white">
                Background Remover Studio
              </h2>
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-400 shrink-0">
                <ShieldCheck className="w-3 h-3" />
                <span>Local</span>
              </span>
            </div>

            <input
              ref={bgInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleLoadSingleBgFile(f);
                e.target.value = '';
              }}
            />

            {bgFile ? (
              <div
                onClick={() => bgInputRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const f = e.dataTransfer.files?.[0];
                  if (f) handleLoadSingleBgFile(f);
                }}
                className="px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/70 flex items-center justify-between gap-2 cursor-pointer hover:border-yellow-400 transition-colors"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Upload className="w-4 h-4 text-amber-600 dark:text-yellow-400 shrink-0" />
                  <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-200 truncate">
                    {bgFile.name}
                  </span>
                  <span className="text-[11px] text-zinc-500 font-mono tabular-nums shrink-0">
                    {formatBytes(bgFile.size)}
                  </span>
                </div>
                <span className="text-[11px] font-bold text-amber-700 dark:text-yellow-400 shrink-0">
                  Replace
                </span>
              </div>
            ) : (
              <div
                onClick={() => bgInputRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const f = e.dataTransfer.files?.[0];
                  if (f) handleLoadSingleBgFile(f);
                }}
                className="border-2 border-dashed border-zinc-300 dark:border-zinc-700 hover:border-blue-500 bg-zinc-50 dark:bg-zinc-950/70 rounded-xl py-6 px-4 text-center cursor-pointer transition-colors space-y-2"
              >
                <Upload className="w-6 h-6 text-blue-600 dark:text-blue-400 mx-auto" />
                <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-200">
                  Drop a JPG, PNG, or WebP photo
                </p>
                <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold">
                  Choose Image
                </span>
              </div>
            )}

            {/* Cutout Engine Selector */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-semibold text-zinc-600 dark:text-zinc-400 uppercase tracking-wider">
                  Cutout Engine
                </label>
                {renderPreviewBtn('bgEngine', handlePreviewBgRemove)}
              </div>
              <div className="grid grid-cols-3 gap-2">
                {([
                  { id: 'ai', title: 'AI Subject', desc: 'People & objects' },
                  { id: 'studio-flood', title: 'Studio Edge', desc: 'Clean backdrops' },
                  { id: 'color-key', title: 'Color Key', desc: 'Logos & green screen' },
                ] as const).map((eng) => (
                  <button
                    key={eng.id}
                    type="button"
                    onClick={() => {
                      markDirty('bgEngine');
                      setBgEngine(eng.id);
                    }}
                    className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                      bgEngine === eng.id
                        ? 'border-yellow-400 bg-yellow-400/10'
                        : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950'
                    }`}
                  >
                    <p className="text-xs font-bold text-zinc-900 dark:text-white">{eng.title}</p>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">{eng.desc}</p>
                  </button>
                ))}
              </div>
            </div>

            {/* Precision controls for Studio Edge & Color Key */}
            {bgEngine !== 'ai' && (
              <div className="space-y-3 p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={bgKeyHex}
                      onChange={(e) => {
                        markDirty('bgKeyColor');
                        setBgKeyHex(e.target.value.toUpperCase());
                        setBgUseCustomKey(true);
                      }}
                      className="w-7 h-7 rounded cursor-pointer border border-zinc-300 dark:border-zinc-700"
                    />
                    <div>
                      <p className="text-xs font-semibold text-zinc-900 dark:text-white">
                        {bgUseCustomKey ? `Target: ${bgKeyHex}` : 'Auto-Sample Corners'}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          markDirty('bgKeyColor');
                          setBgUseCustomKey((v) => !v);
                        }}
                        className="text-[11px] text-amber-700 dark:text-yellow-400 hover:underline cursor-pointer"
                      >
                        {bgUseCustomKey ? 'Switch to corner auto-detect' : 'Use custom target color'}
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {renderPreviewBtn('bgKeyColor', handlePreviewBgRemove)}
                    {bgOrigUrl && (
                      <button
                        type="button"
                        onClick={() => setEyedropperActive((v) => !v)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border cursor-pointer transition-colors ${
                          eyedropperActive
                            ? 'bg-yellow-400 text-black border-yellow-400'
                            : 'border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:border-yellow-400'
                        }`}
                      >
                        <Pipette className="w-3.5 h-3.5" />
                        <span>{eyedropperActive ? 'Click image...' : 'Eyedropper'}</span>
                      </button>
                    )}
                  </div>
                </div>

                <div>
                  <div className="flex justify-between items-center gap-2 text-[11px] font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                    <span>Color Tolerance ({bgTolerance}%)</span>
                    {renderPreviewBtn('bgTolerance', handlePreviewBgRemove)}
                  </div>
                  <input
                    type="range"
                    min={4}
                    max={85}
                    value={bgTolerance}
                    onChange={(e) => {
                      markDirty('bgTolerance');
                      setBgTolerance(parseInt(e.target.value, 10));
                    }}
                    className="w-full accent-yellow-400 cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex justify-between items-center gap-2 text-[11px] font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                    <span>Edge Feather ({bgFeather}px)</span>
                    {renderPreviewBtn('bgFeather', handlePreviewBgRemove)}
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={8}
                    value={bgFeather}
                    onChange={(e) => {
                      markDirty('bgFeather');
                      setBgFeather(parseInt(e.target.value, 10));
                    }}
                    className="w-full accent-yellow-400 cursor-pointer"
                  />
                </div>

                <div className="flex items-center justify-between gap-2">
                  <label className="flex items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={bgDespill}
                      onChange={(e) => {
                        markDirty('bgDespill');
                        setBgDespill(e.target.checked);
                      }}
                      className="accent-yellow-400"
                    />
                    <span>Decontaminate edge fringe halo</span>
                  </label>
                  {renderPreviewBtn('bgDespill', handlePreviewBgRemove)}
                </div>
              </div>
            )}

            {/* Replacement Fill & Export Options */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-semibold text-zinc-600 dark:text-zinc-400 uppercase tracking-wider">
                  New Backdrop &amp; Finish
                </label>
                {renderPreviewBtn('bgFillMode', handlePreviewBgRemove)}
              </div>
              <div className="grid grid-cols-3 gap-2">
                {([
                  { id: 'transparent', label: 'Transparent' },
                  { id: 'solid', label: 'Solid Color' },
                  { id: 'gradient', label: 'Gradient' },
                ] as const).map((fm) => (
                  <button
                    key={fm.id}
                    type="button"
                    onClick={() => {
                      markDirty('bgFillMode');
                      setBgFillMode(fm.id);
                    }}
                    className={`py-2 px-2.5 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                      bgFillMode === fm.id
                        ? 'border-yellow-400 bg-yellow-400 text-black font-bold'
                        : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-zinc-700 dark:text-zinc-300'
                    }`}
                  >
                    {fm.label}
                  </button>
                ))}
              </div>

              {bgFillMode !== 'transparent' && (
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <label className="flex items-center gap-2 text-xs text-zinc-600 dark:text-zinc-400">
                      <span>{bgFillMode === 'gradient' ? 'Start:' : 'Fill:'}</span>
                      <input
                        type="color"
                        value={bgFillColor}
                        onChange={(e) => {
                          markDirty('bgFillColor');
                          setBgFillColor(e.target.value);
                        }}
                        className="w-8 h-7 rounded cursor-pointer"
                      />
                    </label>
                    {bgFillMode === 'gradient' && (
                      <label className="flex items-center gap-2 text-xs text-zinc-600 dark:text-zinc-400">
                        <span>End:</span>
                        <input
                          type="color"
                          value={bgFillGradEnd}
                          onChange={(e) => {
                            markDirty('bgFillColor');
                            setBgFillGradEnd(e.target.value);
                          }}
                          className="w-8 h-7 rounded cursor-pointer"
                        />
                      </label>
                    )}
                  </div>
                  {renderPreviewBtn('bgFillColor', handlePreviewBgRemove)}
                </div>
              )}

              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <label className="flex items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={bgDropShadow}
                      onChange={(e) => {
                        markDirty('bgDropShadow');
                        setBgDropShadow(e.target.checked);
                      }}
                      className="accent-yellow-400"
                    />
                    <span>Add soft subject shadow</span>
                  </label>
                  {renderPreviewBtn('bgDropShadow', handlePreviewBgRemove)}
                </div>

                <div className="flex items-center gap-1.5">
                  {renderPreviewBtn('bgOutFmt', handlePreviewBgRemove)}
                  <div className="flex items-center gap-1 bg-zinc-100 dark:bg-zinc-950 p-1 rounded-lg border border-zinc-200 dark:border-zinc-800">
                    {(['png', 'webp'] as const).map((fmt) => (
                      <button
                        key={fmt}
                        type="button"
                        onClick={() => {
                          markDirty('bgOutFmt');
                          setBgOutFmt(fmt);
                        }}
                        className={`px-2.5 py-1 rounded text-[11px] font-bold uppercase cursor-pointer ${
                          bgOutFmt === fmt
                            ? 'bg-yellow-400 text-black'
                            : 'text-zinc-500 dark:text-zinc-400'
                        }`}
                      >
                        {fmt}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleRunBgRemove}
              disabled={!bgFile || isWorking}
              className="w-full py-2.5 px-4 rounded-xl bg-yellow-400 hover:bg-yellow-300 disabled:opacity-45 text-black font-bold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:cursor-not-allowed"
            >
              {isWorking ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Eraser className="w-4 h-4" />
              )}
              <span>{isWorking ? 'Removing Background...' : 'Remove Background'}</span>
            </button>
          </div>

          {/* Right Before/After Stage */}
          <div className="lg:col-span-7 bg-white dark:bg-[var(--pl-surface)] border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-zinc-900 dark:text-white">
                  Cutout Canvas &amp; Split Comparison
                </h3>
                <p className="text-xs text-zinc-500 mt-0.5 tabular-nums">
                  {bgResult
                    ? `${bgResult.width}×${bgResult.height}px · ${formatBytes(bgResult.sizeBytes)} (${bgResult.format.toUpperCase()})`
                    : 'Inspect transparency against checkerboard, white sheet, or dark studio.'}
                </p>
              </div>

              <div className="flex items-center gap-1 bg-zinc-100 dark:bg-zinc-950 p-1 rounded-lg border border-zinc-200 dark:border-zinc-800">
                {([
                  { id: 'checker', label: 'Grid' },
                  { id: 'light', label: 'White' },
                  { id: 'dark', label: 'Dark' },
                ] as const).map((surf) => (
                  <button
                    key={surf.id}
                    type="button"
                    onClick={() => setBgPreviewSurface(surf.id)}
                    className={`px-2.5 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                      bgPreviewSurface === surf.id
                        ? 'bg-yellow-400 text-black font-bold'
                        : 'text-zinc-600 dark:text-zinc-400'
                    }`}
                  >
                    {surf.label}
                  </button>
                ))}
              </div>
            </div>

            {bgResult?.notice && (
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-500/35 text-xs text-amber-800 dark:text-amber-200">
                {bgResult.notice}
              </div>
            )}

            {eyedropperActive && bgOrigUrl && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-amber-700 dark:text-yellow-400">
                  Eyedropper Active — Click directly on the background color in the original image below:
                </p>
                <div className="border border-yellow-400 rounded-xl overflow-hidden bg-zinc-950 flex items-center justify-center p-3">
                  <img
                    ref={eyedropperImgRef}
                    src={bgOrigUrl}
                    alt="Sample background color"
                    onClick={handlePickPixelFromPreview}
                    className="max-h-[380px] object-contain cursor-crosshair"
                  />
                </div>
              </div>
            )}

            {!eyedropperActive && (bgResult || bgOrigUrl) ? (
              <div className="space-y-4">
                <div
                  className="relative w-full h-[380px] rounded-xl border border-zinc-200 dark:border-zinc-800 overflow-hidden flex items-center justify-center select-none"
                  style={
                    bgPreviewSurface === 'checker'
                      ? CHECKERBOARD_STYLE
                      : { backgroundColor: bgPreviewSurface === 'light' ? '#ffffff' : '#09090b' }
                  }
                >
                  {bgResult ? (
                    <>
                      {/* Result Cutout (Right side / Full under) */}
                      <img
                        src={bgResult.dataUrl}
                        alt="Background removed result"
                        className="max-h-full max-w-full object-contain pointer-events-none"
                      />
                      {/* Original Clipped Left side */}
                      {bgOrigUrl && (
                        <div
                          className="absolute inset-0 flex items-center justify-center pointer-events-none"
                          style={{
                            clipPath: `inset(0 ${100 - bgSplitPct}% 0 0)`,
                          }}
                        >
                          <img
                            src={bgOrigUrl}
                            alt="Original before cutout"
                            className="max-h-full max-w-full object-contain"
                          />
                        </div>
                      )}
                      {/* Vertical Divider Line */}
                      <div
                        className="absolute inset-y-0 w-0.5 bg-yellow-400 shadow pointer-events-none"
                        style={{ left: `${bgSplitPct}%` }}
                      />
                    </>
                  ) : (
                    bgOrigUrl && (
                      <img
                        src={bgOrigUrl}
                        alt="Original uploaded image"
                        className="max-h-full max-w-full object-contain"
                      />
                    )
                  )}
                </div>

                {bgResult && (
                  <>
                    <div className="flex items-center gap-3 text-xs text-zinc-600 dark:text-zinc-400">
                      <span className="font-semibold">Before</span>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={bgSplitPct}
                        onChange={(e) => setBgSplitPct(parseInt(e.target.value, 10))}
                        className="flex-1 accent-yellow-400 cursor-pointer"
                      />
                      <span className="font-semibold">Cutout</span>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => triggerDownload(bgResult.blob, bgResult.fileName)}
                        className="flex-1 py-2.5 px-4 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-black font-bold text-xs inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                      >
                        <Download className="w-4 h-4" />
                        <span>Download {bgResult.format.toUpperCase()}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => sendResultToTool(bgResult, 'resize')}
                        className="py-2.5 px-3.5 rounded-xl border border-zinc-300 dark:border-zinc-700 hover:border-yellow-400 text-xs font-semibold text-zinc-800 dark:text-zinc-200 cursor-pointer transition-colors"
                      >
                        Send to Resize
                      </button>

                      {onUseAsCoverLogo && (
                        <button
                          type="button"
                          onClick={() => onUseAsCoverLogo(bgResult.dataUrl)}
                          className="py-2.5 px-3.5 rounded-xl border border-zinc-300 dark:border-zinc-700 hover:border-yellow-400 text-xs font-semibold text-zinc-800 dark:text-zinc-200 cursor-pointer transition-colors"
                        >
                          Use as Cover Logo
                        </button>
                      )}
                    </div>
                    {renderImageHandoffBar(bgResult, 'bg-remove')}
                  </>
                )}
              </div>
            ) : !eyedropperActive ? (
              <div
                onClick={() => bgInputRef.current?.click()}
                className="flex-1 min-h-[200px] border-2 border-dashed border-zinc-200 dark:border-zinc-800 rounded-xl flex flex-col items-center justify-center p-5 text-center cursor-pointer"
              >
                <Eraser className="w-8 h-8 text-zinc-400 dark:text-zinc-600 mb-1.5" />
                <p className="text-xs text-zinc-500 max-w-xs">
                  Upload a photo or logo to strip its background with transparent PNG or WebP output.
                </p>
              </div>
            ) : null}
          </div>
        </div>
      )}

      {/* ===================================================== */}
      {/* TOOL 2: BULK BACKGROUND REMOVER                       */}
      {/* ===================================================== */}
      {activeTool === 'bulk-bg-remove' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-4 bg-white dark:bg-[var(--pl-surface)] border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-zinc-900 dark:text-white">
                Bulk Image BG Remover
              </h2>
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-400 shrink-0">
                <ShieldCheck className="w-3 h-3" />
                <span>Local</span>
              </span>
            </div>

            <input
              ref={bulkInputRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => {
                if (e.target.files) handleAddBulkFiles(e.target.files);
                e.target.value = '';
              }}
            />

            <button
              type="button"
              onClick={() => bulkInputRef.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                if (e.dataTransfer.files) handleAddBulkFiles(e.dataTransfer.files);
              }}
              className="w-full py-3.5 px-4 rounded-xl border-2 border-dashed border-zinc-300 dark:border-zinc-700 hover:border-yellow-400 bg-zinc-50 dark:bg-zinc-950 text-center cursor-pointer transition-colors"
            >
              <Plus className="w-5 h-5 text-amber-600 dark:text-yellow-400 mx-auto mb-1" />
              <span className="block text-xs font-bold text-zinc-900 dark:text-white">
                Add Images to Queue
              </span>
              <span className="block text-[11px] text-zinc-500 mt-0.5 tabular-nums">
                {bulkItems.length} file{bulkItems.length === 1 ? '' : 's'} queued
              </span>
            </button>

            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-semibold text-zinc-600 dark:text-zinc-400 uppercase tracking-wider">
                  Batch Cutout Engine
                </label>
                {renderPreviewBtn('bulkEngine', handlePreviewBulkBg)}
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {([
                  { id: 'ai', label: 'AI Auto' },
                  { id: 'studio-flood', label: 'Studio Edge' },
                  { id: 'color-key', label: 'Color Key' },
                ] as const).map((eng) => (
                  <button
                    key={eng.id}
                    type="button"
                    onClick={() => {
                      markDirty('bulkEngine');
                      setBulkEngine(eng.id);
                    }}
                    className={`py-2 px-2 rounded-lg border text-xs font-semibold cursor-pointer ${
                      bulkEngine === eng.id
                        ? 'border-yellow-400 bg-yellow-400 text-black font-bold'
                        : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-zinc-600 dark:text-zinc-400'
                    }`}
                  >
                    {eng.label}
                  </button>
                ))}
              </div>
            </div>

            {bulkEngine !== 'ai' && (
              <div className="space-y-2.5 p-3 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800">
                <div>
                  <div className="flex justify-between items-center gap-2 text-[11px] font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                    <span>Tolerance ({bulkTolerance}%)</span>
                    {renderPreviewBtn('bulkTolerance', handlePreviewBulkBg)}
                  </div>
                  <input
                    type="range"
                    min={5}
                    max={80}
                    value={bulkTolerance}
                    onChange={(e) => {
                      markDirty('bulkTolerance');
                      setBulkTolerance(parseInt(e.target.value, 10));
                    }}
                    className="w-full accent-yellow-400 cursor-pointer"
                  />
                </div>
                <div>
                  <div className="flex justify-between items-center gap-2 text-[11px] font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                    <span>Feather ({bulkFeather}px)</span>
                    {renderPreviewBtn('bulkFeather', handlePreviewBulkBg)}
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={6}
                    value={bulkFeather}
                    onChange={(e) => {
                      markDirty('bulkFeather');
                      setBulkFeather(parseInt(e.target.value, 10));
                    }}
                    className="w-full accent-yellow-400 cursor-pointer"
                  />
                </div>
              </div>
            )}

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-semibold text-zinc-600 dark:text-zinc-400 uppercase tracking-wider">
                  Backdrop Fill &amp; Output Format
                </label>
                {renderPreviewBtn('bulkFill', handlePreviewBulkBg)}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    markDirty('bulkFill');
                    setBulkFillMode('transparent');
                  }}
                  className={`py-2 px-3 rounded-lg border text-xs font-semibold cursor-pointer ${
                    bulkFillMode === 'transparent'
                      ? 'border-yellow-400 bg-yellow-400/15 text-amber-800 dark:text-yellow-300'
                      : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-zinc-600 dark:text-zinc-400'
                  }`}
                >
                  Transparent
                </button>
                <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950">
                  <button
                    type="button"
                    onClick={() => {
                      markDirty('bulkFill');
                      setBulkFillMode('solid');
                    }}
                    className={`text-xs font-semibold cursor-pointer ${
                      bulkFillMode === 'solid'
                        ? 'text-amber-700 dark:text-yellow-400 font-bold'
                        : 'text-zinc-500'
                    }`}
                  >
                    Solid
                  </button>
                  <input
                    type="color"
                    value={bulkFillColor}
                    onChange={(e) => {
                      markDirty('bulkFill');
                      setBulkFillColor(e.target.value);
                      setBulkFillMode('solid');
                    }}
                    className="w-6 h-6 rounded ml-auto cursor-pointer"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2">
                {(['png', 'webp'] as const).map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => {
                      markDirty('bulkOutFmt');
                      setBulkOutFmt(fmt);
                    }}
                    className={`flex-1 py-1.5 rounded-lg border text-xs font-bold uppercase cursor-pointer ${
                      bulkOutFmt === fmt
                        ? 'border-yellow-400 bg-yellow-400 text-black'
                        : 'border-zinc-200 dark:border-zinc-800 text-zinc-500'
                    }`}
                  >
                    {fmt}
                  </button>
                ))}
                {renderPreviewBtn('bulkOutFmt', handlePreviewBulkBg)}
              </div>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleRunBulkBgRemove}
                disabled={bulkItems.length === 0 || isWorking}
                className="flex-1 py-2.5 px-4 rounded-xl bg-yellow-400 hover:bg-yellow-300 disabled:opacity-45 text-black font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                {isWorking ? <Loader2 className="w-4 h-4 animate-spin" /> : <Layers className="w-4 h-4" />}
                <span>Process {bulkItems.length} Images</span>
              </button>

              {bulkItems.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    bulkItems.forEach((it) => URL.revokeObjectURL(it.previewUrl));
                    setBulkItems([]);
                    setBulkZipBlob(null);
                  }}
                  disabled={isWorking}
                  title="Clear queue"
                  className="p-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 text-zinc-500 hover:text-red-500 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          <div className="lg:col-span-8 bg-white dark:bg-[var(--pl-surface)] border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-zinc-900 dark:text-white">
                  Bulk Cutout Queue
                </h3>
                <p className="text-xs text-zinc-500 tabular-nums mt-0.5">
                  {bulkItems.filter((i) => i.status === 'done').length} of {bulkItems.length} completed
                </p>
              </div>

              {bulkZipBlob && (
                <button
                  type="button"
                  onClick={() => triggerDownload(bulkZipBlob, `paperlink_bulk_cutouts.zip`)}
                  className="px-4 py-2 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-black font-bold text-xs inline-flex items-center gap-2 cursor-pointer transition-colors"
                >
                  <Archive className="w-4 h-4" />
                  <span>Download All Clean Cutouts (.zip)</span>
                </button>
              )}
            </div>

            {bulkItems.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 max-h-[560px] overflow-y-auto pr-1">
                {bulkItems.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 overflow-hidden flex flex-col"
                  >
                    <div
                      className="aspect-square w-full flex items-center justify-center p-2 relative"
                      style={CHECKERBOARD_STYLE}
                    >
                      <img
                        src={item.result ? item.result.dataUrl : item.previewUrl}
                        alt={item.file.name}
                        className="max-h-full max-w-full object-contain"
                      />
                      {item.status === 'processing' && (
                        <div className="absolute inset-0 bg-black/55 flex items-center justify-center text-yellow-400">
                          <Loader2 className="w-6 h-6 animate-spin" />
                        </div>
                      )}
                    </div>
                    <div className="p-3 border-t border-zinc-200 dark:border-zinc-800 space-y-1.5">
                      <p className="text-xs font-bold text-zinc-900 dark:text-white truncate">
                        {item.file.name}
                      </p>
                      <div className="flex items-center justify-between text-[11px]">
                        <span
                          className={`font-semibold ${
                            item.status === 'done'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : item.status === 'error'
                              ? 'text-red-500'
                              : item.status === 'processing'
                              ? 'text-amber-600 dark:text-yellow-400'
                              : 'text-zinc-500'
                          }`}
                        >
                          {item.status === 'done'
                            ? 'Ready'
                            : item.status === 'processing'
                            ? 'Processing...'
                            : item.status === 'error'
                            ? item.error || 'Error'
                            : 'Queued'}
                        </span>
                        <span className="font-mono text-zinc-500 tabular-nums">
                          {formatBytes(item.result ? item.result.sizeBytes : item.file.size)}
                        </span>
                      </div>
                      {item.result && (
                        <button
                          type="button"
                          onClick={() => triggerDownload(item.result!.blob, item.result!.fileName)}
                          className="w-full py-1.5 rounded-lg bg-zinc-900 dark:bg-zinc-800 hover:bg-zinc-800 text-white text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Download className="w-3 h-3" />
                          <span>Download .{item.result.format}</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div
                onClick={() => bulkInputRef.current?.click()}
                className="flex-1 min-h-[200px] border-2 border-dashed border-zinc-200 dark:border-zinc-800 rounded-xl flex flex-col items-center justify-center p-5 text-center cursor-pointer"
              >
                <Layers className="w-8 h-8 text-zinc-400 dark:text-zinc-600 mb-1.5" />
                <p className="text-xs text-zinc-500 max-w-xs">
                  Drop multiple images to strip backgrounds across your batch and export as one ZIP.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===================================================== */}
      {/* TOOL 3: PDF TO IMAGE (SHARED WITH PDF TOOLS)          */}
      {/* ===================================================== */}
      {activeTool === 'pdf-to-image' && (
        <Suspense fallback={<ToolLoadingFallback compact label="Loading PDF to Image…" />}>
          <PdfToImageTool
            onError={setErrorMsg}
            onProgress={setProgress}
            isWorking={isWorking}
            setIsWorking={setIsWorking}
            onSendImageToTool={sendFileToImageTool}
            onTaskComplete={onTaskComplete}
            onPreviewDocument={onPreviewDocument}
          />
        </Suspense>
      )}

      {/* ===================================================== */}
      {/* TOOL 4: IMAGE RESIZE                                  */}
      {/* ===================================================== */}
      {activeTool === 'resize' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5 bg-white dark:bg-[var(--pl-surface)] border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-zinc-900 dark:text-white">
                Image Resizer &amp; Social Presets
              </h2>
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-400 shrink-0">
                <ShieldCheck className="w-3 h-3" />
                <span>Local</span>
              </span>
            </div>

            <input
              ref={resizeInputRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => {
                if (e.target.files) void handleAddResizeFiles(e.target.files);
                e.target.value = '';
              }}
            />

            <div
              onClick={() => resizeInputRef.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                if (e.dataTransfer.files) void handleAddResizeFiles(e.dataTransfer.files);
              }}
              className={`border-2 border-dashed border-zinc-300 dark:border-zinc-700 hover:border-blue-500 bg-zinc-50 dark:bg-zinc-950/70 rounded-xl text-center cursor-pointer transition-colors ${
                resizeFiles.length > 0 ? 'p-3' : 'py-6 px-4 space-y-2'
              }`}
            >
              <Upload className="w-5 h-5 text-blue-600 dark:text-blue-400 mx-auto" />
              <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-200">
                {resizeFiles.length > 0
                  ? `${resizeFiles.length} image(s) selected · Click to add more`
                  : 'Drop 1 or more images to resize'}
              </p>
              {resizeFiles.length === 0 && (
                <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold">
                  Choose Images
                </span>
              )}
              {resizeOrigDims && (
                <p className="text-[11px] text-zinc-500 mt-0.5 font-mono tabular-nums">
                  Source: {resizeOrigDims.w}×{resizeOrigDims.h}px
                </p>
              )}
            </div>

            {/* Graphic Design Presets */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-semibold text-zinc-600 dark:text-zinc-400 uppercase tracking-wider">
                  Quick Designer Canvas Presets
                </label>
                {renderPreviewBtn('resizePreset', handlePreviewResize)}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {[
                  { label: 'IG Square', w: 1080, h: 1080 },
                  { label: 'IG Story', w: 1080, h: 1920 },
                  { label: 'YT Thumb', w: 1280, h: 720 },
                  { label: 'LinkedIn Cover', w: 1584, h: 396 },
                  { label: 'A4 150 DPI', w: 1240, h: 1754 },
                  { label: 'HD 1080p', w: 1920, h: 1080 },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      markDirty('resizePreset');
                      setLockAspect(false);
                      setResizeW(preset.w);
                      setResizeH(preset.h);
                    }}
                    className="p-2 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 hover:border-yellow-400 text-left cursor-pointer"
                  >
                    <span className="block text-[11px] font-bold text-zinc-900 dark:text-white">
                      {preset.label}
                    </span>
                    <span className="block text-[11px] font-mono text-zinc-500 tabular-nums">
                      {preset.w}×{preset.h}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Width / Height Inputs + Lock */}
            <div className="grid grid-cols-11 gap-2 items-end">
              <div className="col-span-5">
                <div className="flex items-center justify-between gap-1 mb-1">
                  <label className="text-xs font-semibold text-zinc-600 dark:text-zinc-400">
                    Width (px)
                  </label>
                  {renderPreviewBtn('resizeW', handlePreviewResize)}
                </div>
                <input
                  type="number"
                  min={1}
                  max={10000}
                  value={resizeW}
                  onChange={(e) => {
                    markDirty('resizeW');
                    handleWidthChange(parseInt(e.target.value, 10) || 1);
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-xs font-mono text-zinc-900 dark:text-white tabular-nums"
                />
              </div>
              <div className="col-span-1 flex justify-center pb-1">
                <button
                  type="button"
                  onClick={() => {
                    markDirty('resizeLock');
                    setLockAspect((v) => !v);
                  }}
                  title={lockAspect ? 'Aspect ratio locked' : 'Aspect ratio unlocked'}
                  className={`p-2 rounded-lg border cursor-pointer ${
                    lockAspect
                      ? 'border-yellow-400 bg-yellow-400/15 text-amber-700 dark:text-yellow-400'
                      : 'border-zinc-200 dark:border-zinc-800 text-zinc-400'
                  }`}
                >
                  {lockAspect ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                </button>
              </div>
              <div className="col-span-5">
                <div className="flex items-center justify-between gap-1 mb-1">
                  <label className="text-xs font-semibold text-zinc-600 dark:text-zinc-400">
                    Height (px)
                  </label>
                  {renderPreviewBtn('resizeH', handlePreviewResize)}
                </div>
                <input
                  type="number"
                  min={1}
                  max={10000}
                  value={resizeH}
                  onChange={(e) => {
                    markDirty('resizeH');
                    handleHeightChange(parseInt(e.target.value, 10) || 1);
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-xs font-mono text-zinc-900 dark:text-white tabular-nums"
                />
              </div>
            </div>

            {resizeOrigDims && (
              <div className="flex items-center gap-2">
                <div className="flex-1 flex gap-1.5">
                  {[0.25, 0.5, 0.75, 1, 1.5, 2].map((mult) => (
                    <button
                      key={mult}
                      type="button"
                      onClick={() => {
                        markDirty('resizeScale');
                        setLockAspect(true);
                        setResizeW(Math.max(1, Math.round(resizeOrigDims.w * mult)));
                        setResizeH(Math.max(1, Math.round(resizeOrigDims.h * mult)));
                      }}
                      className="flex-1 py-1 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 hover:border-yellow-400 text-[11px] font-mono font-semibold text-zinc-700 dark:text-zinc-300 cursor-pointer tabular-nums"
                    >
                      {Math.round(mult * 100)}%
                    </button>
                  ))}
                </div>
                {renderPreviewBtn('resizeScale', handlePreviewResize)}
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="flex items-center justify-between gap-1 mb-1">
                  <label className="text-xs font-semibold text-zinc-600 dark:text-zinc-400">
                    Scaling Fit Mode
                  </label>
                  {renderPreviewBtn('resizeFit', handlePreviewResize)}
                </div>
                <select
                  value={resizeFit}
                  onChange={(e) => {
                    markDirty('resizeFit');
                    setResizeFit(e.target.value as ImageResizeFit);
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-xs text-zinc-900 dark:text-white"
                >
                  <option value="contain">Contain (No Crop)</option>
                  <option value="cover">Cover (Smart Crop)</option>
                  <option value="exact">Exact Stretch</option>
                </select>
              </div>
              <div>
                <div className="flex items-center justify-between gap-1 mb-1">
                  <label className="text-xs font-semibold text-zinc-600 dark:text-zinc-400">
                    Output Format
                  </label>
                  {renderPreviewBtn('resizeFormat', handlePreviewResize)}
                </div>
                <select
                  value={resizeFormat}
                  onChange={(e) => {
                    markDirty('resizeFormat');
                    setResizeFormat(e.target.value as any);
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-xs text-zinc-900 dark:text-white"
                >
                  <option value="original">Keep Original</option>
                  <option value="png">PNG</option>
                  <option value="jpg">JPG</option>
                  <option value="webp">WebP</option>
                </select>
              </div>
            </div>

            {resizeFit === 'contain' && (
              <div className="flex items-center justify-between gap-2 text-xs text-zinc-600 dark:text-zinc-400">
                <span>Contain Padding Matte Color</span>
                <div className="flex items-center gap-2">
                  {renderPreviewBtn('resizePadColor', handlePreviewResize)}
                  <button
                    type="button"
                    onClick={() => {
                      markDirty('resizePadColor');
                      setResizePadColor('transparent');
                    }}
                    className={`px-2 py-1 rounded text-[11px] border cursor-pointer ${
                      resizePadColor === 'transparent'
                        ? 'border-yellow-400 bg-yellow-400/15 font-bold text-amber-700 dark:text-yellow-400'
                        : 'border-zinc-200 dark:border-zinc-800'
                    }`}
                  >
                    Transparent
                  </button>
                  <input
                    type="color"
                    value={resizePadColor === 'transparent' ? '#FFFFFF' : resizePadColor}
                    onChange={(e) => {
                      markDirty('resizePadColor');
                      setResizePadColor(e.target.value);
                    }}
                    className="w-7 h-7 rounded cursor-pointer"
                  />
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={handleRunResize}
              disabled={resizeFiles.length === 0 || isWorking}
              className="w-full py-2.5 px-4 rounded-xl bg-yellow-400 hover:bg-yellow-300 disabled:opacity-45 text-black font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              {isWorking ? <Loader2 className="w-4 h-4 animate-spin" /> : <Maximize2 className="w-4 h-4" />}
              <span>Resize to {resizeW}×{resizeH}</span>
            </button>
          </div>

          <div className="lg:col-span-7 bg-white dark:bg-[var(--pl-surface)] border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-sm font-bold text-zinc-900 dark:text-white">Resized Results</h3>
              {resizeZipBlob && (
                <button
                  type="button"
                  onClick={() => triggerDownload(resizeZipBlob, `resized_${resizeW}x${resizeH}.zip`)}
                  className="px-4 py-2 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-black font-bold text-xs inline-flex items-center gap-2 cursor-pointer"
                >
                  <Archive className="w-3.5 h-3.5" />
                  <span>Download All (.zip)</span>
                </button>
              )}
            </div>

            {resizeResults.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-h-[540px] overflow-y-auto pr-1">
                {resizeResults.map((res) => (
                  <div
                    key={res.id}
                    className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 overflow-hidden"
                  >
                    <div className="aspect-video flex items-center justify-center p-2" style={CHECKERBOARD_STYLE}>
                      <img src={res.dataUrl} alt={res.fileName} className="max-h-full max-w-full object-contain" />
                    </div>
                    <div className="p-3 border-t border-zinc-200 dark:border-zinc-800 space-y-2">
                      <p className="text-xs font-bold text-zinc-900 dark:text-white truncate">{res.fileName}</p>
                      <p className="text-[11px] font-mono text-zinc-500 tabular-nums">
                        {res.originalWidth}×{res.originalHeight} → {res.width}×{res.height} · {formatBytes(res.sizeBytes)}
                      </p>
                      <button
                        type="button"
                        onClick={() => triggerDownload(res.blob, res.fileName)}
                        className="w-full py-1.5 rounded-lg bg-zinc-900 dark:bg-zinc-800 hover:bg-zinc-800 text-white text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Download className="w-3 h-3" />
                        <span>Download .{res.format}</span>
                      </button>
                      {renderImageHandoffBar(res, 'resize')}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div
                onClick={() => resizeInputRef.current?.click()}
                className="flex-1 min-h-[200px] border-2 border-dashed border-zinc-200 dark:border-zinc-800 rounded-xl flex flex-col items-center justify-center p-5 text-center cursor-pointer"
              >
                <Maximize2 className="w-7 h-7 text-zinc-400 dark:text-zinc-600 mb-1.5" />
                <p className="text-xs text-zinc-500 max-w-xs">
                  Upload one or multiple images to resize cleanly in pixels.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===================================================== */}
      {/* TOOL 5: IMAGE FORMAT CONVERTER                        */}
      {/* ===================================================== */}
      {activeTool === 'convert' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5 bg-white dark:bg-[var(--pl-surface)] border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-zinc-900 dark:text-white">
                Image Format Converter
              </h2>
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-400 shrink-0">
                <ShieldCheck className="w-3 h-3" />
                <span>Local</span>
              </span>
            </div>

            <input
              ref={convertInputRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => {
                if (e.target.files) handleAddConvertFiles(e.target.files);
                e.target.value = '';
              }}
            />

            <div
              onClick={() => convertInputRef.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                if (e.dataTransfer.files) handleAddConvertFiles(e.dataTransfer.files);
              }}
              className={`border-2 border-dashed border-zinc-300 dark:border-zinc-700 hover:border-blue-500 bg-zinc-50 dark:bg-zinc-950/70 rounded-xl text-center cursor-pointer transition-colors ${
                convertFiles.length > 0 ? 'p-3' : 'py-6 px-4 space-y-2'
              }`}
            >
              <Upload className="w-5 h-5 text-blue-600 dark:text-blue-400 mx-auto" />
              <p className="text-xs font-semibold text-zinc-900 dark:text-white">
                {convertFiles.length > 0
                  ? `${convertFiles.length} image(s) queued · Click to add more`
                  : 'Drop PNG, JPG, WebP, SVG, or BMP'}
              </p>
              {convertFiles.length === 0 && (
                <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold">
                  Choose Images
                </span>
              )}
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-semibold text-zinc-600 dark:text-zinc-400 uppercase tracking-wider">
                  Target Format
                </label>
                {renderPreviewBtn('convertFormat', handlePreviewConvert)}
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {([
                  { id: 'png', label: 'PNG' },
                  { id: 'jpg', label: 'JPG' },
                  { id: 'webp', label: 'WebP' },
                  { id: 'bmp', label: 'BMP' },
                  { id: 'ico', label: 'ICO' },
                ] as const).map((fmt) => (
                  <button
                    key={fmt.id}
                    type="button"
                    onClick={() => {
                      markDirty('convertFormat');
                      setConvertFormat(fmt.id);
                    }}
                    className={`py-2.5 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                      convertFormat === fmt.id
                        ? 'border-yellow-400 bg-yellow-400 text-black'
                        : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-zinc-700 dark:text-zinc-300'
                    }`}
                  >
                    {fmt.label}
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-zinc-500">
                {convertFormat === 'ico'
                  ? 'Encodes crisp 32×32 + 64×64 multi-resolution Windows & Web Favicon .ico.'
                  : convertFormat === 'bmp'
                  ? 'Uncompressed 24-bit DIB bitmap for CAD & legacy software.'
                  : convertFormat === 'webp'
                  ? 'Best web compression with full alpha transparency.'
                  : convertFormat === 'jpg'
                  ? 'Compact opaque photography format (flattens transparency onto matte color).'
                  : 'Lossless studio master with alpha transparency.'}
              </p>
            </div>

            {(convertFormat === 'jpg' || convertFormat === 'webp') && (
              <div>
                <div className="flex justify-between items-center gap-2 text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                  <span>Encoding Quality ({Math.round(convertQuality * 100)}%)</span>
                  {renderPreviewBtn('convertQuality', handlePreviewConvert)}
                </div>
                <input
                  type="range"
                  min={0.2}
                  max={1}
                  step={0.05}
                  value={convertQuality}
                  onChange={(e) => {
                    markDirty('convertQuality');
                    setConvertQuality(parseFloat(e.target.value));
                  }}
                  className="w-full accent-yellow-400 cursor-pointer"
                />
              </div>
            )}

            {(convertFormat === 'jpg' || convertFormat === 'bmp') && (
              <div className="flex items-center justify-between gap-2 text-xs text-zinc-600 dark:text-zinc-400">
                <span>Transparent Area Matte Fill</span>
                <div className="flex items-center gap-2">
                  {renderPreviewBtn('convertMatte', handlePreviewConvert)}
                  <input
                    type="color"
                    value={convertMatte}
                    onChange={(e) => {
                      markDirty('convertMatte');
                      setConvertMatte(e.target.value);
                    }}
                    className="w-8 h-7 rounded cursor-pointer"
                  />
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={handleRunConvert}
              disabled={convertFiles.length === 0 || isWorking}
              className="w-full py-2.5 px-4 rounded-xl bg-yellow-400 hover:bg-yellow-300 disabled:opacity-45 text-black font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              {isWorking ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
              <span>Convert to {convertFormat.toUpperCase()}</span>
            </button>
          </div>

          <div className="lg:col-span-7 bg-white dark:bg-[var(--pl-surface)] border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-zinc-900 dark:text-white">Converted Files</h3>
              {convertZipBlob && (
                <button
                  type="button"
                  onClick={() => triggerDownload(convertZipBlob, `converted_${convertFormat}.zip`)}
                  className="px-4 py-2 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-black font-bold text-xs inline-flex items-center gap-2 cursor-pointer"
                >
                  <Archive className="w-3.5 h-3.5" />
                  <span>Download All (.zip)</span>
                </button>
              )}
            </div>

            {convertResults.length > 0 ? (
              <div className="space-y-2.5 max-h-[500px] overflow-y-auto pr-1">
                {convertResults.map((res) => (
                  <div
                    key={res.id}
                    className="p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={res.dataUrl}
                          alt={res.fileName}
                          className="w-12 h-12 rounded-lg object-contain border border-zinc-200 dark:border-zinc-800 bg-white shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-zinc-900 dark:text-white truncate">
                            {res.fileName}
                          </p>
                          <p className="text-[11px] font-mono text-zinc-500 tabular-nums">
                            {res.width}×{res.height} · {formatBytes(res.originalSizeBytes)} → {formatBytes(res.sizeBytes)}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => triggerDownload(res.blob, res.fileName)}
                        className="px-3 py-1.5 rounded-lg bg-zinc-900 dark:bg-zinc-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Save</span>
                      </button>
                    </div>
                    {renderImageHandoffBar(res, 'convert')}
                  </div>
                ))}
              </div>
            ) : (
              <div
                onClick={() => convertInputRef.current?.click()}
                className="flex-1 min-h-[200px] border-2 border-dashed border-zinc-200 dark:border-zinc-800 rounded-xl flex flex-col items-center justify-center p-5 text-center cursor-pointer"
              >
                <RefreshCw className="w-7 h-7 text-zinc-400 dark:text-zinc-600 mb-1.5" />
                <p className="text-xs text-zinc-500">Select images on the left to convert formats locally.</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===================================================== */}
      {/* TOOL 6: CROP, ROTATE & FLIP                           */}
      {/* ===================================================== */}
      {activeTool === 'crop' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5 bg-white dark:bg-[var(--pl-surface)] border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-zinc-900 dark:text-white">
                Crop, Rotate &amp; Flip Studio
              </h2>
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-400 shrink-0">
                <ShieldCheck className="w-3 h-3" />
                <span>Local</span>
              </span>
            </div>

            <input
              ref={cropInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleLoadCropFile(f);
                e.target.value = '';
              }}
            />

            {cropFile ? (
              <button
                type="button"
                onClick={() => cropInputRef.current?.click()}
                className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 flex items-center justify-between gap-2 cursor-pointer hover:border-yellow-400 transition-colors"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Upload className="w-4 h-4 text-amber-600 dark:text-yellow-400 shrink-0" />
                  <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-200 truncate">
                    {cropFile.name}
                  </span>
                  <span className="text-[11px] text-zinc-500 font-mono tabular-nums shrink-0">
                    {formatBytes(cropFile.size)}
                  </span>
                </div>
                <span className="text-[11px] font-bold text-amber-700 dark:text-yellow-400 shrink-0">
                  Replace
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => cropInputRef.current?.click()}
                className="w-full py-3.5 px-4 rounded-xl border-2 border-dashed border-zinc-300 dark:border-zinc-700 hover:border-yellow-400 bg-zinc-50 dark:bg-zinc-950 text-xs font-bold text-zinc-900 dark:text-white cursor-pointer flex items-center justify-center gap-2"
              >
                <Upload className="w-4 h-4 text-amber-600 dark:text-yellow-400" />
                <span>Upload Image to Crop &amp; Rotate</span>
              </button>
            )}

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-semibold text-zinc-600 dark:text-zinc-400 uppercase tracking-wider">
                  Orientation &amp; Mirror
                </label>
                {renderPreviewBtn('cropOrient', handlePreviewCrop)}
              </div>
              <div className="grid grid-cols-4 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    markDirty('cropOrient');
                    setCropRotate((r) => (((r + 270) % 360) as 0 | 90 | 180 | 270));
                  }}
                  className="py-2 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer hover:border-yellow-400"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>-90°</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    markDirty('cropOrient');
                    setCropRotate((r) => (((r + 90) % 360) as 0 | 90 | 180 | 270));
                  }}
                  className="py-2 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer hover:border-yellow-400"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                  <span>+90°</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    markDirty('cropOrient');
                    setCropFlipH((v) => !v);
                  }}
                  className={`py-2 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer ${
                    cropFlipH
                      ? 'border-yellow-400 bg-yellow-400 text-black'
                      : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950'
                  }`}
                >
                  <FlipHorizontal className="w-3.5 h-3.5" />
                  <span>Flip H</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    markDirty('cropOrient');
                    setCropFlipV((v) => !v);
                  }}
                  className={`py-2 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer ${
                    cropFlipV
                      ? 'border-yellow-400 bg-yellow-400 text-black'
                      : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950'
                  }`}
                >
                  <FlipVertical className="w-3.5 h-3.5" />
                  <span>Flip V</span>
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-semibold text-zinc-600 dark:text-zinc-400 uppercase tracking-wider">
                  Aspect Ratio Crop Presets
                </label>
                {renderPreviewBtn('cropAspect', handlePreviewCrop)}
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {[
                  { label: 'Full', rw: null, rh: null },
                  { label: '1:1', rw: 1, rh: 1 },
                  { label: '4:5', rw: 4, rh: 5 },
                  { label: '16:9', rw: 16, rh: 9 },
                  { label: '9:16', rw: 9, rh: 16 },
                  { label: '4:3', rw: 4, rh: 3 },
                  { label: '3:2', rw: 3, rh: 2 },
                  { label: '2:1', rw: 2, rh: 1 },
                ].map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => {
                      markDirty('cropAspect');
                      applyCropAspectPreset(p.rw, p.rh);
                    }}
                    className="py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 hover:border-yellow-400 text-xs font-semibold cursor-pointer"
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Sliders for Crop Frame */}
            <div className="grid grid-cols-2 gap-3 text-[11px] font-semibold text-zinc-600 dark:text-zinc-400">
              <div>
                <div className="flex justify-between items-center gap-1 mb-1">
                  <span>Left ({Math.round(cropX * 100)}%)</span>
                  {renderPreviewBtn('cropX', handlePreviewCrop)}
                </div>
                <input
                  type="range"
                  min={0}
                  max={0.85}
                  step={0.01}
                  value={cropX}
                  onChange={(e) => {
                    markDirty('cropX');
                    const v = parseFloat(e.target.value);
                    setCropX(v);
                    if (v + cropW > 1) setCropW(Math.max(0.05, Number((1 - v).toFixed(2))));
                  }}
                  className="w-full accent-yellow-400 cursor-pointer"
                />
              </div>
              <div>
                <div className="flex justify-between items-center gap-1 mb-1">
                  <span>Top ({Math.round(cropY * 100)}%)</span>
                  {renderPreviewBtn('cropY', handlePreviewCrop)}
                </div>
                <input
                  type="range"
                  min={0}
                  max={0.85}
                  step={0.01}
                  value={cropY}
                  onChange={(e) => {
                    markDirty('cropY');
                    const v = parseFloat(e.target.value);
                    setCropY(v);
                    if (v + cropH > 1) setCropH(Math.max(0.05, Number((1 - v).toFixed(2))));
                  }}
                  className="w-full accent-yellow-400 cursor-pointer"
                />
              </div>
              <div>
                <div className="flex justify-between items-center gap-1 mb-1">
                  <span>Width ({Math.round(cropW * 100)}%)</span>
                  {renderPreviewBtn('cropW', handlePreviewCrop)}
                </div>
                <input
                  type="range"
                  min={0.1}
                  max={1 - cropX}
                  step={0.01}
                  value={cropW}
                  onChange={(e) => {
                    markDirty('cropW');
                    setCropW(parseFloat(e.target.value));
                  }}
                  className="w-full accent-yellow-400 cursor-pointer"
                />
              </div>
              <div>
                <div className="flex justify-between items-center gap-1 mb-1">
                  <span>Height ({Math.round(cropH * 100)}%)</span>
                  {renderPreviewBtn('cropH', handlePreviewCrop)}
                </div>
                <input
                  type="range"
                  min={0.1}
                  max={1 - cropY}
                  step={0.01}
                  value={cropH}
                  onChange={(e) => {
                    markDirty('cropH');
                    setCropH(parseFloat(e.target.value));
                  }}
                  className="w-full accent-yellow-400 cursor-pointer"
                />
              </div>
            </div>

            <div className="flex items-center gap-2">
              {(['png', 'jpg', 'webp'] as const).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => {
                    markDirty('cropFmt');
                    setCropFmt(fmt);
                  }}
                  className={`flex-1 py-1.5 rounded-lg border text-xs font-bold uppercase cursor-pointer ${
                    cropFmt === fmt
                      ? 'border-yellow-400 bg-yellow-400 text-black'
                      : 'border-zinc-200 dark:border-zinc-800 text-zinc-500'
                  }`}
                >
                  {fmt}
                </button>
              ))}
              {renderPreviewBtn('cropFmt', handlePreviewCrop)}
            </div>

            <button
              type="button"
              onClick={handleRunCrop}
              disabled={!cropFile || isWorking}
              className="w-full py-2.5 px-4 rounded-xl bg-yellow-400 hover:bg-yellow-300 disabled:opacity-45 text-black font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              {isWorking ? <Loader2 className="w-4 h-4 animate-spin" /> : <Crop className="w-4 h-4" />}
              <span>Apply Crop &amp; Export</span>
            </button>
          </div>

          <div className="lg:col-span-7 bg-white dark:bg-[var(--pl-surface)] border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-zinc-900 dark:text-white">
                {cropResult ? 'Cropped Export Preview' : 'Crop Frame Preview'}
              </h3>
              {cropResult && (
                <button
                  type="button"
                  onClick={() => triggerDownload(cropResult.blob, cropResult.fileName)}
                  className="px-4 py-2 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-black font-bold text-xs inline-flex items-center gap-2 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download ({cropResult.width}×{cropResult.height})</span>
                </button>
              )}
            </div>

            {cropResult ? (
              <div className="space-y-3">
                <div className="h-[340px] rounded-xl border border-zinc-200 dark:border-zinc-800 flex items-center justify-center p-4" style={CHECKERBOARD_STYLE}>
                  <img src={cropResult.dataUrl} alt="Cropped export" className="max-h-full max-w-full object-contain shadow" />
                </div>
                {renderImageHandoffBar(cropResult, 'crop')}
              </div>
            ) : cropOrigUrl ? (
              <div className="h-[380px] rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-950 flex items-center justify-center p-4 overflow-hidden">
                <div className="relative inline-block max-h-full max-w-full">
                  <img
                    src={cropTransformedUrl || cropOrigUrl}
                    alt="Crop frame"
                    className="max-h-[340px] max-w-full object-contain block select-none"
                  />
                  <div
                    style={{
                      left: `${cropX * 100}%`,
                      top: `${cropY * 100}%`,
                      width: `${cropW * 100}%`,
                      height: `${cropH * 100}%`,
                    }}
                    className="absolute border-2 border-yellow-400 shadow-[0_0_0_9999px_rgba(0,0,0,0.48)] pointer-events-none"
                  />
                </div>
              </div>
            ) : (
              <div
                onClick={() => cropInputRef.current?.click()}
                className="flex-1 min-h-[200px] border-2 border-dashed border-zinc-200 dark:border-zinc-800 rounded-xl flex flex-col items-center justify-center p-5 text-center cursor-pointer"
              >
                <Crop className="w-7 h-7 text-zinc-400 dark:text-zinc-600 mb-1.5" />
                <p className="text-xs text-zinc-500">Upload an image to frame crop ratios or rotate/flip.</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===================================================== */}
      {/* TOOL 7: IMAGE COMPRESSOR                              */}
      {/* ===================================================== */}
      {activeTool === 'compress' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5 bg-white dark:bg-[var(--pl-surface)] border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-zinc-900 dark:text-white">
                Web &amp; Print Image Compressor
              </h2>
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-400 shrink-0">
                <ShieldCheck className="w-3 h-3" />
                <span>Local</span>
              </span>
            </div>

            <input
              ref={compInputRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => {
                if (e.target.files) handleAddCompFiles(e.target.files);
                e.target.value = '';
              }}
            />

            <div
              onClick={() => compInputRef.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                if (e.dataTransfer.files) handleAddCompFiles(e.dataTransfer.files);
              }}
              className={`border-2 border-dashed border-zinc-300 dark:border-zinc-700 hover:border-blue-500 bg-zinc-50 dark:bg-zinc-950/70 rounded-xl text-center cursor-pointer transition-colors ${
                compFiles.length > 0 ? 'p-3' : 'py-6 px-4 space-y-2'
              }`}
            >
              <Upload className="w-5 h-5 text-blue-600 dark:text-blue-400 mx-auto" />
              <p className="text-xs font-semibold text-zinc-900 dark:text-white">
                {compFiles.length > 0
                  ? `${compFiles.length} image(s) queued · Click to add more`
                  : 'Drop images to compress'}
              </p>
              {compFiles.length === 0 && (
                <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold">
                  Choose Images
                </span>
              )}
            </div>

            <div className="space-y-3">
              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label className="text-xs font-semibold text-zinc-600 dark:text-zinc-400">
                    Target Encoding
                  </label>
                  {renderPreviewBtn('compFormat', handlePreviewCompress)}
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(['webp', 'jpg', 'png'] as const).map((fmt) => (
                    <button
                      key={fmt}
                      type="button"
                      onClick={() => {
                        markDirty('compFormat');
                        setCompFormat(fmt);
                      }}
                      className={`py-2 rounded-lg border text-xs font-bold uppercase cursor-pointer ${
                        compFormat === fmt
                          ? 'border-yellow-400 bg-yellow-400 text-black'
                          : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-zinc-600 dark:text-zinc-400'
                      }`}
                    >
                      {fmt}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex justify-between items-center gap-2 text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                  <span>Compression Quality ({Math.round(compQuality * 100)}%)</span>
                  {renderPreviewBtn('compQuality', handlePreviewCompress)}
                </div>
                <input
                  type="range"
                  min={0.2}
                  max={0.95}
                  step={0.02}
                  value={compQuality}
                  onChange={(e) => {
                    markDirty('compQuality');
                    setCompQuality(parseFloat(e.target.value));
                  }}
                  className="w-full accent-yellow-400 cursor-pointer"
                />
                <div className="flex justify-between text-[11px] text-zinc-400 mt-1">
                  <span>Smallest Size (20%)</span>
                  <span>Balanced (76%)</span>
                  <span>Sharpest (95%)</span>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label className="text-xs font-semibold text-zinc-600 dark:text-zinc-400">
                    Optional Max Width Cap
                  </label>
                  {renderPreviewBtn('compMaxWidth', handlePreviewCompress)}
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {([
                    { label: 'Original', val: undefined },
                    { label: '1920px', val: 1920 },
                    { label: '1280px', val: 1280 },
                    { label: '800px', val: 800 },
                  ] as const).map((cap) => (
                    <button
                      key={cap.label}
                      type="button"
                      onClick={() => {
                        markDirty('compMaxWidth');
                        setCompMaxWidth(cap.val);
                      }}
                      className={`py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                        compMaxWidth === cap.val
                          ? 'border-yellow-400 bg-yellow-400/15 text-amber-700 dark:text-yellow-400 font-bold'
                          : 'border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400'
                      }`}
                    >
                      {cap.label}
                    </button>
                  ))}
                </div>
              </div>

              {compFiles.length > 0 && (() => {
                const origBytes = compFiles.reduce((acc, f) => acc + f.size, 0);
                const fmtFactor = compFormat === 'webp' ? 0.56 : compFormat === 'jpg' ? 0.68 : 0.92;
                const widthFactor = !compMaxWidth ? 1 : compMaxWidth <= 800 ? 0.45 : compMaxWidth <= 1280 ? 0.65 : 0.85;
                const qFactor = compFormat === 'png' ? 0.95 : 0.35 + ((compQuality - 0.2) / 0.75) * 0.65;
                const estBytes = Math.max(
                  Math.round(origBytes * 0.12),
                  Math.min(origBytes, Math.round(origBytes * fmtFactor * widthFactor * qFactor))
                );
                const estPct = Math.max(4, Math.min(88, Math.round(((origBytes - estBytes) / Math.max(1, origBytes)) * 100)));
                return (
                  <div className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 space-y-2">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-zinc-600 dark:text-zinc-400">
                        Live Approximate Output
                      </span>
                      <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                        {formatBytes(origBytes)} → ~{formatBytes(estBytes)} (~{estPct}% smaller)
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
                      <div
                        className="h-full bg-yellow-400 transition-all duration-150"
                        style={{ width: `${Math.max(12, 100 - estPct)}%` }}
                      />
                    </div>
                  </div>
                );
              })()}
            </div>

            <button
              type="button"
              onClick={handleRunCompress}
              disabled={compFiles.length === 0 || isWorking}
              className="w-full py-2.5 px-4 rounded-xl bg-yellow-400 hover:bg-yellow-300 disabled:opacity-45 text-black font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              {isWorking ? <Loader2 className="w-4 h-4 animate-spin" /> : <Minimize2 className="w-4 h-4" />}
              <span>Compress {compFiles.length || ''} Image(s)</span>
            </button>
          </div>

          <div className="lg:col-span-7 bg-white dark:bg-[var(--pl-surface)] border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-zinc-900 dark:text-white">Compression Savings</h3>
              {compZipBlob && (
                <button
                  type="button"
                  onClick={() => triggerDownload(compZipBlob, `compressed_images.zip`)}
                  className="px-4 py-2 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-black font-bold text-xs inline-flex items-center gap-2 cursor-pointer"
                >
                  <Archive className="w-3.5 h-3.5" />
                  <span>Download All (.zip)</span>
                </button>
              )}
            </div>

            {compResults.length > 0 ? (
              <div className="space-y-2.5 max-h-[500px] overflow-y-auto pr-1">
                {compResults.map((res) => {
                  const pctSaved = Math.round(
                    ((res.originalSizeBytes - res.sizeBytes) / Math.max(1, res.originalSizeBytes)) * 100
                  );
                  return (
                    <div
                      key={res.id}
                      className="p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <img
                            src={res.dataUrl}
                            alt={res.fileName}
                            className="w-12 h-12 rounded-lg object-cover border border-zinc-200 dark:border-zinc-800 shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-zinc-900 dark:text-white truncate">
                              {res.fileName}
                            </p>
                            <p className="text-[11px] font-mono text-zinc-500 tabular-nums">
                              {formatBytes(res.originalSizeBytes)} → {formatBytes(res.sizeBytes)} ·{' '}
                              <span className={pctSaved > 0 ? 'text-emerald-600 dark:text-emerald-400 font-bold' : ''}>
                                {pctSaved >= 0 ? `${pctSaved}% smaller` : 'Encoded'}
                              </span>
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => triggerDownload(res.blob, res.fileName)}
                          className="px-3 py-1.5 rounded-lg bg-zinc-900 dark:bg-zinc-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Save</span>
                        </button>
                      </div>
                      {renderImageHandoffBar(res, 'compress')}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div
                onClick={() => compInputRef.current?.click()}
                className="flex-1 min-h-[200px] border-2 border-dashed border-zinc-200 dark:border-zinc-800 rounded-xl flex flex-col items-center justify-center p-5 text-center cursor-pointer"
              >
                <Minimize2 className="w-7 h-7 text-zinc-400 dark:text-zinc-600 mb-1.5" />
                <p className="text-xs text-zinc-500">Drop images to compare compressed byte savings.</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===================================================== */}
      {/* TOOL 8: FILTERS & COLOR PALETTE EXTRACTOR             */}
      {/* ===================================================== */}
      {activeTool === 'filters' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5 bg-white dark:bg-[var(--pl-surface)] border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-zinc-900 dark:text-white">
                Color Grading &amp; Palette Extractor
              </h2>
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-400 shrink-0">
                <ShieldCheck className="w-3 h-3" />
                <span>Local</span>
              </span>
            </div>

            <input
              ref={filterInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleLoadFilterFile(f);
                e.target.value = '';
              }}
            />

            {filterFile ? (
              <button
                type="button"
                onClick={() => filterInputRef.current?.click()}
                className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 flex items-center justify-between gap-2 cursor-pointer hover:border-yellow-400 transition-colors"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Upload className="w-4 h-4 text-amber-600 dark:text-yellow-400 shrink-0" />
                  <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-200 truncate">
                    {filterFile.name}
                  </span>
                  <span className="text-[11px] text-zinc-500 font-mono tabular-nums shrink-0">
                    {formatBytes(filterFile.size)}
                  </span>
                </div>
                <span className="text-[11px] font-bold text-amber-700 dark:text-yellow-400 shrink-0">
                  Replace
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => filterInputRef.current?.click()}
                className="w-full py-3.5 px-4 rounded-xl border-2 border-dashed border-zinc-300 dark:border-zinc-700 hover:border-yellow-400 bg-zinc-50 dark:bg-zinc-950 text-xs font-bold text-zinc-900 dark:text-white cursor-pointer flex items-center justify-center gap-2"
              >
                <Upload className="w-4 h-4 text-amber-600 dark:text-yellow-400" />
                <span>Upload Image to Grade &amp; Extract Colors</span>
              </button>
            )}

            {/* Categorized Quick Presets (Professional / Minimalist / Creative) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-bold text-zinc-600 dark:text-zinc-400 uppercase tracking-wider">
                    Image Presets
                  </span>
                  {renderPreviewBtn('filterPreset', handlePreviewFilters)}
                </div>
                <div
                  role="tablist"
                  aria-label="Filter image presets by style"
                  className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-zinc-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800"
                >
                  {(['All', 'Professional', 'Minimalist', 'Creative'] as const).map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      role="tab"
                      aria-selected={filterPresetTab === tab}
                      onClick={() => setFilterPresetTab(tab)}
                      className={`px-2 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                        filterPresetTab === tab
                          ? 'bg-zinc-900 dark:bg-yellow-400 text-white dark:text-black'
                          : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
                      }`}
                    >
                      {tab}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {([
                  { label: 'Reset', style: 'Minimalist', val: DEFAULT_IMAGE_FILTERS },
                  {
                    label: 'Crisp Studio',
                    style: 'Professional',
                    val: { ...DEFAULT_IMAGE_FILTERS, contrast: 112, brightness: 103, saturate: 112, sharpen: true },
                  },
                  {
                    label: 'Vivid Punch',
                    style: 'Professional',
                    val: { ...DEFAULT_IMAGE_FILTERS, contrast: 118, saturate: 138, sharpen: true },
                  },
                  {
                    label: 'Editorial Clean',
                    style: 'Professional',
                    val: { ...DEFAULT_IMAGE_FILTERS, contrast: 110, saturate: 96, brightness: 102, sharpen: true },
                  },
                  {
                    label: 'Crisp Matte',
                    style: 'Minimalist',
                    val: { ...DEFAULT_IMAGE_FILTERS, contrast: 92, brightness: 106, saturate: 88 },
                  },
                  {
                    label: 'Editorial B&W',
                    style: 'Minimalist',
                    val: { ...DEFAULT_IMAGE_FILTERS, grayscale: 100, contrast: 125, sharpen: true },
                  },
                  {
                    label: 'Warm Film',
                    style: 'Creative',
                    val: { ...DEFAULT_IMAGE_FILTERS, sepia: 32, contrast: 108, brightness: 104 },
                  },
                  {
                    label: 'Cool Cyan',
                    style: 'Creative',
                    val: { ...DEFAULT_IMAGE_FILTERS, hueRotate: -16, contrast: 114, saturate: 118 },
                  },
                  {
                    label: 'Noir Drama',
                    style: 'Creative',
                    val: { ...DEFAULT_IMAGE_FILTERS, grayscale: 100, contrast: 148, brightness: 94 },
                  },
                ] as const)
                  .filter((p) => filterPresetTab === 'All' || p.style === filterPresetTab)
                  .map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => {
                        markDirty('filterPreset');
                        setFilters(preset.val);
                        setActiveQuickPreset(preset.label);
                      }}
                      className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer transition-colors ${
                        activeQuickPreset === preset.label
                          ? 'border-yellow-400 bg-yellow-400/15 text-zinc-950 dark:text-yellow-300 font-bold'
                          : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 hover:border-yellow-400'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
              </div>
            </div>

            {/* Adjustment Sliders */}
            <div className="space-y-2.5 text-[11px] font-semibold text-zinc-600 dark:text-zinc-400">
              {([
                { key: 'brightness', label: 'Brightness', min: 50, max: 170, unit: '%' },
                { key: 'contrast', label: 'Contrast', min: 50, max: 180, unit: '%' },
                { key: 'saturate', label: 'Saturation', min: 0, max: 200, unit: '%' },
                { key: 'hueRotate', label: 'Hue Shift', min: -180, max: 180, unit: '°' },
                { key: 'grayscale', label: 'Grayscale', min: 0, max: 100, unit: '%' },
                { key: 'sepia', label: 'Warm Sepia', min: 0, max: 100, unit: '%' },
                { key: 'blur', label: 'Soft Blur', min: 0, max: 10, unit: 'px' },
              ] as const).map((ctrl) => (
                <div key={ctrl.key}>
                  <div className="flex justify-between items-center gap-2 mb-0.5">
                    <span>
                      {ctrl.label} ({filters[ctrl.key]}{ctrl.unit})
                    </span>
                    {renderPreviewBtn(`filter_${ctrl.key}`, handlePreviewFilters)}
                  </div>
                  <input
                    type="range"
                    min={ctrl.min}
                    max={ctrl.max}
                    value={filters[ctrl.key]}
                    onChange={(e) => {
                      markDirty(`filter_${ctrl.key}`);
                      setFilters((prev) => ({
                        ...prev,
                        [ctrl.key]: parseInt(e.target.value, 10),
                      }));
                    }}
                    className="w-full accent-yellow-400 cursor-pointer"
                  />
                </div>
              ))}

              <div className="flex items-center justify-between gap-2 pt-1">
                <label className="flex items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={filters.sharpen}
                    onChange={(e) => {
                      markDirty('filterSharpen');
                      setFilters((p) => ({ ...p, sharpen: e.target.checked }));
                    }}
                    className="accent-yellow-400"
                  />
                  <span>Apply Crisp Unsharp Convolution</span>
                </label>
                {renderPreviewBtn('filterSharpen', handlePreviewFilters)}
              </div>
            </div>

            <div className="flex items-center gap-2">
              {(['png', 'jpg', 'webp'] as const).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => {
                    markDirty('filterFormat');
                    setFilterFormat(fmt);
                  }}
                  className={`flex-1 py-1.5 rounded-lg border text-xs font-bold uppercase cursor-pointer ${
                    filterFormat === fmt
                      ? 'border-yellow-400 bg-yellow-400 text-black'
                      : 'border-zinc-200 dark:border-zinc-800 text-zinc-500'
                  }`}
                >
                  {fmt}
                </button>
              ))}
              {renderPreviewBtn('filterFormat', handlePreviewFilters)}
            </div>

            <button
              type="button"
              onClick={handleRunFilters}
              disabled={!filterFile || isWorking}
              className="w-full py-2.5 px-4 rounded-xl bg-yellow-400 hover:bg-yellow-300 disabled:opacity-45 text-black font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              {isWorking ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sliders className="w-4 h-4" />}
              <span>Render Graded Image</span>
            </button>
          </div>

          <div className="lg:col-span-7 bg-white dark:bg-[var(--pl-surface)] border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-zinc-900 dark:text-white">
                Live Color Grade &amp; Swatches
              </h3>
              {filterResult && (
                <button
                  type="button"
                  onClick={() => triggerDownload(filterResult.blob, filterResult.fileName)}
                  className="px-4 py-2 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-black font-bold text-xs inline-flex items-center gap-2 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download .{filterResult.format}</span>
                </button>
              )}
            </div>

            {filterPreviewUrl ? (
              <>
                <div className="h-[340px] rounded-xl border border-zinc-200 dark:border-zinc-800 flex items-center justify-center p-4" style={CHECKERBOARD_STYLE}>
                  <img
                    src={filterResult ? filterResult.dataUrl : filterPreviewUrl}
                    alt="Graded preview"
                    style={
                      filterResult
                        ? undefined
                        : {
                            filter: `brightness(${filters.brightness}%) contrast(${filters.contrast}%) saturate(${filters.saturate}%) hue-rotate(${filters.hueRotate}deg) blur(${filters.blur}px) grayscale(${filters.grayscale}%) sepia(${filters.sepia}%)`,
                          }
                    }
                    className="max-h-full max-w-full object-contain shadow"
                  />
                </div>

                {filterResult && (
                  <div className="space-y-2">
                    <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-500/35 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>Rendered full-resolution graded asset ({formatBytes(filterResult.sizeBytes)}).</span>
                    </div>
                    {renderImageHandoffBar(filterResult, 'filters')}
                  </div>
                )}

                {paletteSwatches.length > 0 && (
                  <div className="space-y-2 pt-2 border-t border-zinc-200 dark:border-zinc-800">
                    <p className="text-xs font-bold text-zinc-900 dark:text-white">
                      Extracted Dominant Color Palette (Click to Copy Hex)
                    </p>
                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                      {paletteSwatches.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(hex);
                            setCopiedHex(hex);
                            setTimeout(() => setCopiedHex(null), 1600);
                          }}
                          className="rounded-xl border border-zinc-200 dark:border-zinc-800 overflow-hidden bg-zinc-50 dark:bg-zinc-950 hover:border-yellow-400 cursor-pointer text-left"
                        >
                          <div className="h-10 w-full" style={{ backgroundColor: hex }} />
                          <div className="px-2 py-1.5 flex items-center justify-between text-[11px] font-mono text-zinc-800 dark:text-zinc-200">
                            <span>{hex}</span>
                            {copiedHex === hex ? (
                              <Check className="w-3 h-3 text-emerald-500" />
                            ) : (
                              <Copy className="w-3 h-3 text-zinc-400" />
                            )}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div
                onClick={() => filterInputRef.current?.click()}
                className="flex-1 min-h-[200px] border-2 border-dashed border-zinc-200 dark:border-zinc-800 rounded-xl flex flex-col items-center justify-center p-5 text-center cursor-pointer"
              >
                <Sliders className="w-7 h-7 text-zinc-400 dark:text-zinc-600 mb-1.5" />
                <p className="text-xs text-zinc-500">
                  Upload an image to adjust tone and extract hex palette swatches.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===================================================== */}
      {/* 9-11. DAILY ROUTINE TOOLS (WATERMARK REMOVER, BLUR/REDACT, PHOTO GRID) */}
      {/* ===================================================== */}
      {(activeTool === 'watermark-remove' ||
        activeTool === 'blur-redact' ||
        activeTool === 'grid-collage') && (
        <Suspense fallback={<ToolLoadingFallback compact label="Loading image tool…" />}>
          <ImageRoutineTools
            mode={activeTool}
            onError={setErrorMsg}
            onProgress={setProgress}
            isWorking={isWorking}
            setIsWorking={setIsWorking}
            onTaskComplete={onTaskComplete}
            onSendResultToTool={sendResultToTool}
            onPreviewDocument={onPreviewDocument}
          />
        </Suspense>
      )}

      {/* ===================================================== */}
      {/* 12. PHOTO BATCH STUDIO (PRESETS, ADJUST, MARKS, ZIP)  */}
      {/* ===================================================== */}
      {activeTool === 'photo-batch' && (
        <Suspense fallback={<ToolLoadingFallback compact label="Loading Photo Batch Studio…" />}>
          <PhotoBatchStudio
            userEmail={userEmail}
            onUseAsCoverLogo={onUseAsCoverLogo}
            onTaskComplete={onTaskComplete}
            onPreviewDocument={onPreviewDocument}
          />
        </Suspense>
      )}

      {/* ===================================================== */}
      {/* 12B. PASSPORT PHOTO MAKER (5-STEP ON-DEVICE WIZARD)   */}
      {/* ===================================================== */}
      {activeTool === 'passport-photo' && (
        <Suspense fallback={<ToolLoadingFallback compact label="Loading Passport Photo Maker…" />}>
          <PassportPhotoMakerTool onTaskComplete={onTaskComplete} />
        </Suspense>
      )}

      {/* ===================================================== */}
      {/* 13. VECTOR & PICTURE QUALITY ENHANCER (UPSCALE/CRISP) */}
      {/* ===================================================== */}
      {activeTool === 'quality-enhance' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5 bg-white dark:bg-[var(--pl-surface)] border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-zinc-900 dark:text-white flex items-center gap-1.5">
                <Wand2 className="w-4 h-4 text-amber-600 dark:text-yellow-400" />
                <span>Vector &amp; Picture Quality Enhancer</span>
              </h2>
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-400 shrink-0">
                <ShieldCheck className="w-3 h-3" />
                <span>Local</span>
              </span>
            </div>

            <input
              ref={enhanceInputRef}
              type="file"
              accept="image/*,.svg"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleLoadEnhFile(f);
                e.target.value = '';
              }}
            />

            {enhFile ? (
              <button
                type="button"
                onClick={() => enhanceInputRef.current?.click()}
                className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 flex items-center justify-between gap-2 cursor-pointer hover:border-yellow-400 transition-colors"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Upload className="w-4 h-4 text-amber-600 dark:text-yellow-400 shrink-0" />
                  <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-200 truncate">
                    {enhFile.name}
                  </span>
                  <span className="text-[11px] text-zinc-500 font-mono tabular-nums shrink-0">
                    {formatBytes(enhFile.size)}
                  </span>
                </div>
                <span className="text-[11px] font-bold text-amber-700 dark:text-yellow-400 shrink-0">
                  Replace
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => enhanceInputRef.current?.click()}
                className="w-full py-3.5 px-4 rounded-xl border-2 border-dashed border-zinc-300 dark:border-zinc-700 hover:border-yellow-400 bg-zinc-50 dark:bg-zinc-950 text-xs font-bold text-zinc-900 dark:text-white cursor-pointer flex items-center justify-center gap-2"
              >
                <Upload className="w-4 h-4 text-amber-600 dark:text-yellow-400" />
                <span>Upload Vector (.svg/.png) or Picture</span>
              </button>
            )}

            <div className="space-y-3 text-xs">
              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label className="font-semibold text-zinc-700 dark:text-zinc-300">
                    Enhancement Profile
                  </label>
                  {renderPreviewBtn('enhMode', handlePreviewEnhanceQuality)}
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { id: 'vector-sharp' as ImageEnhanceMode, label: 'Vector & Logo', hint: 'Crisp lines & curves' },
                    { id: 'photo-clarity' as ImageEnhanceMode, label: 'Photo HD', hint: 'Natural skin & depth' },
                    { id: 'document-crisp' as ImageEnhanceMode, label: 'Text & Scan', hint: 'Sharp ink & white bg' },
                  ].map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        markDirty('enhMode');
                        setEnhMode(m.id);
                      }}
                      className={`p-2 rounded-xl border text-left cursor-pointer transition-colors ${
                        enhMode === m.id
                          ? 'border-yellow-400 bg-yellow-400/15 text-zinc-950 dark:text-yellow-300 font-bold'
                          : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-zinc-600 dark:text-zinc-400'
                      }`}
                    >
                      <span className="block text-[11px] font-bold">{m.label}</span>
                      <span className="block text-[9.5px] opacity-75">{m.hint}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label className="font-semibold text-zinc-700 dark:text-zinc-300">
                    HD Upscale Resolution
                  </label>
                  {renderPreviewBtn('enhScale', handlePreviewEnhanceQuality)}
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {([
                    { val: 1, label: '1× Crisp Polish' },
                    { val: 2, label: '2× HD Upscale' },
                    { val: 4, label: '4× Ultra HD' },
                  ] as const).map((sc) => (
                    <button
                      key={sc.val}
                      type="button"
                      onClick={() => {
                        markDirty('enhScale');
                        setEnhScale(sc.val);
                      }}
                      className={`py-2 px-2 rounded-lg border text-[11px] font-bold cursor-pointer ${
                        enhScale === sc.val
                          ? 'border-yellow-400 bg-yellow-400 text-black'
                          : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-zinc-600 dark:text-zinc-400'
                      }`}
                    >
                      {sc.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2.5 text-[11px] font-semibold text-zinc-600 dark:text-zinc-400">
                <div>
                  <div className="flex justify-between items-center gap-2 mb-0.5">
                    <span>Edge Crispness / Sharpen ({enhSharpness}%)</span>
                    {renderPreviewBtn('enhSharpness', handlePreviewEnhanceQuality)}
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={enhSharpness}
                    onChange={(e) => {
                      markDirty('enhSharpness');
                      setEnhSharpness(Number(e.target.value));
                    }}
                    className="w-full accent-yellow-400 cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex justify-between items-center gap-2 mb-0.5">
                    <span>Midtone Clarity &amp; Contrast ({enhClarity}%)</span>
                    {renderPreviewBtn('enhClarity', handlePreviewEnhanceQuality)}
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={enhClarity}
                    onChange={(e) => {
                      markDirty('enhClarity');
                      setEnhClarity(Number(e.target.value));
                    }}
                    className="w-full accent-yellow-400 cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex justify-between items-center gap-2 mb-0.5">
                    <span>JPEG Artifact &amp; Grain Clean ({enhDenoise}%)</span>
                    {renderPreviewBtn('enhDenoise', handlePreviewEnhanceQuality)}
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={enhDenoise}
                    onChange={(e) => {
                      markDirty('enhDenoise');
                      setEnhDenoise(Number(e.target.value));
                    }}
                    className="w-full accent-yellow-400 cursor-pointer"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2">
                {(['png', 'jpg', 'webp'] as const).map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => {
                      markDirty('enhFormat');
                      setEnhFormat(fmt);
                    }}
                    className={`flex-1 py-1.5 rounded-lg border text-xs font-bold uppercase cursor-pointer ${
                      enhFormat === fmt
                        ? 'border-yellow-400 bg-yellow-400 text-black'
                        : 'border-zinc-200 dark:border-zinc-800 text-zinc-500'
                    }`}
                  >
                    {fmt}
                  </button>
                ))}
                {renderPreviewBtn('enhFormat', handlePreviewEnhanceQuality)}
              </div>
            </div>

            <button
              type="button"
              disabled={!enhFile || isWorking}
              onClick={handleRunEnhanceQuality}
              className="w-full py-2.5 px-4 rounded-xl bg-yellow-400 hover:bg-yellow-300 disabled:opacity-45 text-black font-extrabold text-xs flex items-center justify-center gap-2 cursor-pointer"
            >
              {isWorking ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              <span>Enhance Quality ({enhScale}×)</span>
            </button>
          </div>

          <div className="lg:col-span-7 bg-white dark:bg-[var(--pl-surface)] border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-zinc-900 dark:text-white">
                  Before / After HD Comparison
                </h3>
                {enhResult && (
                  <p className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400 tabular-nums">
                    {enhResult.originalWidth}×{enhResult.originalHeight}px → {enhResult.width}×{enhResult.height}px ·{' '}
                    {formatBytes(enhResult.sizeBytes)}
                  </p>
                )}
              </div>

              {enhResult && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => triggerDownload(enhResult.blob, enhResult.fileName)}
                    className="px-3.5 py-2 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-black font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download .{enhResult.format}</span>
                  </button>
                  {onUseAsCoverLogo && (
                    <button
                      type="button"
                      onClick={() => onUseAsCoverLogo(enhResult.dataUrl)}
                      className="px-3 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-zinc-900 dark:text-white font-bold text-xs cursor-pointer"
                    >
                      Use as Cover Logo
                    </button>
                  )}
                </div>
              )}
            </div>

            {enhPreviewUrl ? (
              <div className="space-y-3">
                <div
                  className="relative h-[380px] rounded-xl border border-zinc-200 dark:border-zinc-800 overflow-hidden flex items-center justify-center p-4"
                  style={CHECKERBOARD_STYLE}
                >
                  {enhResult ? (
                    <>
                      <img
                        src={enhResult.dataUrl}
                        alt="Enhanced preview"
                        className="max-h-full max-w-full object-contain select-none"
                      />
                      <div
                        className="absolute inset-0 overflow-hidden flex items-center justify-center p-4 pointer-events-none"
                        style={{ clipPath: `inset(0 ${100 - enhCompareSplit}% 0 0)` }}
                      >
                        <img
                          src={enhPreviewUrl}
                          alt="Original preview"
                          className="max-h-full max-w-full object-contain select-none"
                        />
                      </div>
                      <div
                        className="absolute inset-y-0 w-0.5 bg-blue-500 shadow-[0_0_8px_rgba(59,130,246,0.9)] pointer-events-none"
                        style={{ left: `${enhCompareSplit}%` }}
                      />
                      <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded bg-black/70 text-white text-[11px] font-bold">
                        Before
                      </span>
                      <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded bg-blue-600 text-white text-[11px] font-extrabold">
                        After ({enhScale}× HD)
                      </span>
                    </>
                  ) : (
                    <img
                      src={enhPreviewUrl}
                      alt="Uploaded graphic preview"
                      className="max-h-full max-w-full object-contain"
                    />
                  )}
                </div>

                {enhResult && (
                  <div className="space-y-2.5">
                    <div className="flex items-center gap-3 text-xs">
                      <span className="font-semibold text-zinc-600 dark:text-zinc-400 whitespace-nowrap">
                        Split Slider
                      </span>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={enhCompareSplit}
                        onChange={(e) => setEnhCompareSplit(Number(e.target.value))}
                        className="w-full accent-yellow-400 cursor-pointer"
                      />
                    </div>
                    {renderImageHandoffBar(enhResult, 'quality-enhance')}
                  </div>
                )}
              </div>
            ) : (
              <div
                onClick={() => enhanceInputRef.current?.click()}
                className="flex-1 min-h-[200px] border-2 border-dashed border-zinc-200 dark:border-zinc-800 rounded-xl flex flex-col items-center justify-center p-5 text-center cursor-pointer"
              >
                <Wand2 className="w-7 h-7 text-zinc-400 dark:text-zinc-600 mb-1.5" />
                <p className="text-xs text-zinc-500">
                  Upload any logo, vector badge, or photo to upscale 2x/4x cleanly.
                </p>
              </div>
            )}
          </div>
        </div>
      )}
      </div>
    </div>
  );
};
