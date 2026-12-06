import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { validateUploadedFile } from '../services/fileValidation';
import {
  CheckCircle2,
  Clock,
  Crop,
  Download,
  Eraser,
  Film,
  Gauge,
  Image as ImageIcon,
  Loader2,
  Maximize2,
  Minimize2,
  Move,
  Pause,
  Play,
  RotateCcw,
  Scissors,
  ShieldCheck,
  Sliders,
  Sparkles,
  Square,
  Stamp,
  Type,
  Upload,
  Volume2,
  VolumeX,
  Wand2,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { removeImageBackground } from '../services/imageToolkit';
import {
  DEFAULT_VIDEO_ENHANCE,
  VideoAspectPreset,
  VideoEnhanceSettings,
  VideoExportResult,
  VideoMetadata,
  VideoQualityTier,
  VideoWatermarkPosition,
  VideoWatermarkSettings,
  buildEnhanceCanvasFilter,
  computeOutputDimensions,
  computeTargetBitrate,
  exportProcessedVideo,
  isVideoFile,
  probeVideoMetadata,
} from '../services/videoToolkit';
import { ReadyDownloadPayload } from './RobotDownloadPopup';
import { PreviewTarget } from './DocumentPreviewModal';
import { FieldPreviewButton } from './FieldPreviewButton';

export type VideoSubTool =
  | 'video-watermark'
  | 'video-enhance'
  | 'video-trim'
  | 'video-compress';

interface VideoStudioToolsProps {
  activeTool: VideoSubTool;
  onToolChange: (tool: VideoSubTool) => void;
  onTaskComplete?: (info: {
    headline: string;
    subtext: string;
    statusLabel?: string;
    downloadFile?: ReadyDownloadPayload;
  }) => void;
  onPreviewDocument?: (target: PreviewTarget) => void;
}

const CHECKERBOARD_STYLE: React.CSSProperties = {
  backgroundImage:
    'linear-gradient(45deg, #d4d4d8 25%, transparent 25%), linear-gradient(-45deg, #d4d4d8 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #d4d4d8 75%), linear-gradient(-45deg, transparent 75%, #d4d4d8 75%)',
  backgroundSize: '14px 14px',
  backgroundPosition: '0 0, 0 7px, 7px -7px, -7px 0px',
  backgroundColor: '#f4f4f5',
};

const ENHANCE_PRESETS: Array<{
  id: VideoEnhanceSettings['presetName'];
  label: string;
  desc: string;
  values: Partial<VideoEnhanceSettings>;
}> = [
  {
    id: 'hd-cinema',
    label: 'HD Cinema',
    desc: 'Crisp micro-detail, balanced film contrast & rich color.',
    values: { clarity: 40, contrast: 108, brightness: 102, vibrance: 114, denoise: 12, warmth: 3 },
  },
  {
    id: 'crisp-detail',
    label: 'Ultra Crisp',
    desc: 'Maximum edge sharpening for screen recordings & text.',
    values: { clarity: 72, contrast: 112, brightness: 101, vibrance: 106, denoise: 5, warmth: 0 },
  },
  {
    id: 'hdr-pop',
    label: 'HDR Vivid',
    desc: 'Punches dynamic range & natural vibrance without clipping.',
    values: { clarity: 46, contrast: 116, brightness: 105, vibrance: 128, denoise: 10, warmth: 4 },
  },
  {
    id: 'denoise-clean',
    label: 'Denoise Clean',
    desc: 'Softens low-light grain while keeping subject edges intact.',
    values: { clarity: 24, contrast: 105, brightness: 104, vibrance: 108, denoise: 58, warmth: 2 },
  },
];

function formatTime(sec: number): string {
  const s = Math.max(0, sec);
  const mins = Math.floor(s / 60);
  const rem = (s % 60).toFixed(1).padStart(4, '0');
  return `${mins}:${rem}`;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const VideoStudioTools: React.FC<VideoStudioToolsProps> = ({
  activeTool,
  onTaskComplete,
  onPreviewDocument,
}) => {
  const previewSharpenId = useId().replace(/:/g, '');
  const videoInputRef = useRef<HTMLInputElement>(null);
  const wmInputRef = useRef<HTMLInputElement>(null);
  const liveVideoRef = useRef<HTMLVideoElement>(null);
  const previewStageRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const [dirtyFields, setDirtyFields] = useState<Record<string, boolean>>({});

  // Persistent source video across all 4 video sub-tools
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [meta, setMeta] = useState<VideoMetadata | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);

  // Watermark Picture + First Checkbox BG Remover state
  const [removeWmBg, setRemoveWmBg] = useState(true);
  const [wmBgTolerance, setWmBgTolerance] = useState(28);
  const [wmOrigFile, setWmOrigFile] = useState<File | null>(null);
  const [wmOrigUrl, setWmOrigUrl] = useState<string | null>(null);
  const [wmCutoutUrl, setWmCutoutUrl] = useState<string | null>(null);
  const [wmBgWorking, setWmBgWorking] = useState(false);
  const [wmImageEl, setWmImageEl] = useState<HTMLImageElement | null>(null);

  const [wmEnabled, setWmEnabled] = useState(true);
  const [wmKind, setWmKind] = useState<'image' | 'text' | 'both'>('image');
  const [wmText, setWmText] = useState('@PaperLinkStudio');
  const [wmTextColor, setWmTextColor] = useState('#FFFFFF');
  const [wmScalePct, setWmScalePct] = useState(18);
  const [wmFontSizePct, setWmFontSizePct] = useState(5);
  const [wmOpacity, setWmOpacity] = useState(0.88);
  const [wmRotationDeg, setWmRotationDeg] = useState(0);
  const [wmMarginPct, setWmMarginPct] = useState(4);
  const [wmPosition, setWmPosition] = useState<VideoWatermarkPosition>('bottom-right');
  const [wmCustomX, setWmCustomX] = useState(0.82);
  const [wmCustomY, setWmCustomY] = useState(0.82);
  const [wmTile, setWmTile] = useState(false);
  const [isDraggingWm, setIsDraggingWm] = useState(false);
  const [showWmDragTip, setShowWmDragTip] = useState(true);
  const wmOverlayRef = useRef<HTMLDivElement>(null);
  const wmDragOffsetRef = useRef<{ dx: number; dy: number }>({ dx: 0, dy: 0 });

  // Quality Enhancer state
  const [enhance, setEnhance] = useState<VideoEnhanceSettings>(DEFAULT_VIDEO_ENHANCE);
  const [compareSplit, setCompareSplit] = useState(52);
  const [showCompareOverlay, setShowCompareOverlay] = useState(true);

  // Trim / Crop / Speed & Output Quality state
  const [trimStart, setTrimStart] = useState(0);
  const [trimEnd, setTrimEnd] = useState(0);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [aspectRatio, setAspectRatio] = useState<VideoAspectPreset>('original');
  const [qualityTier, setQualityTier] = useState<VideoQualityTier>('master');
  const [targetHeight, setTargetHeight] = useState<'original' | 1080 | 720 | 2160>('original');
  const [muteAudio, setMuteAudio] = useState(false);

  // Render pipeline state
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState<{ percent: number; status: string } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [exportResult, setExportResult] = useState<VideoExportResult | null>(null);

  // Active watermark URL respects the "Remove background from watermark picture" checkbox immediately!
  const activeWatermarkUrl = useMemo(() => {
    if (!wmOrigUrl) return null;
    if (removeWmBg && wmCutoutUrl) return wmCutoutUrl;
    return wmOrigUrl;
  }, [wmOrigUrl, wmCutoutUrl, removeWmBg]);

  // Decode active watermark URL into an HTMLImageElement for instant canvas compositing
  useEffect(() => {
    if (!activeWatermarkUrl) {
      setWmImageEl(null);
      return;
    }
    let cancelled = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (!cancelled) setWmImageEl(img);
    };
    img.src = activeWatermarkUrl;
    return () => {
      cancelled = true;
    };
  }, [activeWatermarkUrl]);

  // Run background removal cleanly whenever a watermark picture is loaded OR tolerance / checkbox changes
  useEffect(() => {
    if (!wmOrigFile || !removeWmBg) return;
    let cancelled = false;
    setWmBgWorking(true);
    removeImageBackground(wmOrigFile, {
      engine: 'ai',
      tolerance: wmBgTolerance,
      feather: 2,
      despill: true,
      fillMode: 'transparent',
      outputFormat: 'png',
    })
      .then((res) => {
        if (!cancelled) {
          setWmCutoutUrl(res.dataUrl);
        }
      })
      .catch(() => {
        // Silently keep original if cutout fails on unusual format
      })
      .finally(() => {
        if (!cancelled) setWmBgWorking(false);
      });
    return () => {
      cancelled = true;
    };
  }, [wmOrigFile, removeWmBg, wmBgTolerance]);

  // Sync live video speed
  useEffect(() => {
    if (liveVideoRef.current) {
      liveVideoRef.current.playbackRate = playbackSpeed;
    }
  }, [playbackSpeed, videoUrl]);

  // Cleanup URLs on unmount
  useEffect(() => {
    return () => {
      if (videoUrl) URL.revokeObjectURL(videoUrl);
      if (wmOrigUrl) URL.revokeObjectURL(wmOrigUrl);
      if (exportResult?.url) URL.revokeObjectURL(exportResult.url);
    };
  }, []);

  const handleLoadVideoFile = async (file: File) => {
    setErrorMsg(null);
    const check = await validateUploadedFile(file, ['video']);
    if (!check.ok || !isVideoFile(file)) {
      setErrorMsg(check.error || `"${file.name}" is not a supported video file (MP4, WebM, MOV, M4V, MKV).`);
      return;
    }
    if (videoUrl) URL.revokeObjectURL(videoUrl);
    if (exportResult?.url) URL.revokeObjectURL(exportResult.url);
    setExportResult(null);

    const nextUrl = URL.createObjectURL(file);
    setVideoFile(file);
    setVideoUrl(nextUrl);
    setIsPlaying(false);
    setCurrentTime(0);

    try {
      const m = await probeVideoMetadata(file);
      setMeta(m);
      setTrimStart(0);
      setTrimEnd(Number(m.durationSec.toFixed(1)));
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not inspect video metadata.');
    }
  };

  const handleLoadWatermarkPicture = async (file: File) => {
    setErrorMsg(null);
    const check = await validateUploadedFile(file, ['image']);
    if (!check.ok) {
      setErrorMsg(check.error || `"${file.name}" must be a valid PNG, JPG, WebP, BMP, or SVG image.`);
      return;
    }
    if (wmOrigUrl) URL.revokeObjectURL(wmOrigUrl);
    setWmOrigFile(file);
    setWmOrigUrl(URL.createObjectURL(file));
    setWmCutoutUrl(null);
    setWmEnabled(true);
    setShowWmDragTip(true);
    if (wmKind === 'text') setWmKind('image');
  };

  const togglePlayPause = () => {
    const el = liveVideoRef.current;
    if (!el) return;
    if (el.paused) {
      el.play().catch(() => {});
    } else {
      el.pause();
    }
  };

  const markDirty = (key: string) =>
    setDirtyFields((prev) => (prev[key] ? prev : { ...prev, [key]: true }));

  const handlePreviewVideoSetting = (seekSec?: number, openRenderedModal?: boolean) => {
    if (!videoFile) {
      setErrorMsg('Upload a video first to preview your changes.');
      return;
    }
    setErrorMsg(null);
    if (openRenderedModal && exportResult?.blob && onPreviewDocument) {
      onPreviewDocument({
        title: exportResult.fileName,
        fileName: exportResult.fileName,
        blob: exportResult.blob,
        subtitle: `${exportResult.width}×${exportResult.height} · ${exportResult.bitrateMbps} Mbps`,
      });
      return;
    }
    previewStageRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    const el = liveVideoRef.current;
    if (el) {
      if (typeof seekSec === 'number' && Number.isFinite(seekSec)) {
        el.currentTime = Math.max(0, seekSec);
      }
      el.play().catch(() => {});
    } else if (onPreviewDocument) {
      onPreviewDocument({
        title: videoFile.name,
        fileName: videoFile.name,
        blob: videoFile,
        subtitle: `Video Preview · ${videoFile.type || 'video'}`,
      });
    }
  };

  const renderPreviewBtn = (key: string, seekSec?: number, openRenderedModal = false) => (
    <FieldPreviewButton
      visible={Boolean(dirtyFields[key])}
      title="Preview updated video on stage"
      onClick={() => handlePreviewVideoSetting(seekSec, openRenderedModal)}
    />
  );

  const handleStartExport = async () => {
    if (!videoFile || isExporting) return;
    setErrorMsg(null);
    if (exportResult?.url) URL.revokeObjectURL(exportResult.url);
    setExportResult(null);

    const controller = new AbortController();
    abortRef.current = controller;
    setIsExporting(true);
    setExportProgress({ percent: 2, status: 'Initializing master video pipeline...' });

    const watermarkPayload: VideoWatermarkSettings | undefined =
      activeTool === 'video-watermark' || (wmEnabled && (wmImageEl || (wmKind !== 'image' && wmText.trim())))
        ? {
            enabled: wmEnabled,
            kind: wmKind,
            imageElement: wmImageEl,
            text: wmText,
            textColor: wmTextColor,
            fontSizePct: wmFontSizePct,
            scalePct: wmScalePct,
            opacity: wmOpacity,
            rotationDeg: wmRotationDeg,
            marginPct: wmMarginPct,
            position: wmPosition,
            customX: wmCustomX,
            customY: wmCustomY,
            tilePattern: wmTile,
          }
        : undefined;

    const enhancePayload: VideoEnhanceSettings | undefined =
      activeTool === 'video-enhance' || enhance.presetName !== 'none'
        ? enhance
        : { ...DEFAULT_VIDEO_ENHANCE, presetName: 'none' };

    try {
      const res = await exportProcessedVideo(videoFile, {
        trimStartSec: trimStart,
        trimEndSec: trimEnd > trimStart + 0.2 ? trimEnd : undefined,
        playbackSpeed,
        aspectRatio,
        qualityTier,
        targetHeight: activeTool === 'video-enhance' ? 'original' : targetHeight,
        muteAudio,
        fps: 30,
        watermark: watermarkPayload,
        enhance: enhancePayload,
        signal: controller.signal,
        onProgress: (percent, status) => {
          setExportProgress({ percent, status });
        },
      });

      setExportResult(res);
      onTaskComplete?.({
        headline: 'Your Studio Video Is Ready!',
        subtext: `${res.fileName} (${res.width}×${res.height} · ${res.bitrateMbps} Mbps)`,
        statusLabel: 'VIDEO RENDER COMPLETE',
        downloadFile: {
          blob: res.blob,
          fileName: res.fileName,
          fileSizeBytes: res.outputSizeBytes,
          toolLabel: 'Video Studio',
        },
      });
    } catch (err: any) {
      if (err?.message !== 'Video export cancelled.') {
        setErrorMsg(err?.message || 'Failed to render video.');
      }
    } finally {
      setIsExporting(false);
      abortRef.current = null;
    }
  };

  const handleDownloadExport = () => {
    if (!exportResult) return;
    const a = document.createElement('a');
    a.href = exportResult.url;
    a.download = exportResult.fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  // Compute planned output preview stats
  const plannedDims = useMemo(() => {
    if (!meta) return null;
    return computeOutputDimensions(
      meta.width,
      meta.height,
      aspectRatio,
      activeTool === 'video-enhance' ? 'original' : targetHeight,
      activeTool === 'video-enhance' ? enhance.upscaleTarget : 'original'
    );
  }, [meta, aspectRatio, targetHeight, activeTool, enhance.upscaleTarget]);

  const plannedBitrateMbps = useMemo(() => {
    const w = plannedDims?.width || meta?.width || 1920;
    const h = plannedDims?.height || meta?.height || 1080;
    return (computeTargetBitrate(w, h, qualityTier) / 1_000_000).toFixed(0);
  }, [plannedDims, meta, qualityTier]);

  const activeEnhanceCssFilter = useMemo(() => {
    const base = buildEnhanceCanvasFilter(
      activeTool === 'video-enhance' || enhance.presetName !== 'none'
        ? enhance
        : { ...DEFAULT_VIDEO_ENHANCE, presetName: 'none' }
    );
    if (enhance.presetName !== 'none' && enhance.clarity >= 15) {
      return base === 'none'
        ? `url(#${previewSharpenId})`
        : `${base} url(#${previewSharpenId})`;
    }
    return base;
  }, [enhance, activeTool, previewSharpenId]);

  const sharpenAmount =
    enhance.presetName !== 'none' && enhance.clarity >= 15
      ? Math.min(0.85, (enhance.clarity / 100) * 0.72)
      : 0;
  const sharpenCenter = (1 + 4 * sharpenAmount).toFixed(3);
  const sharpenSide = (-sharpenAmount).toFixed(3);

  // Show helper tip again when entering Video Watermark tool
  useEffect(() => {
    if (activeTool === 'video-watermark') {
      setShowWmDragTip(true);
    }
  }, [activeTool]);

  // Smooth window-level pointer dragging across the exact rendered video frame
  useEffect(() => {
    if (!isDraggingWm) return;

    const handleMove = (e: PointerEvent) => {
      const stage = previewStageRef.current;
      if (!stage) return;
      const rect = stage.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const targetCenterX = e.clientX - wmDragOffsetRef.current.dx;
      const targetCenterY = e.clientY - wmDragOffsetRef.current.dy;
      const nx = Math.max(0.05, Math.min(0.95, (targetCenterX - rect.left) / rect.width));
      const ny = Math.max(0.05, Math.min(0.95, (targetCenterY - rect.top) / rect.height));
      setWmTile(false);
      setWmPosition('custom');
      setWmCustomX(nx);
      setWmCustomY(ny);
    };

    const handleUp = () => {
      setIsDraggingWm(false);
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
    };
  }, [isDraggingWm]);

  const handleStartWmDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();

    const stage = previewStageRef.current;
    const wmEl = wmOverlayRef.current;
    if (stage && wmEl) {
      const stageRect = stage.getBoundingClientRect();
      const wmRect = wmEl.getBoundingClientRect();
      const centerX = wmRect.left + wmRect.width / 2;
      const centerY = wmRect.top + wmRect.height / 2;
      wmDragOffsetRef.current = {
        dx: e.clientX - centerX,
        dy: e.clientY - centerY,
      };

      // Preserve exact visual position when switching from a preset corner to custom dragging
      if (wmPosition !== 'custom' && stageRect.width > 0 && stageRect.height > 0) {
        setWmCustomX(Math.max(0.05, Math.min(0.95, (centerX - stageRect.left) / stageRect.width)));
        setWmCustomY(Math.max(0.05, Math.min(0.95, (centerY - stageRect.top) / stageRect.height)));
      }
    } else {
      wmDragOffsetRef.current = { dx: 0, dy: 0 };
    }

    setWmTile(false);
    setWmPosition('custom');
    setIsDraggingWm(true);
  };

  // Watermark CSS position inside the preview container
  const watermarkOverlayStyle = useMemo((): React.CSSProperties => {
    const margin = `${wmMarginPct}%`;
    const common: React.CSSProperties = {
      opacity: wmOpacity,
      transform: `rotate(${wmRotationDeg}deg)`,
    };
    switch (wmPosition) {
      case 'top-left':
        return { ...common, top: margin, left: margin };
      case 'top-center':
        return { ...common, top: margin, left: '50%', transform: `translateX(-50%) rotate(${wmRotationDeg}deg)` };
      case 'top-right':
        return { ...common, top: margin, right: margin };
      case 'center':
        return { ...common, top: '50%', left: '50%', transform: `translate(-50%, -50%) rotate(${wmRotationDeg}deg)` };
      case 'bottom-left':
        return { ...common, bottom: margin, left: margin };
      case 'bottom-center':
        return { ...common, bottom: margin, left: '50%', transform: `translateX(-50%) rotate(${wmRotationDeg}deg)` };
      case 'bottom-right':
        return { ...common, bottom: margin, right: margin };
      case 'custom':
      default:
        return {
          ...common,
          left: `${wmCustomX * 100}%`,
          top: `${wmCustomY * 100}%`,
          transform: `translate(-50%, -50%) rotate(${wmRotationDeg}deg)`,
        };
    }
  }, [wmMarginPct, wmOpacity, wmRotationDeg, wmPosition, wmCustomX, wmCustomY]);

  const toolHeading =
    activeTool === 'video-watermark'
      ? {
          title: 'Video Watermark Studio',
          sub: 'Stamp logos or text onto any video cleanly — with automatic watermark background removal.',
          icon: Stamp,
        }
      : activeTool === 'video-enhance'
      ? {
          title: 'Pro Video Quality Enhancer',
          sub: 'Sharpen soft footage, clean grain, recover dynamic range & upscale up to 4K cleanly.',
          icon: Wand2,
        }
      : activeTool === 'video-trim'
      ? {
          title: 'Trim, Aspect Crop & Speed',
          sub: 'Fast lightweight editing: cut clips, reframe 9:16/16:9/1:1, adjust speed & toggle audio.',
          icon: Scissors,
        }
      : {
          title: 'Video Compress & Format Export',
          sub: 'Keep original sharpness at Master bitrate or shrink smoothly for WhatsApp, web & email.',
          icon: Minimize2,
        };

  const HeadingIcon = toolHeading.icon;

  return (
    <div className="space-y-4">
      {/* Live SVG Unsharp Convolution Filter for Zero-Lag Hardware Video Preview */}
      <svg width="0" height="0" className="absolute pointer-events-none" aria-hidden="true">
        <defs>
          <filter id={previewSharpenId} colorInterpolationFilters="sRGB">
            <feConvolveMatrix
              order="3"
              kernelMatrix={`0 ${sharpenSide} 0 ${sharpenSide} ${sharpenCenter} ${sharpenSide} 0 ${sharpenSide} 0`}
              preserveAlpha="true"
            />
          </filter>
        </defs>
      </svg>

      {errorMsg && (
        <div className="p-3.5 rounded-xl border border-red-300 dark:border-red-500/40 bg-red-50 dark:bg-red-950/40 text-xs text-red-700 dark:text-red-200 font-medium">
          {errorMsg}
        </div>
      )}

      {/* Main Split Editor Stage: Left Tool Controls, Right Live Studio Video Player & Export */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* LEFT CONTROLS */}
        <div className="xl:col-span-5 bg-white dark:bg-[var(--pl-surface)] border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 space-y-3 shadow-xs">
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-zinc-200 dark:border-zinc-800">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-7 h-7 rounded-lg bg-[linear-gradient(180deg,var(--pl-cta-from),var(--pl-cta-to))] text-[var(--pl-cta-text)] flex items-center justify-center shrink-0">
                <HeadingIcon className="w-3.5 h-3.5" />
              </div>
              <h2 className="text-sm font-extrabold text-zinc-950 dark:text-white tracking-tight truncate">
                {toolHeading.title}
              </h2>
            </div>
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-400 shrink-0">
              <ShieldCheck className="w-3 h-3" />
              <span>Local</span>
            </span>
          </div>

          {/* 1. Source Video Picker */}
          <div>
            <input
              ref={videoInputRef}
              type="file"
              accept="video/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleLoadVideoFile(f);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => videoInputRef.current?.click()}
              className="w-full px-3 py-2 border-2 border-dashed border-zinc-300 dark:border-zinc-700 hover:border-[var(--pl-accent)] rounded-xl bg-zinc-50 dark:bg-zinc-950/60 flex items-center justify-between gap-2.5 transition-colors cursor-pointer text-left"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-7 h-7 rounded-lg bg-zinc-200/80 dark:bg-zinc-800 flex items-center justify-center shrink-0 text-zinc-700 dark:text-zinc-200">
                  {videoFile ? <Film className="w-3.5 h-3.5 text-[var(--pl-accent-text)] dark:text-yellow-400" /> : <Upload className="w-3.5 h-3.5" />}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-zinc-900 dark:text-white truncate">
                    {videoFile ? videoFile.name : 'Choose Video (MP4, MOV, WebM)'}
                  </p>
                  {meta && (
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate font-mono tabular-nums">
                      {meta.width}×{meta.height} · {formatTime(meta.durationSec)} · {formatBytes(meta.fileSizeBytes)}
                    </p>
                  )}
                </div>
              </div>
              <span className="px-2 py-1 rounded-lg bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 text-[11px] font-bold shrink-0">
                {videoFile ? 'Replace' : 'Browse'}
              </span>
            </button>
          </div>

          {/* 2. ACTIVE TOOL SPECIFIC CONTROLS */}
          {activeTool === 'video-watermark' && (
            <div className="space-y-3 pt-0.5">
              {/* Mode switcher: Picture / Text / Both */}
              <div className="flex items-center gap-2">
                <div className="flex-1 grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800">
                  {[
                    { id: 'image' as const, label: 'Picture', icon: ImageIcon },
                    { id: 'text' as const, label: 'Text', icon: Type },
                    { id: 'both' as const, label: 'Both', icon: Sparkles },
                  ].map((m) => {
                    const Icon = m.icon;
                    const active = wmKind === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          markDirty('wmKind');
                          setWmKind(m.id);
                          setWmEnabled(true);
                        }}
                        className={`py-1.5 px-2 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                          active
                            ? 'bg-[var(--pl-cta-via)] text-[var(--pl-cta-text)] shadow-2xs'
                            : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span>{m.label}</span>
                      </button>
                    );
                  })}
                </div>
                {renderPreviewBtn('wmKind')}
              </div>

              {(wmKind === 'image' || wmKind === 'both') && (
                <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950/60 p-3 space-y-2.5">
                  {/* PROMINENT FIRST CHECKBOX: Remove Background from Watermark Picture */}
                  <div className="flex items-center justify-between gap-2">
                    <label className="flex items-center gap-2 cursor-pointer select-none min-w-0">
                      <input
                        type="checkbox"
                        checked={removeWmBg}
                        onChange={(e) => {
                          markDirty('removeWmBg');
                          setRemoveWmBg(e.target.checked);
                        }}
                        className="w-4 h-4 rounded accent-[var(--pl-accent)] cursor-pointer shrink-0"
                      />
                      <span className="text-xs font-extrabold text-zinc-900 dark:text-white inline-flex items-center gap-1.5 truncate">
                        <Eraser className="w-3.5 h-3.5 text-[var(--pl-accent-text)] dark:text-yellow-400 shrink-0" />
                        <span className="truncate">Remove background from watermark</span>
                      </span>
                    </label>
                    {renderPreviewBtn('removeWmBg')}
                  </div>

                  {removeWmBg && wmOrigUrl && (
                    <div className="flex items-center gap-2 text-[11px] pt-1 border-t border-zinc-200/80 dark:border-zinc-800/80">
                      <span className="font-semibold text-zinc-600 dark:text-zinc-400 whitespace-nowrap">
                        Cleanliness ({wmBgTolerance})
                      </span>
                      <input
                        type="range"
                        min={10}
                        max={65}
                        value={wmBgTolerance}
                        onChange={(e) => {
                          markDirty('wmBgTolerance');
                          setWmBgTolerance(Number(e.target.value));
                        }}
                        className="flex-1 accent-[var(--pl-accent)] cursor-pointer"
                      />
                      {renderPreviewBtn('wmBgTolerance')}
                    </div>
                  )}

                  {/* Upload / Preview Watermark Picture */}
                  <input
                    ref={wmInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) {
                        markDirty('wmImage');
                        handleLoadWatermarkPicture(f);
                      }
                      e.target.value = '';
                    }}
                  />

                  <div className="flex items-center gap-3">
                    <div
                      onClick={() => wmInputRef.current?.click()}
                      style={CHECKERBOARD_STYLE}
                      className="w-16 h-16 rounded-xl border border-zinc-300 dark:border-zinc-700 flex items-center justify-center p-1.5 overflow-hidden cursor-pointer shrink-0 relative"
                      title="Click to upload watermark logo picture"
                    >
                      {wmBgWorking ? (
                        <Loader2 className="w-5 h-5 animate-spin text-amber-600" />
                      ) : activeWatermarkUrl ? (
                        <img
                          src={activeWatermarkUrl}
                          alt="Watermark preview"
                          className="max-w-full max-h-full object-contain"
                        />
                      ) : (
                        <ImageIcon className="w-5 h-5 text-zinc-500" />
                      )}
                    </div>

                    <div className="flex-1 min-w-0 space-y-1.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <button
                          type="button"
                          onClick={() => wmInputRef.current?.click()}
                          className="px-3 py-1.5 rounded-lg bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer hover:opacity-90"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          <span>{wmOrigUrl ? 'Change Watermark Logo' : 'Upload Watermark Picture'}</span>
                        </button>
                        {renderPreviewBtn('wmImage')}
                      </div>
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                        {wmBgWorking
                          ? 'Removing background cleanly...'
                          : wmOrigFile
                          ? removeWmBg
                            ? 'Transparent PNG cutout active'
                            : 'Original picture active'
                          : 'Supports JPG, PNG, WebP logos & signatures'}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {(wmKind === 'text' || wmKind === 'both') && (
                <div className="grid grid-cols-3 gap-2 text-xs">
                  <div className="col-span-2">
                    <div className="flex items-center justify-between gap-1 mb-1">
                      <label className="font-semibold text-zinc-700 dark:text-zinc-300">
                        Watermark Text
                      </label>
                      {renderPreviewBtn('wmText')}
                    </div>
                    <input
                      type="text"
                      value={wmText}
                      onChange={(e) => {
                        markDirty('wmText');
                        setWmText(e.target.value);
                      }}
                      placeholder="@YourBrand"
                      className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-white focus:outline-none focus:border-[var(--pl-accent)]"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between gap-1 mb-1">
                      <label className="font-semibold text-zinc-700 dark:text-zinc-300">
                        Color
                      </label>
                      {renderPreviewBtn('wmTextColor')}
                    </div>
                    <input
                      type="color"
                      value={wmTextColor}
                      onChange={(e) => {
                        markDirty('wmTextColor');
                        setWmTextColor(e.target.value);
                      }}
                      className="w-full h-[38px] p-1 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 cursor-pointer"
                    />
                  </div>
                </div>
              )}

              {/* Watermark Sliders */}
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <div className="flex justify-between items-center gap-1 mb-1">
                    <span className="font-semibold text-zinc-700 dark:text-zinc-300">
                      Size ({wmKind === 'text' ? `${wmFontSizePct}%` : `${wmScalePct}%`})
                    </span>
                    {renderPreviewBtn('wmSize')}
                  </div>
                  <input
                    type="range"
                    min={wmKind === 'text' ? 2 : 6}
                    max={wmKind === 'text' ? 12 : 45}
                    value={wmKind === 'text' ? wmFontSizePct : wmScalePct}
                    onChange={(e) => {
                      markDirty('wmSize');
                      const v = Number(e.target.value);
                      if (wmKind === 'text') setWmFontSizePct(v);
                      else {
                        setWmScalePct(v);
                        setWmFontSizePct(Math.max(2, Math.round(v / 3.5)));
                      }
                    }}
                    className="w-full accent-[var(--pl-accent)] cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex justify-between items-center gap-1 mb-1">
                    <span className="font-semibold text-zinc-700 dark:text-zinc-300">
                      Opacity ({Math.round(wmOpacity * 100)}%)
                    </span>
                    {renderPreviewBtn('wmOpacity')}
                  </div>
                  <input
                    type="range"
                    min={10}
                    max={100}
                    value={Math.round(wmOpacity * 100)}
                    onChange={(e) => {
                      markDirty('wmOpacity');
                      setWmOpacity(Number(e.target.value) / 100);
                    }}
                    className="w-full accent-[var(--pl-accent)] cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex justify-between items-center gap-1 mb-1">
                    <span className="font-semibold text-zinc-700 dark:text-zinc-300">
                      Rotation ({wmRotationDeg}°)
                    </span>
                    {renderPreviewBtn('wmRotationDeg')}
                  </div>
                  <input
                    type="range"
                    min={-45}
                    max={45}
                    value={wmRotationDeg}
                    onChange={(e) => {
                      markDirty('wmRotationDeg');
                      setWmRotationDeg(Number(e.target.value));
                    }}
                    className="w-full accent-[var(--pl-accent)] cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex justify-between items-center gap-1 mb-1">
                    <span className="font-semibold text-zinc-700 dark:text-zinc-300">
                      Margin ({wmMarginPct}%)
                    </span>
                    {renderPreviewBtn('wmMarginPct')}
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={12}
                    value={wmMarginPct}
                    onChange={(e) => {
                      markDirty('wmMarginPct');
                      setWmMarginPct(Number(e.target.value));
                    }}
                    className="w-full accent-[var(--pl-accent)] cursor-pointer"
                  />
                </div>
              </div>

              {/* Placement Anchor Grid + Tile Checkbox */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-zinc-700 dark:text-zinc-300">
                    Position (or drag on video)
                  </span>
                  <div className="flex items-center gap-2">
                    {renderPreviewBtn('wmPosition')}
                    <label className="inline-flex items-center gap-1.5 cursor-pointer text-[11px] font-semibold text-zinc-600 dark:text-zinc-400">
                      <input
                        type="checkbox"
                        checked={wmTile}
                        onChange={(e) => {
                          markDirty('wmPosition');
                          setWmTile(e.target.checked);
                        }}
                        className="w-3.5 h-3.5 accent-[var(--pl-accent)]"
                      />
                      <span>Tile Grid</span>
                    </label>
                  </div>
                </div>

                <div className="grid grid-cols-4 gap-1.5">
                  {(
                    [
                      { id: 'top-left', label: 'Top L' },
                      { id: 'top-right', label: 'Top R' },
                      { id: 'center', label: 'Center' },
                      { id: 'bottom-left', label: 'Bot L' },
                      { id: 'bottom-center', label: 'Bot C' },
                      { id: 'bottom-right', label: 'Bot R' },
                      { id: 'top-center', label: 'Top C' },
                      { id: 'custom', label: 'Custom' },
                    ] as Array<{ id: VideoWatermarkPosition; label: string }>
                  ).map((pos) => (
                    <button
                      key={pos.id}
                      type="button"
                      onClick={() => {
                        markDirty('wmPosition');
                        setWmTile(false);
                        setWmPosition(pos.id);
                      }}
                      className={`py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer transition-colors ${
                        !wmTile && wmPosition === pos.id
                          ? 'bg-[var(--pl-cta-via)] border-[var(--pl-cta-border)] text-[var(--pl-cta-text)]'
                          : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-zinc-600 dark:text-zinc-400 hover:border-zinc-400'
                      }`}
                    >
                      {pos.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTool === 'video-enhance' && (
            <div className="space-y-3 pt-0.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">Enhancement Presets</span>
                {renderPreviewBtn('enhPreset')}
              </div>
              <div className="grid grid-cols-2 gap-2">
                {ENHANCE_PRESETS.map((p) => {
                  const active = enhance.presetName === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        markDirty('enhPreset');
                        setEnhance((prev) => ({
                          ...prev,
                          ...p.values,
                          presetName: p.id,
                        }));
                      }}
                      className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                        active
                          ? 'border-[var(--pl-accent)] bg-blue-50/70 dark:bg-yellow-400/10'
                          : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950 hover:border-zinc-400'
                      }`}
                    >
                      <p className="text-xs font-extrabold text-zinc-900 dark:text-white">
                        {p.label}
                      </p>
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5 leading-snug">
                        {p.desc}
                      </p>
                    </button>
                  );
                })}
              </div>

              {/* Upscale Resolution Target */}
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    Resolution Output
                  </label>
                  {renderPreviewBtn('enhUpscale')}
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {[
                    { id: 'original' as const, label: 'Original' },
                    { id: '1080p' as const, label: '1080p HD' },
                    { id: '2k' as const, label: '2K QHD' },
                    { id: '4k' as const, label: '4K UHD' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        markDirty('enhUpscale');
                        setEnhance((e) => ({ ...e, upscaleTarget: opt.id }));
                      }}
                      className={`py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer transition-colors ${
                        enhance.upscaleTarget === opt.id
                          ? 'bg-[var(--pl-cta-via)] border-[var(--pl-cta-border)] text-[var(--pl-cta-text)]'
                          : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-zinc-600 dark:text-zinc-400'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Fine Tuning Sliders */}
              <div className="grid grid-cols-2 gap-3 text-xs">
                {[
                  { key: 'clarity' as const, label: 'Edge Sharpness', min: 0, max: 100, suffix: '%' },
                  { key: 'denoise' as const, label: 'Noise Clean', min: 0, max: 100, suffix: '%' },
                  { key: 'contrast' as const, label: 'Contrast', min: 75, max: 140, suffix: '%' },
                  { key: 'vibrance' as const, label: 'Color Vibrance', min: 70, max: 155, suffix: '%' },
                  { key: 'brightness' as const, label: 'Exposure', min: 80, max: 130, suffix: '%' },
                  { key: 'warmth' as const, label: 'Color Warmth', min: -25, max: 25, suffix: '' },
                ].map((s) => (
                  <div key={s.key}>
                    <div className="flex justify-between items-center gap-1 mb-1">
                      <span className="font-semibold text-zinc-700 dark:text-zinc-300">
                        {s.label} ({enhance[s.key]}{s.suffix})
                      </span>
                      {renderPreviewBtn(`enh_${s.key}`)}
                    </div>
                    <input
                      type="range"
                      min={s.min}
                      max={s.max}
                      value={enhance[s.key]}
                      onChange={(e) => {
                        markDirty(`enh_${s.key}`);
                        setEnhance((prev) => ({
                          ...prev,
                          presetName: 'custom',
                          [s.key]: Number(e.target.value),
                        }));
                      }}
                      className="w-full accent-[var(--pl-accent)] cursor-pointer"
                    />
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between pt-1">
                <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showCompareOverlay}
                    onChange={(e) => {
                      markDirty('showCompareOverlay');
                      setShowCompareOverlay(e.target.checked);
                    }}
                    className="w-3.5 h-3.5 accent-[var(--pl-accent)]"
                  />
                  <span>Split Before / After Preview</span>
                </label>

                <div className="flex items-center gap-2">
                  {renderPreviewBtn('showCompareOverlay')}
                  <button
                    type="button"
                    onClick={() => setEnhance(DEFAULT_VIDEO_ENHANCE)}
                    className="text-[11px] font-semibold text-zinc-500 hover:text-zinc-900 dark:hover:text-white inline-flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Reset</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeTool === 'video-trim' && (
            <div className="space-y-3 pt-0.5 text-xs">
              {/* Trim Start / End */}
              <div className="p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950/60 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-zinc-900 dark:text-white inline-flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-[var(--pl-accent-text)] dark:text-yellow-400" />
                    <span>Trim Clip Range</span>
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] text-zinc-500 tabular-nums">
                      {formatTime(trimStart)} &rarr; {formatTime(trimEnd || meta?.durationSec || 0)}
                    </span>
                    {renderPreviewBtn('trimRange', trimStart)}
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="w-12 text-[11px] font-semibold text-zinc-600 dark:text-zinc-400">
                      Start
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={Math.max(0.5, (trimEnd || meta?.durationSec || 10) - 0.2)}
                      step={0.1}
                      value={trimStart}
                      onChange={(e) => {
                        markDirty('trimRange');
                        const v = Number(e.target.value);
                        setTrimStart(v);
                        if (liveVideoRef.current) liveVideoRef.current.currentTime = v;
                      }}
                      className="flex-1 accent-[var(--pl-accent)] cursor-pointer"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        markDirty('trimRange');
                        setTrimStart(Number(currentTime.toFixed(1)));
                      }}
                      className="px-2 py-0.5 rounded border border-zinc-300 dark:border-zinc-700 text-[11px] font-bold hover:border-[var(--pl-accent)] cursor-pointer"
                    >
                      In
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="w-12 text-[11px] font-semibold text-zinc-600 dark:text-zinc-400">
                      End
                    </span>
                    <input
                      type="range"
                      min={Math.min(meta?.durationSec || 10, trimStart + 0.2)}
                      max={Math.max(1, meta?.durationSec || 10)}
                      step={0.1}
                      value={trimEnd || meta?.durationSec || 10}
                      onChange={(e) => {
                        markDirty('trimRange');
                        setTrimEnd(Number(e.target.value));
                      }}
                      className="flex-1 accent-[var(--pl-accent)] cursor-pointer"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        markDirty('trimRange');
                        setTrimEnd(Number(Math.max(trimStart + 0.2, currentTime).toFixed(1)));
                      }}
                      className="px-2 py-0.5 rounded border border-zinc-300 dark:border-zinc-700 text-[11px] font-bold hover:border-[var(--pl-accent)] cursor-pointer"
                    >
                      Out
                    </button>
                  </div>
                </div>
              </div>

              {/* Aspect Crop Presets */}
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label className="font-semibold text-zinc-700 dark:text-zinc-300 inline-flex items-center gap-1.5">
                    <Crop className="w-3.5 h-3.5" />
                    <span>Aspect Ratio Frame</span>
                  </label>
                  {renderPreviewBtn('aspectRatio')}
                </div>
                <div className="grid grid-cols-5 gap-1.5">
                  {(['original', '16:9', '9:16', '1:1', '4:5'] as VideoAspectPreset[]).map((ar) => (
                    <button
                      key={ar}
                      type="button"
                      onClick={() => {
                        markDirty('aspectRatio');
                        setAspectRatio(ar);
                      }}
                      className={`py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer transition-colors ${
                        aspectRatio === ar
                          ? 'bg-[var(--pl-cta-via)] border-[var(--pl-cta-border)] text-[var(--pl-cta-text)]'
                          : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-zinc-600 dark:text-zinc-400'
                      }`}
                    >
                      {ar === 'original' ? 'Orig' : ar}
                    </button>
                  ))}
                </div>
              </div>

              {/* Speed & Audio */}
              <div className="grid grid-cols-2 gap-3 items-end">
                <div>
                  <div className="flex items-center justify-between gap-1 mb-1.5">
                    <label className="font-semibold text-zinc-700 dark:text-zinc-300 inline-flex items-center gap-1.5">
                      <Gauge className="w-3.5 h-3.5" />
                      <span>Speed</span>
                    </label>
                    {renderPreviewBtn('playbackSpeed')}
                  </div>
                  <div className="grid grid-cols-4 gap-1">
                    {[0.5, 1, 1.5, 2].map((sp) => (
                      <button
                        key={sp}
                        type="button"
                        onClick={() => {
                          markDirty('playbackSpeed');
                          setPlaybackSpeed(sp);
                        }}
                        className={`py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer ${
                          playbackSpeed === sp
                            ? 'bg-[var(--pl-cta-via)] border-[var(--pl-cta-border)] text-[var(--pl-cta-text)]'
                            : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-zinc-600 dark:text-zinc-400'
                        }`}
                      >
                        {sp}×
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex justify-end">{renderPreviewBtn('muteAudio')}</div>
                  <button
                    type="button"
                    onClick={() => {
                      markDirty('muteAudio');
                      setMuteAudio((m) => !m);
                    }}
                    className={`w-full py-2 px-3 rounded-lg border text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                      muteAudio
                        ? 'border-red-300 dark:border-red-500/40 bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-300'
                        : 'border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-zinc-800 dark:text-zinc-200'
                    }`}
                  >
                    {muteAudio ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                    <span>{muteAudio ? 'Audio Muted' : 'Keep Original Audio'}</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeTool === 'video-compress' && (
            <div className="space-y-4 pt-1 text-xs">
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label className="font-semibold text-zinc-700 dark:text-zinc-300">
                    Output Target Resolution
                  </label>
                  {renderPreviewBtn('targetHeight')}
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { id: 'original' as const, label: 'Keep Source Res' },
                    { id: 1080 as const, label: '1080p HD' },
                    { id: 720 as const, label: '720p Compact' },
                  ].map((r) => (
                    <button
                      key={String(r.id)}
                      type="button"
                      onClick={() => {
                        markDirty('targetHeight');
                        setTargetHeight(r.id);
                      }}
                      className={`py-2 rounded-lg border text-[11px] font-bold cursor-pointer ${
                        targetHeight === r.id
                          ? 'bg-[var(--pl-cta-via)] border-[var(--pl-cta-border)] text-[var(--pl-cta-text)]'
                          : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-zinc-600 dark:text-zinc-400'
                      }`}
                    >
                      {r.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    markDirty('muteAudio');
                    setMuteAudio((m) => !m);
                  }}
                  className="flex-1 py-2 px-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-xs font-bold inline-flex items-center justify-between cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2 text-zinc-700 dark:text-zinc-300">
                    {muteAudio ? <VolumeX className="w-3.5 h-3.5 text-red-500" /> : <Volume2 className="w-3.5 h-3.5 text-emerald-600" />}
                    <span>{muteAudio ? 'Audio Removed (Smaller Size)' : 'Preserve Original Audio Track'}</span>
                  </span>
                  <span className="text-[11px] text-zinc-500">{muteAudio ? 'Muted' : 'Included'}</span>
                </button>
                {renderPreviewBtn('muteAudio')}
              </div>
            </div>
          )}

          {/* 3. Shared Export Fidelity Selector (Ensures Editors Keep Full Quality) */}
          <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800 space-y-2.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-bold text-zinc-900 dark:text-white inline-flex items-center gap-1.5">
                <Sliders className="w-3.5 h-3.5 text-[var(--pl-accent-text)] dark:text-yellow-400" />
                <span>Export Bitrate &amp; Quality</span>
              </span>
              <div className="flex items-center gap-2">
                {renderPreviewBtn('qualityTier', undefined, true)}
                <span className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                  {plannedDims ? `${plannedDims.width}×${plannedDims.height} · ` : ''}
                  {plannedBitrateMbps} Mbps
                </span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {[
                {
                  id: 'master' as const,
                  label: 'High Quality',
                  subLabel: meta ? `${meta.width}×${meta.height} (Original)` : 'Original Pixels',
                },
                { id: 'studio-hd' as const, label: 'Medium Quality', subLabel: null },
                { id: 'social-compact' as const, label: 'Low Quality', subLabel: null },
              ].map((tier) => (
                <button
                  key={tier.id}
                  type="button"
                  onClick={() => {
                    markDirty('qualityTier');
                    setQualityTier(tier.id);
                  }}
                  className={`py-2 px-2 rounded-lg border text-[11px] font-bold cursor-pointer transition-colors flex flex-col items-center justify-center leading-tight text-center ${
                    qualityTier === tier.id
                      ? 'bg-[var(--pl-cta-via)] border-[var(--pl-cta-border)] text-[var(--pl-cta-text)]'
                      : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-zinc-600 dark:text-zinc-400'
                  }`}
                >
                  <span>{tier.label}</span>
                  {tier.subLabel && (
                    <span
                      className={`text-[9.5px] font-mono font-semibold mt-0.5 tabular-nums ${
                        qualityTier === tier.id
                          ? 'opacity-85'
                          : 'text-zinc-500 dark:text-zinc-400'
                      }`}
                    >
                      {tier.subLabel}
                    </span>
                  )}
                </button>
              ))}
            </div>

            {isExporting ? (
              <div className="space-y-2 pt-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-zinc-900 dark:text-white truncate">
                    {exportProgress?.status || 'Rendering video...'}
                  </span>
                  <span className="font-mono font-bold text-[var(--pl-accent-text)] dark:text-yellow-400 tabular-nums">
                    {exportProgress?.percent ?? 0}%
                  </span>
                </div>
                <div className="h-2 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
                  <div
                    className="h-full bg-[linear-gradient(90deg,var(--pl-cta-from),var(--pl-cta-to))] transition-all duration-200"
                    style={{ width: `${exportProgress?.percent ?? 5}%` }}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => abortRef.current?.abort()}
                  className="w-full py-2 rounded-xl border border-red-300 dark:border-red-500/40 bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-300 font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Square className="w-3.5 h-3.5 fill-current" />
                  <span>Cancel Export</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={!videoFile || wmBgWorking}
                onClick={() => void handleStartExport()}
                className="w-full py-2.5 px-4 rounded-xl bg-[linear-gradient(180deg,var(--pl-cta-from),var(--pl-cta-to))] text-[var(--pl-cta-text)] font-extrabold text-xs inline-flex items-center justify-center gap-2 shadow-sm hover:opacity-95 cursor-pointer disabled:opacity-50"
              >
                <Maximize2 className="w-4 h-4" />
                <span>
                  {activeTool === 'video-watermark'
                    ? 'Export Watermarked Video'
                    : activeTool === 'video-enhance'
                    ? 'Render Enhanced HD Video'
                    : activeTool === 'video-trim'
                    ? 'Export Edited Clip'
                    : 'Compress & Export Video'}
                </span>
              </button>
            )}
          </div>
        </div>

        {/* RIGHT STUDIO STAGE: Live Interactive Preview + Result Download */}
        <div className="xl:col-span-7 bg-white dark:bg-[var(--pl-surface)] border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 space-y-3 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-zinc-900 dark:text-white">
              {exportResult ? 'Rendered Master Video Ready' : 'Live Video Preview'}
            </h3>
            {videoUrl && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={togglePlayPause}
                  className="px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-xs font-bold text-zinc-800 dark:text-zinc-200 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  <span>{isPlaying ? 'Pause' : 'Play Live Preview'}</span>
                </button>
                {exportResult && (
                  <button
                    type="button"
                    onClick={handleDownloadExport}
                    className="px-3.5 py-1.5 rounded-lg bg-[linear-gradient(180deg,var(--pl-cta-from),var(--pl-cta-to))] text-[var(--pl-cta-text)] font-extrabold text-xs inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download {exportResult.extension.toUpperCase()}</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Pop-up Helper Text for Video Watermark Manual Dragging */}
          <AnimatePresence>
            {activeTool === 'video-watermark' && showWmDragTip && wmEnabled && !wmTile && (
              <motion.div
                initial={{ opacity: 0, y: -8, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -6, scale: 0.97 }}
                transition={{ duration: 0.22, ease: 'easeOut' }}
                className="flex items-center justify-between gap-2.5 px-3.5 py-2 rounded-xl border border-amber-300/80 dark:border-yellow-400/35 bg-amber-50/95 dark:bg-zinc-900/95 text-xs shadow-sm"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-6 h-6 rounded-lg bg-amber-400/20 dark:bg-yellow-400/15 text-amber-700 dark:text-yellow-400 flex items-center justify-center shrink-0">
                    <Move className="w-3.5 h-3.5" />
                  </span>
                  <span className="font-semibold text-zinc-800 dark:text-zinc-100 leading-snug">
                    You can drag your watermark directly to your preferred location on the video.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowWmDragTip(false)}
                  className="p-1 rounded-md text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer shrink-0"
                  aria-label="Dismiss drag hint"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          {!videoUrl ? (
            <div
              onClick={() => videoInputRef.current?.click()}
              className="min-h-[220px] border-2 border-dashed border-zinc-200 dark:border-zinc-800 rounded-2xl flex flex-col items-center justify-center p-5 text-center cursor-pointer hover:border-[var(--pl-accent)] transition-colors bg-zinc-50/50 dark:bg-zinc-950/50"
            >
              <Film className="w-8 h-8 text-zinc-400 dark:text-zinc-600 mb-2" />
              <p className="text-xs font-bold text-zinc-800 dark:text-zinc-200">
                Drop or upload a video to begin
              </p>
            </div>
          ) : (
            <div className="space-y-3">

              {/* Interactive Stage */}
              <div className="relative rounded-2xl overflow-hidden border border-zinc-200 dark:border-zinc-800 bg-black flex items-center justify-center min-h-[340px] max-h-[460px] select-none">
                {/* Exact Video Frame Container so dragged coordinates match final video 1:1 */}
                <div
                  ref={previewStageRef}
                  className="relative inline-flex items-center justify-center max-w-full max-h-[460px]"
                >
                  <video
                    ref={liveVideoRef}
                    src={videoUrl}
                    controls
                    playsInline
                    muted={muteAudio}
                    onPlay={() => setIsPlaying(true)}
                    onPause={() => setIsPlaying(false)}
                    onTimeUpdate={() => {
                      if (liveVideoRef.current) setCurrentTime(liveVideoRef.current.currentTime);
                    }}
                    style={{ filter: activeEnhanceCssFilter }}
                    className="max-h-[460px] w-auto max-w-full object-contain block"
                  />

                  {/* Split Original Layer for Quality Enhancer comparison */}
                  {activeTool === 'video-enhance' && showCompareOverlay && (
                    <div
                      className="pointer-events-none absolute inset-y-0 left-0 bg-black/5 backdrop-filter-none overflow-hidden border-r-2 border-yellow-400 shadow-[2px_0_12px_rgba(250,204,21,0.75)]"
                      style={{ width: `${compareSplit}%` }}
                    >
                      <span className="absolute top-3 left-3 px-2 py-0.5 rounded bg-black/75 text-white text-[11px] font-bold">
                        Original Region
                      </span>
                    </div>
                  )}

                  {activeTool === 'video-enhance' && showCompareOverlay && (
                    <span className="pointer-events-none absolute top-3 right-3 px-2 py-0.5 rounded bg-yellow-400 text-black text-[11px] font-extrabold">
                      Enhanced ({enhance.upscaleTarget === 'original' ? 'HD' : enhance.upscaleTarget.toUpperCase()})
                    </span>
                  )}

                  {/* Live Dragging Coordinate Feedback Pill */}
                  {isDraggingWm && (
                    <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 z-30 px-2.5 py-1 rounded-md bg-zinc-950/90 border border-yellow-400/70 text-[11px] font-mono font-bold text-yellow-300 shadow-md whitespace-nowrap tabular-nums">
                      Position {Math.round(wmCustomX * 100)}%, {Math.round(wmCustomY * 100)}%
                    </div>
                  )}

                  {/* Live Draggable Watermark Preview Overlay */}
                  {wmEnabled && (wmKind !== 'image' || activeWatermarkUrl || (wmKind !== 'image' && wmText.trim())) && (
                    wmTile ? (
                      <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3 place-items-center overflow-hidden p-4">
                        {Array.from({ length: 9 }).map((_, idx) => (
                          <div
                            key={idx}
                            style={{ opacity: wmOpacity, transform: `rotate(${wmRotationDeg}deg)` }}
                            className="flex flex-col items-center gap-1"
                          >
                            {(wmKind === 'image' || wmKind === 'both') && activeWatermarkUrl && (
                              <img
                                src={activeWatermarkUrl}
                                alt=""
                                style={{ width: `${Math.max(40, wmScalePct * 3)}px` }}
                                className="object-contain"
                              />
                            )}
                            {(wmKind === 'text' || wmKind === 'both') && wmText.trim() && (
                              <span
                                style={{ color: wmTextColor, fontSize: `${Math.max(10, wmFontSizePct * 2.5)}px` }}
                                className="font-bold drop-shadow"
                              >
                                {wmText}
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div
                        ref={wmOverlayRef}
                        onPointerDown={handleStartWmDrag}
                        title="Drag to move your watermark anywhere on the video"
                        style={{ ...watermarkOverlayStyle, touchAction: 'none' }}
                        className={`group absolute z-30 flex flex-col items-center gap-1 cursor-grab active:cursor-grabbing rounded-md p-1 transition-shadow select-none ${
                          isDraggingWm
                            ? 'ring-2 ring-yellow-400 bg-yellow-400/15 shadow-lg'
                            : 'ring-1 ring-dashed ring-yellow-400/45 hover:ring-2 hover:ring-yellow-400 hover:bg-black/20'
                        }`}
                      >
                        <span
                          className={`pointer-events-none absolute -top-5 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded bg-zinc-950/90 text-yellow-300 text-[11px] font-bold whitespace-nowrap inline-flex items-center gap-1 transition-opacity ${
                            isDraggingWm ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                          }`}
                        >
                          <Move className="w-2.5 h-2.5" />
                          <span>Drag</span>
                        </span>
                        {(wmKind === 'image' || wmKind === 'both') && activeWatermarkUrl && (
                          <img
                            src={activeWatermarkUrl}
                            alt="Watermark overlay"
                            draggable={false}
                            style={{ width: `${Math.max(36, wmScalePct * 4.5)}px` }}
                            className="object-contain pointer-events-none"
                          />
                        )}
                        {(wmKind === 'text' || wmKind === 'both') && wmText.trim() && (
                          <span
                            style={{ color: wmTextColor, fontSize: `${Math.max(11, wmFontSizePct * 3.2)}px` }}
                            className="font-bold whitespace-nowrap drop-shadow-[0_1px_4px_rgba(0,0,0,0.65)] pointer-events-none"
                          >
                            {wmText}
                          </span>
                        )}
                      </div>
                    )
                  )}
                </div>
              </div>

              {activeTool === 'video-enhance' && showCompareOverlay && (
                <div className="flex items-center gap-3 text-xs">
                  <span className="font-semibold text-zinc-600 dark:text-zinc-400 whitespace-nowrap">
                    Compare Split
                  </span>
                  <input
                    type="range"
                    min={10}
                    max={90}
                    value={compareSplit}
                    onChange={(e) => setCompareSplit(Number(e.target.value))}
                    className="flex-1 accent-yellow-400 cursor-pointer"
                  />
                </div>
              )}

              {/* Exported Result Card */}
              {exportResult && (
                <div className="p-4 rounded-xl border border-emerald-500/40 bg-emerald-50/70 dark:bg-emerald-950/30 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs text-emerald-800 dark:text-emerald-200 font-bold">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <span>
                        {exportResult.fileName} · {exportResult.width}×{exportResult.height} ·{' '}
                        {formatBytes(exportResult.outputSizeBytes)} ({exportResult.bitrateMbps} Mbps)
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={handleDownloadExport}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Save Video</span>
                    </button>
                  </div>
                  <video
                    src={exportResult.url}
                    controls
                    playsInline
                    className="w-full max-h-[260px] rounded-lg bg-black"
                  />
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
