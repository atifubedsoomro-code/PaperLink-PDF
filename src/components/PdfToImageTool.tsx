import React, { useRef, useState } from 'react';
import {
  FileImage,
  Upload,
  Download,
  Archive,
  CheckCircle2,
  Loader2,
  Sliders,
  Eye,
  ShieldCheck,
} from 'lucide-react';
import { PreviewTarget } from './DocumentPreviewModal';
import { ReadyDownloadPayload } from './RobotDownloadPopup';
import { FieldPreviewButton } from './FieldPreviewButton';
import {
  PdfRenderedImagePage,
  PdfToImageFormat,
  PdfToImageResult,
  PdfToImageScale,
  convertPdfToImages,
} from '../services/imageToolkit';
import { validateUploadedFile } from '../services/fileValidation';

interface PdfToImageToolProps {
  onError: (msg: string | null) => void;
  onProgress: (prog: { percent: number; status: string } | null) => void;
  isWorking: boolean;
  setIsWorking: (val: boolean) => void;
  onSendImageToTool?: (file: File, targetTool: 'bg-remove' | 'resize' | 'convert' | 'crop' | 'filters') => void;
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
  URL.revokeObjectURL(url);
}

export const PdfToImageTool: React.FC<PdfToImageToolProps> = ({
  onError,
  onProgress,
  isWorking,
  setIsWorking,
  onSendImageToTool,
  onTaskComplete,
  onPreviewDocument,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [format, setFormat] = useState<PdfToImageFormat>('png');
  const [scale, setScale] = useState<PdfToImageScale>(2);
  const [quality, setQuality] = useState<number>(0.92);
  const [pageRangeExpr, setPageRangeExpr] = useState<string>('all');
  const [transparentBg, setTransparentBg] = useState<boolean>(false);
  const [result, setResult] = useState<PdfToImageResult | null>(null);
  const [dirtyFields, setDirtyFields] = useState<Record<string, boolean>>({});
  const [isPreviewingField, setIsPreviewingField] = useState<boolean>(false);

  const markDirty = (key: string) => {
    setDirtyFields((prev) => (prev[key] ? prev : { ...prev, [key]: true }));
  };

  const handleSelectFile = async (file: File) => {
    onError(null);
    onProgress(null);
    const check = await validateUploadedFile(file, ['pdf']);
    if (!check.ok) {
      setPdfFile(null);
      onError(check.error || `"${file.name}" is not a valid PDF.`);
      return;
    }
    setPdfFile(file);
    setResult(null);
  };

  const handleRun = async () => {
    if (!pdfFile) return;
    onError(null);
    setResult(null);
    setIsWorking(true);
    try {
      const res = await convertPdfToImages(
        pdfFile,
        {
          format,
          scale,
          quality,
          pageRangeExpr,
          transparentBg: format !== 'jpg' && transparentBg,
        },
        (percent, status) => onProgress({ percent, status })
      );
      setResult(res);
      const outBlob = res.zipBlob || res.pages[0]?.blob;
      const outName = res.zipBlob ? res.zipFileName : res.pages[0]?.fileName || `page.${res.format}`;
      onTaskComplete?.({
        headline: `Rendered ${res.pages.length} PDF Page${res.pages.length === 1 ? '' : 's'} to ${res.format.toUpperCase()}`,
        subtext: res.zipBlob
          ? `Ready for individual save or ${res.pages.length}-image ZIP download`
          : `Ready for instant download or Image Studio editing`,
        statusLabel: 'PDF to Image Complete',
        downloadFile: outBlob
          ? {
              blob: outBlob,
              fileName: outName,
              fileSizeBytes: outBlob.size,
              toolLabel: 'PDF to Image',
            }
          : undefined,
      });
    } catch (err: any) {
      onError(err?.message || 'Failed to render PDF pages as images.');
    } finally {
      setIsWorking(false);
    }
  };

  const handlePreviewField = async () => {
    if (!onPreviewDocument) return;
    onError(null);
    if (!pdfFile) {
      onError('Upload a PDF file first to preview your changes.');
      return;
    }
    setIsPreviewingField(true);
    try {
      const res =
        result ||
        (await convertPdfToImages(
          pdfFile,
          {
            format,
            scale,
            quality,
            pageRangeExpr,
            transparentBg: format !== 'jpg' && transparentBg,
          },
          (percent, status) => onProgress({ percent, status })
        ));
      setResult(res);
      const firstPage = res.pages[0];
      if (!firstPage) throw new Error('No rendered pages found to preview.');
      onPreviewDocument({
        title: firstPage.fileName,
        fileName: firstPage.fileName,
        blob: firstPage.blob,
        subtitle: `Page ${firstPage.pageNumber} preview (${res.format.toUpperCase()}, ${firstPage.width}×${firstPage.height})`,
      });
    } catch (err: any) {
      onError(err?.message || 'Failed to render image preview.');
    } finally {
      setIsPreviewingField(false);
      onProgress(null);
    }
  };

  const handleHandoff = (page: PdfRenderedImagePage, target: 'bg-remove' | 'resize') => {
    if (!onSendImageToTool) return;
    const mime =
      result?.format === 'jpg'
        ? 'image/jpeg'
        : result?.format === 'webp'
        ? 'image/webp'
        : 'image/png';
    const file = new File([page.blob], page.fileName, { type: mime });
    onSendImageToTool(file, target);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      {/* Left Configuration Card */}
      <div className="lg:col-span-5 bg-white dark:bg-[var(--pl-surface)] border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-zinc-900 dark:text-white">
            PDF to High-Res Images
          </h2>
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
            <ShieldCheck className="w-3 h-3 shrink-0" />
            <span>Local</span>
          </span>
        </div>

        <input
          ref={inputRef}
          type="file"
          accept=".pdf,application/pdf"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) handleSelectFile(f);
            e.target.value = '';
          }}
        />

        {pdfFile ? (
          <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/70 text-xs">
            <div className="min-w-0 flex items-center gap-2">
              <FileImage className="w-4 h-4 text-amber-600 dark:text-yellow-400 shrink-0" />
              <span className="font-bold text-zinc-900 dark:text-white truncate">{pdfFile.name}</span>
              <span className="text-[11px] text-zinc-500 tabular-nums shrink-0">{formatBytes(pdfFile.size)}</span>
            </div>
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="px-2.5 py-1 rounded-lg border border-zinc-300 dark:border-zinc-700 hover:border-yellow-400 text-[11px] font-bold cursor-pointer shrink-0"
            >
              Replace
            </button>
          </div>
        ) : (
          <div
            onClick={() => inputRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const f = e.dataTransfer.files?.[0];
              if (f) handleSelectFile(f);
            }}
            className="border-2 border-dashed border-zinc-300 dark:border-zinc-700 hover:border-yellow-400 bg-zinc-50 dark:bg-zinc-950/70 rounded-xl p-4 text-center cursor-pointer transition-colors"
          >
            <Upload className="w-6 h-6 text-amber-600 dark:text-yellow-400 mx-auto mb-1.5" />
            <p className="text-xs font-bold text-zinc-900 dark:text-zinc-200">
              Click or drop a .pdf file
            </p>
            <p className="text-[11px] text-zinc-500 mt-0.5">
              Export pages as PNG, JPG, or WebP
            </p>
          </div>
        )}

        {/* Image Output Format */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label className="block text-[11px] font-semibold text-zinc-600 dark:text-zinc-400 uppercase tracking-wider">
              Output Format
            </label>
            <FieldPreviewButton
              visible={Boolean(dirtyFields.p2i_format) && Boolean(onPreviewDocument)}
              loading={isPreviewingField}
              title="Preview output image format"
              onClick={() => void handlePreviewField()}
            />
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {([
              { id: 'png', title: 'PNG', desc: 'Sharp text' },
              { id: 'jpg', title: 'JPG', desc: 'Compact' },
              { id: 'webp', title: 'WebP', desc: 'Ultra-light' },
            ] as const).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  markDirty('p2i_format');
                  setResult(null);
                  setFormat(opt.id);
                }}
                className={`p-2 rounded-xl border text-left transition-colors cursor-pointer ${
                  format === opt.id
                    ? 'border-yellow-400 bg-yellow-400/10'
                    : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 hover:border-zinc-300 dark:hover:border-zinc-700'
                }`}
              >
                <p className="text-xs font-bold text-zinc-900 dark:text-white">{opt.title}</p>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">{opt.desc}</p>
              </button>
            ))}
          </div>
        </div>

        {/* DPI Resolution Scale */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label className="block text-[11px] font-semibold text-zinc-600 dark:text-zinc-400 uppercase tracking-wider">
              Resolution Scale
            </label>
            <FieldPreviewButton
              visible={Boolean(dirtyFields.p2i_scale) && Boolean(onPreviewDocument)}
              loading={isPreviewingField}
              title="Preview resolution scale"
              onClick={() => void handlePreviewField()}
            />
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {([
              { s: 1 as PdfToImageScale, label: '1× Screen', hint: '72 DPI' },
              { s: 1.5 as PdfToImageScale, label: '1.5× Web', hint: '108 DPI' },
              { s: 2 as PdfToImageScale, label: '2× Print', hint: '144 DPI' },
              { s: 3 as PdfToImageScale, label: '3× Press', hint: '216 DPI' },
            ]).map((item) => (
              <button
                key={item.s}
                type="button"
                onClick={() => {
                  markDirty('p2i_scale');
                  setResult(null);
                  setScale(item.s);
                }}
                className={`py-1.5 px-1.5 rounded-xl border text-center transition-colors cursor-pointer ${
                  scale === item.s
                    ? 'border-yellow-400 bg-yellow-400 text-black font-bold'
                    : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-zinc-700 dark:text-zinc-300'
                }`}
              >
                <span className="block text-[11px]">{item.label}</span>
                <span
                  className={`block text-[11px] font-mono tabular-nums ${
                    scale === item.s ? 'text-black/75' : 'text-zinc-500'
                  }`}
                >
                  {item.hint}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Page Range & Options */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <div className="flex items-center justify-between gap-2 mb-1">
              <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400">
                Pages
              </label>
              <FieldPreviewButton
                visible={Boolean(dirtyFields.p2i_pages) && Boolean(onPreviewDocument)}
                loading={isPreviewingField}
                title="Preview page selection"
                onClick={() => void handlePreviewField()}
              />
            </div>
            <input
              type="text"
              value={pageRangeExpr}
              onChange={(e) => {
                markDirty('p2i_pages');
                setResult(null);
                setPageRangeExpr(e.target.value);
              }}
              placeholder="all or 1-3, 5"
              className="w-full px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-xs font-mono text-zinc-900 dark:text-white focus:outline-none focus:border-yellow-400"
            />
          </div>

          {format !== 'png' ? (
            <div>
              <div className="flex items-center justify-between text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1 gap-2">
                <span>Quality</span>
                <div className="flex items-center gap-1.5">
                  <FieldPreviewButton
                    visible={Boolean(dirtyFields.p2i_quality) && Boolean(onPreviewDocument)}
                    loading={isPreviewingField}
                    title="Preview image quality"
                    onClick={() => void handlePreviewField()}
                  />
                  <span className="font-mono tabular-nums">{Math.round(quality * 100)}%</span>
                </div>
              </div>
              <input
                type="range"
                min={0.4}
                max={1}
                step={0.04}
                value={quality}
                onChange={(e) => {
                  markDirty('p2i_quality');
                  setResult(null);
                  setQuality(parseFloat(e.target.value));
                }}
                className="w-full accent-yellow-400 cursor-pointer mt-1.5"
              />
            </div>
          ) : (
            <div className="flex items-end gap-1.5">
              <label className="flex-1 flex items-center gap-2 px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-xs text-zinc-700 dark:text-zinc-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={transparentBg}
                  onChange={(e) => {
                    markDirty('p2i_trans');
                    setResult(null);
                    setTransparentBg(e.target.checked);
                  }}
                  className="accent-yellow-400"
                />
                <span>Transparent base</span>
              </label>
              <FieldPreviewButton
                visible={Boolean(dirtyFields.p2i_trans) && Boolean(onPreviewDocument)}
                loading={isPreviewingField}
                title="Preview transparent PNG"
                onClick={() => void handlePreviewField()}
              />
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={handleRun}
          disabled={!pdfFile || isWorking}
          className="w-full py-2.5 px-4 rounded-xl bg-yellow-400 hover:bg-yellow-300 disabled:opacity-45 text-black font-bold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:cursor-not-allowed"
        >
          {isWorking ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <FileImage className="w-4 h-4" />
          )}
          <span>{isWorking ? 'Rendering Pages...' : `Render PDF to ${format.toUpperCase()}`}</span>
        </button>
      </div>

      {/* Right Rendered Gallery Card */}
      <div className="lg:col-span-7 bg-white dark:bg-[var(--pl-surface)] border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div>
            <h3 className="text-sm font-bold text-zinc-900 dark:text-white flex items-center gap-2">
              <Sliders className="w-4 h-4 text-amber-600 dark:text-yellow-400" />
              <span>Rendered Gallery</span>
            </h3>
            {result && (
              <p className="text-[11px] text-zinc-500 mt-0.5 tabular-nums">
                {result.pages.length} of {result.totalPagesInPdf} page{result.totalPagesInPdf === 1 ? '' : 's'} · {result.format.toUpperCase()}
              </p>
            )}
          </div>

          {result && result.zipBlob && (
            <div className="flex items-center gap-1.5 shrink-0">
              {onPreviewDocument && (
                <button
                  type="button"
                  onClick={() =>
                    onPreviewDocument({
                      title: result.zipFileName,
                      fileName: result.zipFileName,
                      blob: result.zipBlob,
                      subtitle: `${result.pages.length} rendered pages archive`,
                    })
                  }
                  className="px-2.5 py-1.5 rounded-xl border border-cyan-400/60 bg-cyan-50/70 dark:bg-cyan-950/30 text-cyan-700 dark:text-cyan-300 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Inspect</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => triggerDownload(result.zipBlob!, result.zipFileName)}
                className="px-3 py-1.5 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-black font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
              >
                <Archive className="w-3.5 h-3.5" />
                <span>ZIP ({result.pages.length})</span>
              </button>
            </div>
          )}
        </div>

        {result ? (
          <div className="space-y-3">
            <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-500/35 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>
                Rendered {result.pages.length} image{result.pages.length === 1 ? '' : 's'} locally.
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[500px] overflow-y-auto pr-1">
              {result.pages.map((page) => (
                <div
                  key={page.pageNumber}
                  className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 overflow-hidden flex flex-col"
                >
                  <div
                    className="aspect-[4/3] w-full overflow-hidden flex items-center justify-center p-2"
                    style={{
                      backgroundImage:
                        'linear-gradient(45deg, #e4e4e7 25%, transparent 25%), linear-gradient(-45deg, #e4e4e7 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #e4e4e7 75%), linear-gradient(-45deg, transparent 75%, #e4e4e7 75%)',
                      backgroundSize: '16px 16px',
                      backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
                    }}
                  >
                    <img
                      src={page.dataUrl}
                      alt={`Page ${page.pageNumber} preview`}
                      className="max-h-full max-w-full object-contain shadow-sm"
                    />
                  </div>
                  <div className="p-2.5 space-y-2 border-t border-zinc-200 dark:border-zinc-800">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-zinc-900 dark:text-white">
                        Page {page.pageNumber}
                      </span>
                      <span className="font-mono text-[11px] text-zinc-500 tabular-nums">
                        {page.width}×{page.height} · {formatBytes(page.sizeBytes)}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {onPreviewDocument && (
                        <button
                          type="button"
                          onClick={() =>
                            onPreviewDocument({
                              title: page.fileName,
                              fileName: page.fileName,
                              blob: page.blob,
                              subtitle: `Page ${page.pageNumber} · ${page.width}×${page.height}`,
                            })
                          }
                          className="p-1.5 rounded-lg border border-cyan-400/50 bg-cyan-50/70 dark:bg-cyan-950/30 text-cyan-700 dark:text-cyan-300 hover:bg-cyan-400/20 cursor-pointer"
                          title={`Preview Page ${page.pageNumber}`}
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => triggerDownload(page.blob, page.fileName)}
                        className="flex-1 py-1.5 px-2.5 rounded-lg bg-zinc-900 dark:bg-zinc-800 hover:bg-zinc-800 dark:hover:bg-zinc-700 text-white text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <Download className="w-3 h-3" />
                        <span>.{result.format}</span>
                      </button>

                      {onSendImageToTool && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleHandoff(page, 'bg-remove')}
                            className="py-1.5 px-2 rounded-lg border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:border-yellow-400 text-[11px] font-semibold cursor-pointer transition-colors"
                          >
                            Remove BG
                          </button>
                          <button
                            type="button"
                            onClick={() => handleHandoff(page, 'resize')}
                            className="py-1.5 px-2 rounded-lg border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:border-yellow-400 text-[11px] font-semibold cursor-pointer transition-colors"
                          >
                            Resize
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="flex-1 min-h-[200px] border-2 border-dashed border-zinc-200 dark:border-zinc-800 rounded-xl flex flex-col items-center justify-center p-5 text-center">
            <FileImage className="w-8 h-8 text-zinc-400 dark:text-zinc-600 mb-2" />
            <p className="text-xs font-medium text-zinc-600 dark:text-zinc-400 max-w-xs">
              Rendered PDF pages appear here for single download or ZIP export.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
