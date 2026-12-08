import React, { useEffect, useRef, useState } from 'react';
import {
  Droplets,
  Eraser,
  Stamp,
  Upload,
  Download,
  ChevronLeft,
  ChevronRight,
  Eye,
  Sparkles,
  CheckCircle2,
  ShieldCheck,
  Loader2,
  Trash2,
  Hash,
} from 'lucide-react';
import { PreviewTarget } from './DocumentPreviewModal';
import { ReadyDownloadPayload } from './RobotDownloadPopup';
import { FieldPreviewButton } from './FieldPreviewButton';
import {
  PdfExcludeBox,
  PdfWatermarkAddOptions,
  PdfWatermarkRemoveEngine,
  PdfWatermarkRemoveResult,
  PdfWatermarkResult,
  applyPdfWatermarkAndNumbers,
  cleanWatermarkImageData,
  removePdfWatermark,
} from '../services/pdfToolkit';
import { renderPdfPages } from '../services/documentParser';

interface PdfWatermarkToolsProps {
  mode: 'remove' | 'add';
  onOpenInCoverStudio: (blob: Blob, fileName: string) => void;
  onError: (msg: string | null) => void;
  onProgress: (prog: { percent: number; status: string } | null) => void;
  isWorking: boolean;
  setIsWorking: (val: boolean) => void;
  onTaskComplete?: (info: {
    headline: string;
    subtext: string;
    statusLabel?: string;
    downloadFile?: ReadyDownloadPayload;
  }) => void;
  onPreviewDocument?: (target: PreviewTarget) => void;
}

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

export const PdfWatermarkTools: React.FC<PdfWatermarkToolsProps> = ({
  mode,
  onOpenInCoverStudio,
  onError,
  onProgress,
  isWorking,
  setIsWorking,
  onTaskComplete,
  onPreviewDocument,
}) => {
  // =========================================================
  // SHARED PDF SOURCE STATE
  // =========================================================
  const rmFileRef = useRef<HTMLInputElement>(null);
  const [rmFile, setRmFile] = useState<File | null>(null);
  const [rmPages, setRmPages] = useState<string[]>([]);
  const [rmCurrentPage, setRmCurrentPage] = useState(1);
  const [rmEngine, setRmEngine] = useState<PdfWatermarkRemoveEngine>('pixel-clean');
  const [luminanceCutoff, setLuminanceCutoff] = useState(172);
  const [textDarkenBoost, setTextDarkenBoost] = useState(45);
  const [useTargetTint, setUseTargetTint] = useState(false);
  const [targetTintHex, setTargetTintHex] = useState('#CBD5E1');
  const [tintSensitivity, setTintSensitivity] = useState(28);
  const [keywords, setKeywords] = useState('CONFIDENTIAL, DRAFT, WATERMARK, SAMPLE, CamScanner');
  const [rmPageRange, setRmPageRange] = useState('');
  const [excludeBoxes, setExcludeBoxes] = useState<PdfExcludeBox[]>([]);
  const [drawBoxStart, setDrawBoxStart] = useState<{ x: number; y: number } | null>(null);
  const [drawBoxCurr, setDrawBoxCurr] = useState<{ x: number; y: number } | null>(null);
  const [cleanedPreviewUrl, setCleanedPreviewUrl] = useState<string | null>(null);
  const [rmResult, setRmResult] = useState<PdfWatermarkRemoveResult | null>(null);

  // =========================================================
  // ADD WATERMARK & PAGE NUMBERS STATE
  // =========================================================
  const addFileRef = useRef<HTMLInputElement>(null);
  const addLogoRef = useRef<HTMLInputElement>(null);
  const [addFile, setAddFile] = useState<File | null>(null);
  const [addPreviewPages, setAddPreviewPages] = useState<string[]>([]);
  const [wmText, setWmText] = useState('CONFIDENTIAL');
  const [wmLayout, setWmLayout] = useState<'diagonal' | 'center' | 'tiled'>('diagonal');
  const [wmFontSize, setWmFontSize] = useState(44);
  const [wmColor, setWmColor] = useState('#64748B');
  const [wmOpacity, setWmOpacity] = useState(0.24);
  const [wmRotation, setWmRotation] = useState(40);
  const [wmLogoUrl, setWmLogoUrl] = useState<string | null>(null);
  const [showPageNumbers, setShowPageNumbers] = useState(true);
  const [pageNumFmt, setPageNumFmt] = useState<'Page X of Y' | 'X / Y' | 'X'>('Page X of Y');
  const [pageNumPos, setPageNumPos] = useState<
    'bottom-right' | 'bottom-center' | 'bottom-left' | 'top-right'
  >('bottom-right');
  const [addPageRange, setAddPageRange] = useState('');
  const [addResult, setAddResult] = useState<PdfWatermarkResult | null>(null);

  const [dirtyFields, setDirtyFields] = useState<Record<string, boolean>>({});
  const [isPreviewingField, setIsPreviewingField] = useState(false);
  const markDirty = (key: string) =>
    setDirtyFields((prev) => (prev[key] ? prev : { ...prev, [key]: true }));

  const loadRemovePdf = async (file: File) => {
    onError(null);
    setRmFile(file);
    setRmResult(null);
    setExcludeBoxes([]);
    setRmCurrentPage(1);
    setIsWorking(true);
    onProgress({ percent: 25, status: 'Rendering PDF preview for watermark inspection...' });
    try {
      const buf = await file.arrayBuffer();
      const pages = await renderPdfPages(buf, 16);
      if (pages.length === 0) throw new Error('No pages readable in PDF.');
      setRmPages(pages);
    } catch (err: any) {
      onError(err?.message || 'Could not load PDF.');
    } finally {
      setIsWorking(false);
      onProgress(null);
    }
  };

  // Live Before/After Preview for Pixel Clean-Up Mode
  useEffect(() => {
    if (mode !== 'remove' || rmEngine !== 'pixel-clean' || !rmPages[rmCurrentPage - 1]) {
      setCleanedPreviewUrl(null);
      return;
    }
    let cancelled = false;
    const img = new Image();
    img.onload = () => {
      if (cancelled) return;
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth || img.width;
      canvas.height = img.naturalHeight || img.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(img, 0, 0);
      const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const pageBoxes = excludeBoxes.filter(
        (b) => b.pageNumber === 'all' || b.pageNumber === rmCurrentPage
      );
      cleanWatermarkImageData(data, {
        luminanceCutoff,
        textDarkenBoost,
        targetTintHex: useTargetTint ? targetTintHex : undefined,
        tintSensitivity: useTargetTint ? tintSensitivity : 0,
        removeLightGreyWatermarks: true,
        excludeBoxes: pageBoxes,
      });
      ctx.putImageData(data, 0, 0);
      if (!cancelled) {
        setCleanedPreviewUrl(canvas.toDataURL('image/jpeg', 0.88));
      }
    };
    img.src = rmPages[rmCurrentPage - 1];
    return () => {
      cancelled = true;
    };
  }, [
    mode,
    rmEngine,
    rmPages,
    rmCurrentPage,
    luminanceCutoff,
    textDarkenBoost,
    useTargetTint,
    targetTintHex,
    tintSensitivity,
    excludeBoxes,
  ]);

  const handleRunRemoveWatermark = async () => {
    if (!rmFile) return;
    onError(null);
    setRmResult(null);
    setIsWorking(true);
    try {
      const res = await removePdfWatermark(
        rmFile,
        {
          engine: rmEngine,
          luminanceCutoff,
          textDarkenBoost,
          targetTintHex: useTargetTint ? targetTintHex : undefined,
          tintSensitivity: useTargetTint ? tintSensitivity : 0,
          removeLightGreyWatermarks: true,
          watermarkKeywords: keywords,
          pageRangeExpr: rmPageRange,
          excludeBoxes,
        },
        (percent, status) => onProgress({ percent, status })
      );
      setRmResult(res);
      onTaskComplete?.({
        headline: 'PDF Watermark Removed',
        subtext: `Cleaned ${res.cleanedPages} page(s) in ${res.fileName}`,
        statusLabel: 'Watermark Removal Complete',
        downloadFile: {
          blob: res.blob,
          fileName: res.fileName,
          fileSizeBytes: res.blob.size,
          toolLabel: 'Watermark Remover',
        },
      });
    } catch (err: any) {
      onError(err?.message || 'Failed to remove PDF watermark.');
    } finally {
      setIsWorking(false);
    }
  };

  const loadAddWatermarkPdf = async (file: File) => {
    onError(null);
    setAddFile(file);
    setAddResult(null);
    setIsWorking(true);
    onProgress({ percent: 30, status: 'Reading PDF pages...' });
    try {
      const buf = await file.arrayBuffer();
      const pages = await renderPdfPages(buf, 5);
      setAddPreviewPages(pages);
    } catch (err: any) {
      onError(err?.message || 'Could not load PDF.');
    } finally {
      setIsWorking(false);
      onProgress(null);
    }
  };

  const handleRunAddWatermark = async () => {
    if (!addFile) return;
    onError(null);
    setAddResult(null);
    setIsWorking(true);
    try {
      const opts: PdfWatermarkAddOptions = {
        watermarkText: wmText,
        layout: wmLayout,
        fontSize: wmFontSize,
        colorHex: wmColor,
        opacity: wmOpacity,
        rotationDeg: wmRotation,
        logoDataUrl: wmLogoUrl,
        logoScale: 0.24,
        showPageNumbers,
        pageNumberFormat: pageNumFmt,
        pageNumberPosition: pageNumPos,
        pageRangeExpr: addPageRange,
      };
      const res = await applyPdfWatermarkAndNumbers(addFile, opts, (percent, status) =>
        onProgress({ percent, status })
      );
      setAddResult(res);
      onTaskComplete?.({
        headline: 'PDF Watermark & Page Numbers Added',
        subtext: `${res.processedPages} page(s) stamped cleanly in ${res.fileName}`,
        statusLabel: 'PDF Stamping Complete',
        downloadFile: {
          blob: res.blob,
          fileName: res.fileName,
          fileSizeBytes: res.blob.size,
          toolLabel: 'Watermark & Page #',
        },
      });
    } catch (err: any) {
      onError(err?.message || 'Failed to apply PDF watermark.');
    } finally {
      setIsWorking(false);
    }
  };

  const handlePreviewRemoveWatermark = async () => {
    if (!onPreviewDocument) return;
    if (!rmFile) {
      onError('Upload a PDF file first to preview watermark removal.');
      return;
    }
    onError(null);
    setIsPreviewingField(true);
    try {
      const res = await removePdfWatermark(
        rmFile,
        {
          engine: rmEngine,
          luminanceCutoff,
          textDarkenBoost,
          targetTintHex: useTargetTint ? targetTintHex : undefined,
          tintSensitivity: useTargetTint ? tintSensitivity : 0,
          removeLightGreyWatermarks: true,
          watermarkKeywords: keywords,
          pageRangeExpr: rmPageRange,
          excludeBoxes,
        },
        (percent, status) => onProgress({ percent, status })
      );
      setRmResult(res);
      onPreviewDocument({
        title: res.fileName,
        fileName: res.fileName,
        blob: res.blob,
        subtitle: `${res.cleanedPages} cleaned pages preview`,
      });
    } catch (err: any) {
      onError(err?.message || 'Could not preview cleaned PDF.');
    } finally {
      setIsPreviewingField(false);
      onProgress(null);
    }
  };

  const handlePreviewAddWatermark = async () => {
    if (!onPreviewDocument) return;
    if (!addFile) {
      onError('Upload a PDF file first to preview your watermark & page numbers.');
      return;
    }
    onError(null);
    setIsPreviewingField(true);
    try {
      const opts: PdfWatermarkAddOptions = {
        watermarkText: wmText,
        layout: wmLayout,
        fontSize: wmFontSize,
        colorHex: wmColor,
        opacity: wmOpacity,
        rotationDeg: wmRotation,
        logoDataUrl: wmLogoUrl,
        logoScale: 0.24,
        showPageNumbers,
        pageNumberFormat: pageNumFmt,
        pageNumberPosition: pageNumPos,
        pageRangeExpr: addPageRange,
      };
      const res = await applyPdfWatermarkAndNumbers(addFile, opts, (percent, status) =>
        onProgress({ percent, status })
      );
      setAddResult(res);
      onPreviewDocument({
        title: res.fileName,
        fileName: res.fileName,
        blob: res.blob,
        subtitle: `${res.processedPages} stamped pages preview`,
      });
    } catch (err: any) {
      onError(err?.message || 'Could not preview watermarked PDF.');
    } finally {
      setIsPreviewingField(false);
      onProgress(null);
    }
  };

  if (mode === 'remove') {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-5 bg-white dark:bg-[var(--pl-surface)] border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-zinc-900 dark:text-white flex items-center gap-1.5">
              <Eraser className="w-4 h-4 text-amber-600 dark:text-yellow-400" />
              <span>PDF Watermark Remover</span>
            </h2>
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
              <ShieldCheck className="w-3 h-3 shrink-0" />
              <span>Local</span>
            </span>
          </div>

          <input
            ref={rmFileRef}
            type="file"
            accept=".pdf"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void loadRemovePdf(f);
              e.target.value = '';
            }}
          />

          {rmFile ? (
            <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60 text-xs">
              <div className="min-w-0 flex items-center gap-2">
                <Eraser className="w-4 h-4 text-amber-600 dark:text-yellow-400 shrink-0" />
                <span className="font-bold text-zinc-900 dark:text-white truncate">{rmFile.name}</span>
                <span className="text-[11px] text-zinc-500 tabular-nums shrink-0">{rmPages.length}p</span>
              </div>
              <button
                type="button"
                onClick={() => rmFileRef.current?.click()}
                className="px-2.5 py-1 rounded-lg border border-zinc-300 dark:border-zinc-700 hover:border-yellow-400 text-[11px] font-bold cursor-pointer shrink-0"
              >
                Replace
              </button>
            </div>
          ) : (
            <div
              role="button"
              tabIndex={0}
              onClick={() => rmFileRef.current?.click()}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') rmFileRef.current?.click();
              }}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const f = e.dataTransfer.files?.[0];
                if (f && f.name.toLowerCase().endsWith('.pdf')) void loadRemovePdf(f);
              }}
              className="w-full p-4 rounded-xl border-2 border-dashed border-zinc-300 dark:border-zinc-700 hover:border-yellow-400 bg-zinc-50/70 dark:bg-zinc-950/60 text-center cursor-pointer transition-colors"
            >
              <Upload className="w-5 h-5 text-amber-600 dark:text-yellow-400 mx-auto mb-1" />
              <p className="text-xs font-bold text-zinc-900 dark:text-white">
                Click or drop PDF to clean watermarks
              </p>
            </div>
          )}

          {/* Engine Selector */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                Removal Method
              </span>
              <FieldPreviewButton
                visible={Boolean(dirtyFields['rm-engine']) && Boolean(onPreviewDocument)}
                loading={isPreviewingField}
                onClick={() => void handlePreviewRemoveWatermark()}
              />
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setRmEngine('pixel-clean');
                  setRmResult(null);
                  markDirty('rm-engine');
                }}
                className={`p-2 rounded-xl border text-left cursor-pointer transition-colors ${
                  rmEngine === 'pixel-clean'
                    ? 'border-yellow-400 bg-yellow-400/15 text-zinc-950 dark:text-white'
                    : 'border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400'
                }`}
              >
                <p className="text-xs font-bold">Smart Pixel Clean</p>
                <p className="text-[11px] opacity-80">Erases scanned stamps</p>
              </button>
              <button
                type="button"
                onClick={() => {
                  setRmEngine('vector-layer');
                  setRmResult(null);
                  markDirty('rm-engine');
                }}
                className={`p-2 rounded-xl border text-left cursor-pointer transition-colors ${
                  rmEngine === 'vector-layer'
                    ? 'border-yellow-400 bg-yellow-400/15 text-zinc-950 dark:text-white'
                    : 'border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400'
                }`}
              >
                <p className="text-xs font-bold">Vector Stream Strip</p>
                <p className="text-[11px] opacity-80">Strips digital layers</p>
              </button>
            </div>
          </div>

          {rmEngine === 'pixel-clean' ? (
            <div className="space-y-2.5 text-xs">
              <div>
                <div className="flex items-center justify-between gap-2 text-zinc-600 dark:text-zinc-400 mb-1">
                  <span>Watermark Lightness Cutoff</span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold tabular-nums">{luminanceCutoff}</span>
                    <FieldPreviewButton
                      visible={Boolean(dirtyFields['rm-cutoff']) && Boolean(onPreviewDocument)}
                      loading={isPreviewingField}
                      onClick={() => void handlePreviewRemoveWatermark()}
                    />
                  </div>
                </div>
                <input
                  type="range"
                  min={120}
                  max={240}
                  value={luminanceCutoff}
                  onChange={(e) => {
                    setLuminanceCutoff(Number(e.target.value));
                    setRmResult(null);
                    markDirty('rm-cutoff');
                  }}
                  className="w-full accent-yellow-400 cursor-pointer"
                />
                <p className="text-[11px] text-zinc-500">
                  Lower values remove darker grey watermarks; raise if light body text fades.
                </p>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 text-zinc-600 dark:text-zinc-400 mb-1">
                  <span>Body Text Ink Boost</span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold tabular-nums">{textDarkenBoost}%</span>
                    <FieldPreviewButton
                      visible={Boolean(dirtyFields['rm-boost']) && Boolean(onPreviewDocument)}
                      loading={isPreviewingField}
                      onClick={() => void handlePreviewRemoveWatermark()}
                    />
                  </div>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={textDarkenBoost}
                  onChange={(e) => {
                    setTextDarkenBoost(Number(e.target.value));
                    setRmResult(null);
                    markDirty('rm-boost');
                  }}
                  className="w-full accent-yellow-400 cursor-pointer"
                />
              </div>

              <div className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="flex items-center gap-2 cursor-pointer flex-1 min-w-0">
                    <input
                      type="checkbox"
                      checked={useTargetTint}
                      onChange={(e) => {
                        setUseTargetTint(e.target.checked);
                        setRmResult(null);
                        markDirty('rm-tint');
                      }}
                      className="accent-yellow-400 shrink-0"
                    />
                    <span className="font-semibold text-zinc-800 dark:text-zinc-200 truncate">
                      Target Colored Watermark Tint
                    </span>
                  </label>
                  <FieldPreviewButton
                    visible={Boolean(dirtyFields['rm-tint']) && Boolean(onPreviewDocument)}
                    loading={isPreviewingField}
                    onClick={() => void handlePreviewRemoveWatermark()}
                  />
                </div>
                {useTargetTint && (
                  <div className="flex items-center gap-3 pt-1">
                    <input
                      type="color"
                      value={targetTintHex}
                      onChange={(e) => {
                        setTargetTintHex(e.target.value);
                        setRmResult(null);
                        markDirty('rm-tint');
                      }}
                      className="w-8 h-8 rounded border-0 bg-transparent cursor-pointer"
                    />
                    <div className="flex-1">
                      <div className="flex justify-between text-[11px] text-zinc-500">
                        <span>Tint Tolerance</span>
                        <span className="font-mono tabular-nums">{tintSensitivity}</span>
                      </div>
                      <input
                        type="range"
                        min={10}
                        max={75}
                        value={tintSensitivity}
                        onChange={(e) => {
                          setTintSensitivity(Number(e.target.value));
                          setRmResult(null);
                          markDirty('rm-tint');
                        }}
                        className="w-full accent-yellow-400 cursor-pointer"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <label className="block font-semibold text-zinc-700 dark:text-zinc-300">
                  Watermark Text Keywords to Strip (comma-separated)
                </label>
                <FieldPreviewButton
                  visible={Boolean(dirtyFields['rm-keywords']) && Boolean(onPreviewDocument)}
                  loading={isPreviewingField}
                  onClick={() => void handlePreviewRemoveWatermark()}
                />
              </div>
              <input
                type="text"
                value={keywords}
                onChange={(e) => {
                  setKeywords(e.target.value);
                  setRmResult(null);
                  markDirty('rm-keywords');
                }}
                className="w-full px-3 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs font-mono"
              />
            </div>
          )}

          <div className="space-y-1.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <label className="block font-semibold text-zinc-700 dark:text-zinc-300">
                Page Range (blank = all pages, e.g. 1-3, 5)
              </label>
              <FieldPreviewButton
                visible={Boolean(dirtyFields['rm-range']) && Boolean(onPreviewDocument)}
                loading={isPreviewingField}
                onClick={() => void handlePreviewRemoveWatermark()}
              />
            </div>
            <input
              type="text"
              value={rmPageRange}
              onChange={(e) => {
                setRmPageRange(e.target.value);
                setRmResult(null);
                markDirty('rm-range');
              }}
              placeholder="All pages"
              className="w-full px-3 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs font-mono"
            />
          </div>

          {excludeBoxes.length > 0 && (
            <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs">
              <span className="font-medium text-zinc-700 dark:text-zinc-300">
                {excludeBoxes.length} corner/logo erase box(es) active
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <FieldPreviewButton
                  visible={Boolean(dirtyFields['rm-boxes']) && Boolean(onPreviewDocument)}
                  loading={isPreviewingField}
                  onClick={() => void handlePreviewRemoveWatermark()}
                />
                <button
                  type="button"
                  onClick={() => {
                    setExcludeBoxes([]);
                    setRmResult(null);
                    markDirty('rm-boxes');
                  }}
                  className="text-red-500 hover:underline inline-flex items-center gap-1 cursor-pointer font-semibold"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>Clear</span>
                </button>
              </div>
            </div>
          )}

          <button
            type="button"
            disabled={!rmFile || isWorking}
            onClick={handleRunRemoveWatermark}
            className="w-full py-2.5 px-4 rounded-xl bg-yellow-400 hover:bg-yellow-300 disabled:opacity-45 text-black font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            {isWorking ? <Loader2 className="w-4 h-4 animate-spin" /> : <Eraser className="w-4 h-4" />}
            <span>Remove Watermark &amp; Export PDF</span>
          </button>

          {rmResult && (
            <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-500/35 space-y-2 text-xs">
              <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300 font-semibold">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>
                  {rmResult.fileName} ({formatBytes(rmResult.blob.size)})
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {onPreviewDocument && (
                  <button
                    type="button"
                    onClick={() =>
                      onPreviewDocument({
                        title: rmResult.fileName,
                        fileName: rmResult.fileName,
                        blob: rmResult.blob,
                        subtitle: `${rmResult.cleanedPages} cleaned pages`,
                      })
                    }
                    className="px-2.5 py-1.5 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 hover:border-yellow-400 text-zinc-800 dark:text-zinc-100 font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Preview</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => triggerDownload(rmResult.blob, rmResult.fileName)}
                  className="flex-1 px-3 py-1.5 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-black font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenInCoverStudio(rmResult.blob, rmResult.fileName)}
                  className="px-2.5 py-1.5 rounded-xl bg-zinc-900 dark:bg-zinc-800 hover:bg-zinc-800 dark:hover:bg-zinc-700 border border-zinc-800 dark:border-zinc-700 text-yellow-400 font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>QR Cover</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Right Side: Live Before/After & Manual Corner Box Eraser */}
        <div className="lg:col-span-7 bg-white dark:bg-[var(--pl-surface)] border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-zinc-900 dark:text-white">
                {rmEngine === 'pixel-clean'
                  ? 'Before & After · Drag Box to Erase Corner Badges'
                  : 'Page Inspector · Drag Box to Whiteout Stamps'}
              </h3>
            </div>
            {rmPages.length > 0 && (
              <div className="flex items-center gap-1.5 shrink-0 text-xs">
                <button
                  type="button"
                  disabled={rmCurrentPage <= 1}
                  onClick={() => setRmCurrentPage((p) => Math.max(1, p - 1))}
                  className="p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 disabled:opacity-35 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="font-mono font-bold tabular-nums px-1">
                  {rmCurrentPage}/{rmPages.length}
                </span>
                <button
                  type="button"
                  disabled={rmCurrentPage >= rmPages.length}
                  onClick={() => setRmCurrentPage((p) => Math.min(rmPages.length, p + 1))}
                  className="p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 disabled:opacity-35 cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          {rmPages[rmCurrentPage - 1] ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <p className="text-[11px] font-semibold text-zinc-500 uppercase tracking-wider">
                  Original Page (Drag to Erase Corner Logo)
                </p>
                <div
                  onPointerDown={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    const x = (e.clientX - rect.left) / rect.width;
                    const y = (e.clientY - rect.top) / rect.height;
                    setDrawBoxStart({ x, y });
                    setDrawBoxCurr({ x, y });
                  }}
                  onPointerMove={(e) => {
                    if (!drawBoxStart) return;
                    const rect = e.currentTarget.getBoundingClientRect();
                    setDrawBoxCurr({
                      x: Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
                      y: Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)),
                    });
                  }}
                  onPointerUp={() => {
                    if (drawBoxStart && drawBoxCurr) {
                      const xFraction = Math.min(drawBoxStart.x, drawBoxCurr.x);
                      const yFraction = Math.min(drawBoxStart.y, drawBoxCurr.y);
                      const widthFraction = Math.abs(drawBoxCurr.x - drawBoxStart.x);
                      const heightFraction = Math.abs(drawBoxCurr.y - drawBoxStart.y);
                      if (widthFraction > 0.02 && heightFraction > 0.015) {
                        setExcludeBoxes((prev) => [
                          ...prev,
                          {
                            id: `ex_${Date.now()}`,
                            pageNumber: 'all',
                            xFraction,
                            yFraction,
                            widthFraction,
                            heightFraction,
                          },
                        ]);
                        setRmResult(null);
                        markDirty('rm-boxes');
                      }
                    }
                    setDrawBoxStart(null);
                    setDrawBoxCurr(null);
                  }}
                  className="relative rounded-xl border border-zinc-200 dark:border-zinc-800 overflow-hidden bg-white cursor-crosshair select-none touch-none"
                >
                  <img
                    src={rmPages[rmCurrentPage - 1]}
                    alt="Original PDF page"
                    className="w-full h-auto block pointer-events-none"
                  />
                  {excludeBoxes.map((b) => (
                    <div
                      key={b.id}
                      style={{
                        left: `${b.xFraction * 100}%`,
                        top: `${b.yFraction * 100}%`,
                        width: `${b.widthFraction * 100}%`,
                        height: `${b.heightFraction * 100}%`,
                      }}
                      className="absolute bg-white/80 border border-dashed border-red-500 pointer-events-none"
                    />
                  ))}
                  {drawBoxStart && drawBoxCurr && (
                    <div
                      style={{
                        left: `${Math.min(drawBoxStart.x, drawBoxCurr.x) * 100}%`,
                        top: `${Math.min(drawBoxStart.y, drawBoxCurr.y) * 100}%`,
                        width: `${Math.abs(drawBoxCurr.x - drawBoxStart.x) * 100}%`,
                        height: `${Math.abs(drawBoxCurr.y - drawBoxStart.y) * 100}%`,
                      }}
                      className="absolute border-2 border-yellow-400 bg-yellow-400/20 pointer-events-none"
                    />
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider">
                  {rmEngine === 'pixel-clean' ? 'Live Cleaned Result' : 'Vector Strip Target'}
                </p>
                <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 overflow-hidden bg-white">
                  <img
                    src={
                      rmEngine === 'pixel-clean' && cleanedPreviewUrl
                        ? cleanedPreviewUrl
                        : rmPages[rmCurrentPage - 1]
                    }
                    alt="Cleaned PDF page preview"
                    className="w-full h-auto block"
                  />
                </div>
              </div>
            </div>
          ) : (
            <div
              onClick={() => rmFileRef.current?.click()}
              className="min-h-[220px] border-2 border-dashed border-zinc-200 dark:border-zinc-800 rounded-xl flex flex-col items-center justify-center p-5 text-center cursor-pointer"
            >
              <Droplets className="w-8 h-8 text-zinc-400 dark:text-zinc-600 mb-2" />
              <p className="text-xs text-zinc-500 max-w-xs">
                Upload a watermarked PDF on the left to tune cleanup or drag boxes over corner logos.
              </p>
            </div>
          )}
        </div>
      </div>
    );
  }

  // MODE === 'add' (Add Watermark & Page Numbers to PDF)
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
      <div className="lg:col-span-5 bg-white dark:bg-[var(--pl-surface)] border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-zinc-900 dark:text-white flex items-center gap-1.5">
            <Stamp className="w-4 h-4 text-amber-600 dark:text-yellow-400" />
            <span>Watermark &amp; Page Numbers</span>
          </h2>
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
            <ShieldCheck className="w-3 h-3 shrink-0" />
            <span>Local</span>
          </span>
        </div>

        <input
          ref={addFileRef}
          type="file"
          accept=".pdf"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void loadAddWatermarkPdf(f);
            e.target.value = '';
          }}
        />
        <input
          ref={addLogoRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            const reader = new FileReader();
            reader.onload = (ev) => {
              setWmLogoUrl(String(ev.target?.result || ''));
              setAddResult(null);
              markDirty('add-color');
            };
            reader.readAsDataURL(f);
            e.target.value = '';
          }}
        />

        {addFile ? (
          <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60 text-xs">
            <div className="min-w-0 flex items-center gap-2">
              <Stamp className="w-4 h-4 text-amber-600 dark:text-yellow-400 shrink-0" />
              <span className="font-bold text-zinc-900 dark:text-white truncate">{addFile.name}</span>
              <span className="text-[11px] text-zinc-500 tabular-nums shrink-0">{formatBytes(addFile.size)}</span>
            </div>
            <button
              type="button"
              onClick={() => addFileRef.current?.click()}
              className="px-2.5 py-1 rounded-lg border border-zinc-300 dark:border-zinc-700 hover:border-yellow-400 text-[11px] font-bold cursor-pointer shrink-0"
            >
              Replace
            </button>
          </div>
        ) : (
          <div
            role="button"
            tabIndex={0}
            onClick={() => addFileRef.current?.click()}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') addFileRef.current?.click();
            }}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const f = e.dataTransfer.files?.[0];
              if (f && f.name.toLowerCase().endsWith('.pdf')) void loadAddWatermarkPdf(f);
            }}
            className="w-full p-4 rounded-xl border-2 border-dashed border-zinc-300 dark:border-zinc-700 hover:border-yellow-400 bg-zinc-50/70 dark:bg-zinc-950/60 text-center cursor-pointer transition-colors"
          >
            <Upload className="w-5 h-5 text-amber-600 dark:text-yellow-400 mx-auto mb-1" />
            <p className="text-xs font-bold text-zinc-900 dark:text-white">
              Click or drop target PDF file
            </p>
          </div>
        )}

        <div className="space-y-2.5 text-xs">
          <div>
            <div className="flex items-center justify-between gap-2 mb-1">
              <label className="block font-semibold text-zinc-700 dark:text-zinc-300">
                Watermark Text
              </label>
              <FieldPreviewButton
                visible={Boolean(dirtyFields['add-text']) && Boolean(onPreviewDocument)}
                loading={isPreviewingField}
                onClick={() => void handlePreviewAddWatermark()}
              />
            </div>
            <input
              type="text"
              value={wmText}
              onChange={(e) => {
                setWmText(e.target.value);
                setAddResult(null);
                markDirty('add-text');
              }}
              placeholder="e.g. CONFIDENTIAL, DRAFT, UNIVERSITY COPY"
              className="w-full px-3 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs"
            />
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-zinc-700 dark:text-zinc-300">Layout Style</span>
              <FieldPreviewButton
                visible={Boolean(dirtyFields['add-layout']) && Boolean(onPreviewDocument)}
                loading={isPreviewingField}
                onClick={() => void handlePreviewAddWatermark()}
              />
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {(['diagonal', 'center', 'tiled'] as const).map((lay) => (
                <button
                  key={lay}
                  type="button"
                  onClick={() => {
                    setWmLayout(lay);
                    setAddResult(null);
                    markDirty('add-layout');
                  }}
                  className={`py-2 rounded-lg border text-xs font-semibold capitalize cursor-pointer ${
                    wmLayout === lay
                      ? 'border-yellow-400 bg-yellow-400 text-black font-bold'
                      : 'border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400'
                  }`}
                >
                  {lay}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <div className="flex items-center justify-between gap-1 text-zinc-600 dark:text-zinc-400 mb-1">
                <span>Font Size</span>
                <div className="flex items-center gap-1.5">
                  <span className="font-mono font-bold tabular-nums">{wmFontSize}pt</span>
                  <FieldPreviewButton
                    visible={Boolean(dirtyFields['add-size']) && Boolean(onPreviewDocument)}
                    loading={isPreviewingField}
                    onClick={() => void handlePreviewAddWatermark()}
                  />
                </div>
              </div>
              <input
                type="range"
                min={14}
                max={88}
                value={wmFontSize}
                onChange={(e) => {
                  setWmFontSize(Number(e.target.value));
                  setAddResult(null);
                  markDirty('add-size');
                }}
                className="w-full accent-yellow-400 cursor-pointer"
              />
            </div>

            <div>
              <div className="flex items-center justify-between gap-1 text-zinc-600 dark:text-zinc-400 mb-1">
                <span>Opacity</span>
                <div className="flex items-center gap-1.5">
                  <span className="font-mono font-bold tabular-nums">
                    {Math.round(wmOpacity * 100)}%
                  </span>
                  <FieldPreviewButton
                    visible={Boolean(dirtyFields['add-opacity']) && Boolean(onPreviewDocument)}
                    loading={isPreviewingField}
                    onClick={() => void handlePreviewAddWatermark()}
                  />
                </div>
              </div>
              <input
                type="range"
                min={8}
                max={85}
                value={Math.round(wmOpacity * 100)}
                onChange={(e) => {
                  setWmOpacity(Number(e.target.value) / 100);
                  setAddResult(null);
                  markDirty('add-opacity');
                }}
                className="w-full accent-yellow-400 cursor-pointer"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-zinc-600 dark:text-zinc-400">Text Color</span>
              <input
                type="color"
                value={wmColor}
                onChange={(e) => {
                  setWmColor(e.target.value);
                  setAddResult(null);
                  markDirty('add-color');
                }}
                className="w-7 h-7 rounded cursor-pointer border-0 bg-transparent"
              />
            </div>
            <div className="flex items-center gap-2">
              <FieldPreviewButton
                visible={Boolean(dirtyFields['add-color']) && Boolean(onPreviewDocument)}
                loading={isPreviewingField}
                onClick={() => void handlePreviewAddWatermark()}
              />
              <button
                type="button"
                onClick={() => {
                  if (wmLogoUrl) {
                    setWmLogoUrl(null);
                    setAddResult(null);
                    markDirty('add-color');
                  } else {
                    addLogoRef.current?.click();
                  }
                }}
                className="px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 hover:border-yellow-400 font-semibold cursor-pointer"
              >
                {wmLogoUrl ? 'Remove Logo Watermark' : '+ Image Logo Watermark'}
              </button>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <label className="flex items-center gap-2 cursor-pointer flex-1 min-w-0">
                <input
                  type="checkbox"
                  checked={showPageNumbers}
                  onChange={(e) => {
                    setShowPageNumbers(e.target.checked);
                    setAddResult(null);
                    markDirty('add-pagenum');
                  }}
                  className="accent-yellow-400 shrink-0"
                />
                <span className="font-semibold text-zinc-800 dark:text-zinc-200 inline-flex items-center gap-1.5 truncate">
                  <Hash className="w-3.5 h-3.5 text-amber-600 dark:text-yellow-400 shrink-0" />
                  <span>Stamp Page Numbers</span>
                </span>
              </label>
              <FieldPreviewButton
                visible={Boolean(dirtyFields['add-pagenum']) && Boolean(onPreviewDocument)}
                loading={isPreviewingField}
                onClick={() => void handlePreviewAddWatermark()}
              />
            </div>

            {showPageNumbers && (
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={pageNumFmt}
                  onChange={(e) => {
                    setPageNumFmt(e.target.value as any);
                    setAddResult(null);
                    markDirty('add-pagenum');
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs"
                >
                  <option value="Page X of Y">Page 1 of N</option>
                  <option value="X / Y">1 / N</option>
                  <option value="X">1</option>
                </select>
                <select
                  value={pageNumPos}
                  onChange={(e) => {
                    setPageNumPos(e.target.value as any);
                    setAddResult(null);
                    markDirty('add-pagenum');
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs"
                >
                  <option value="bottom-right">Bottom Right</option>
                  <option value="bottom-center">Bottom Center</option>
                  <option value="bottom-left">Bottom Left</option>
                  <option value="top-right">Top Right</option>
                </select>
              </div>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between gap-2 mb-1">
              <label className="block font-semibold text-zinc-700 dark:text-zinc-300">
                Target Pages (optional, e.g. 1-5)
              </label>
              <FieldPreviewButton
                visible={Boolean(dirtyFields['add-range']) && Boolean(onPreviewDocument)}
                loading={isPreviewingField}
                onClick={() => void handlePreviewAddWatermark()}
              />
            </div>
            <input
              type="text"
              value={addPageRange}
              onChange={(e) => {
                setAddPageRange(e.target.value);
                setAddResult(null);
                markDirty('add-range');
              }}
              placeholder="All pages"
              className="w-full px-3 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs font-mono"
            />
          </div>
        </div>

        <button
          type="button"
          disabled={!addFile || isWorking}
          onClick={handleRunAddWatermark}
          className="w-full py-2.5 px-4 rounded-xl bg-yellow-400 hover:bg-yellow-300 disabled:opacity-45 text-black font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition-colors"
        >
          {isWorking ? <Loader2 className="w-4 h-4 animate-spin" /> : <Stamp className="w-4 h-4" />}
          <span>Apply Watermark &amp; Export PDF</span>
        </button>

        {addResult && (
          <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-500/35 space-y-2 text-xs">
            <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300 font-semibold">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>
                {addResult.fileName} ({formatBytes(addResult.blob.size)})
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {onPreviewDocument && (
                <button
                  type="button"
                  onClick={() =>
                    onPreviewDocument({
                      title: addResult.fileName,
                      fileName: addResult.fileName,
                      blob: addResult.blob,
                      subtitle: `${addResult.processedPages} pages stamped`,
                    })
                  }
                  className="px-2.5 py-1.5 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 hover:border-yellow-400 text-zinc-800 dark:text-zinc-100 font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Preview</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => triggerDownload(addResult.blob, addResult.fileName)}
                className="flex-1 px-3 py-1.5 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-black font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenInCoverStudio(addResult.blob, addResult.fileName)}
                className="px-2.5 py-1.5 rounded-xl bg-zinc-900 dark:bg-zinc-800 hover:bg-zinc-800 dark:hover:bg-zinc-700 border border-zinc-800 dark:border-zinc-700 text-yellow-400 font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>QR Cover</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Right Live Overlay Preview */}
      <div className="lg:col-span-7 bg-white dark:bg-[var(--pl-surface)] border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 space-y-3">
        <h3 className="text-sm font-bold text-zinc-900 dark:text-white">
          Live Stamp &amp; Page Number Preview
        </h3>
        <div className="bg-zinc-100 dark:bg-zinc-950 rounded-xl p-4 flex justify-center">
          <div className="relative w-full max-w-[440px] aspect-[595/842] bg-white rounded-lg shadow-lg border border-zinc-200 overflow-hidden flex items-center justify-center">
            {addPreviewPages[0] ? (
              <img
                src={addPreviewPages[0]}
                alt="Target PDF page 1"
                className="w-full h-full object-contain"
              />
            ) : (
              <div className="p-8 space-y-3 w-full opacity-45">
                <div className="h-4 w-2/3 bg-zinc-300 rounded" />
                <div className="h-3 w-full bg-zinc-200 rounded" />
                <div className="h-3 w-5/6 bg-zinc-200 rounded" />
                <div className="h-3 w-4/5 bg-zinc-200 rounded" />
                <div className="h-32 w-full bg-zinc-100 rounded border border-zinc-200" />
                <div className="h-3 w-3/4 bg-zinc-200 rounded" />
              </div>
            )}

            {wmLogoUrl && (
              <img
                src={wmLogoUrl}
                alt="Watermark logo preview"
                style={{ opacity: wmOpacity }}
                className="absolute w-1/4 h-auto object-contain pointer-events-none"
              />
            )}

            {wmText.trim() && (
              <div
                style={{ opacity: wmOpacity, color: wmColor }}
                className="absolute inset-0 pointer-events-none flex items-center justify-center p-4"
              >
                {wmLayout === 'tiled' ? (
                  <div className="grid grid-cols-2 gap-10 w-full text-center">
                    {Array.from({ length: 6 }).map((_, i) => (
                      <span
                        key={i}
                        style={{
                          fontSize: `${Math.max(10, wmFontSize * 0.45)}px`,
                          transform: `rotate(${-wmRotation}deg)`,
                        }}
                        className="font-bold tracking-wider truncate"
                      >
                        {wmText}
                      </span>
                    ))}
                  </div>
                ) : (
                  <span
                    style={{
                      fontSize: `${Math.max(12, wmFontSize * 0.65)}px`,
                      transform:
                        wmLayout === 'center' ? 'none' : `rotate(${-wmRotation}deg)`,
                    }}
                    className="font-bold tracking-wider text-center"
                  >
                    {wmText}
                  </span>
                )}
              </div>
            )}

            {showPageNumbers && (
              <div
                className={`absolute text-[11px] font-mono text-zinc-600 px-4 py-2.5 pointer-events-none ${
                  pageNumPos === 'top-right'
                    ? 'top-0 right-0'
                    : pageNumPos === 'bottom-center'
                    ? 'bottom-0 inset-x-0 text-center'
                    : pageNumPos === 'bottom-left'
                    ? 'bottom-0 left-0'
                    : 'bottom-0 right-0'
                }`}
              >
                {pageNumFmt === 'Page X of Y'
                  ? 'Page 1 of 4'
                  : pageNumFmt === 'X / Y'
                  ? '1 / 4'
                  : '1'}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
