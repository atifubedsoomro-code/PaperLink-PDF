import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  CheckCircle2,
  Download,
  Eye,
  FileArchive,
  FileImage,
  FileSpreadsheet,
  FileText,
  Film,
  Layout,
  Sparkles,
  X,
} from 'lucide-react';
import { MiniAiRobot } from './MiniAiRobot';
import { LiquidCrystalButton } from './LiquidCrystal';
import { typewriterAudio } from '../services/soundEffects';

export interface ReadyDownloadPayload {
  blob: Blob;
  fileName: string;
  fileSizeBytes?: number;
  toolLabel?: string;
  headline?: string;
  subtext?: string;
  openInStudio?: boolean;
}

interface RobotDownloadPopupProps {
  payload: ReadyDownloadPayload | null;
  onClose: () => void;
  onPreview?: (payload: ReadyDownloadPayload) => void;
  onSendToCoverStudio?: (payload: ReadyDownloadPayload) => void;
  isPreviewOpen?: boolean;
}

function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return 'Ready';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function getFileVisualMeta(fileName: string) {
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.zip')) {
    return {
      ext: 'ZIP',
      Icon: FileArchive,
      badgeTone:
        'bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 border-indigo-400/35',
    };
  }
  if (/\.(mp4|webm|mov|m4v)$/i.test(lower)) {
    return {
      ext: lower.split('.').pop()?.toUpperCase() || 'MP4',
      Icon: Film,
      badgeTone:
        'bg-violet-500/12 text-violet-700 dark:text-violet-300 border-violet-400/35',
    };
  }
  if (/\.(png|jpe?g|webp|bmp|ico|gif)$/i.test(lower)) {
    return {
      ext: lower.split('.').pop()?.toUpperCase() || 'IMG',
      Icon: FileImage,
      badgeTone: 'bg-sky-500/12 text-sky-700 dark:text-sky-300 border-sky-400/35',
    };
  }
  if (/\.(xlsx|xls|csv)$/i.test(lower)) {
    return {
      ext: lower.split('.').pop()?.toUpperCase() || 'XLSX',
      Icon: FileSpreadsheet,
      badgeTone:
        'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-400/35',
    };
  }
  return {
    ext: lower.split('.').pop()?.toUpperCase() || 'PDF',
    Icon: FileText,
    badgeTone:
      'bg-blue-500/12 text-blue-700 dark:text-yellow-300 border-blue-400/35 dark:border-yellow-400/35',
  };
}

/**
 * Clean center-screen save & preview popup featuring PaperLink's companion robot.
 * Never downloads files prematurely — files save strictly when the user clicks Download.
 */
export const RobotDownloadPopup: React.FC<RobotDownloadPopupProps> = ({
  payload,
  onClose,
  onPreview,
  onSendToCoverStudio,
  isPreviewOpen = false,
}) => {
  const prefersReduced = useReducedMotion();
  const [hasDownloaded, setHasDownloaded] = useState(false);

  useEffect(() => {
    setHasDownloaded(false);
  }, [payload?.fileName, payload?.fileSizeBytes, payload?.blob]);

  useEffect(() => {
    if (!payload || isPreviewOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [payload, isPreviewOpen, onClose]);

  const handleDownloadNow = () => {
    if (!payload) return;
    typewriterAudio.unlock();
    const url = URL.createObjectURL(payload.blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = payload.fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setHasDownloaded(true);
    typewriterAudio.playSoftBell();
  };

  const isPdf = payload ? /\.pdf$/i.test(payload.fileName) : false;
  const isPreviewable = payload
    ? /\.(pdf|png|jpe?g|webp|bmp|gif|docx|doc|txt|md|csv|json|zip|mp4|webm|mov|m4v)$/i.test(
        payload.fileName
      )
    : false;
  const meta = getFileVisualMeta(payload?.fileName || 'document.pdf');
  const FileIcon = meta.Icon;

  return (
    <AnimatePresence>
      {payload && (
        <div
          role="dialog"
          aria-modal={!isPreviewOpen}
          aria-hidden={isPreviewOpen}
          aria-labelledby="robot-download-popup-title"
          className={`no-print fixed inset-0 z-[80] flex items-center justify-center p-4 bg-slate-950/60 dark:bg-black/75 backdrop-blur-md transition-opacity duration-150 ${
            isPreviewOpen ? 'opacity-0 pointer-events-none' : 'opacity-100 pointer-events-auto'
          }`}
          onClick={(e) => {
            if (!isPreviewOpen && e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            initial={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.94, y: 16 }}
            animate={prefersReduced ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.95, y: 10 }}
            transition={{ type: 'spring', stiffness: 340, damping: 26 }}
            className="relative w-full max-w-[430px] rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[var(--pl-surface)] shadow-2xl overflow-hidden"
          >
            {/* Header Zone */}
            <div className="relative px-6 pt-5 pb-4 border-b border-slate-200/80 dark:border-zinc-800 bg-slate-50/75 dark:bg-zinc-950/60 flex flex-col items-center text-center">
              <button
                type="button"
                onClick={onClose}
                aria-label="Close download popup"
                className="absolute top-3.5 right-3.5 z-20 w-8 h-8 rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>

              {/* Clean unboxed typographic kicker (no floating pill) */}
              <div className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-wide text-blue-700 dark:text-yellow-400 mb-1">
                {hasDownloaded ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span className="text-emerald-700 dark:text-emerald-400">Saved to Device</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5 shrink-0" />
                    <span>Ready to Download</span>
                  </>
                )}
              </div>

              {/* Companion Robot */}
              <motion.div
                animate={
                  prefersReduced
                    ? undefined
                    : hasDownloaded
                    ? { y: [0, -5, 0] }
                    : { y: [0, -3, 0] }
                }
                transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
                className="my-0.5"
              >
                <MiniAiRobot
                  variant="hero"
                  expressionOverride={hasDownloaded ? 'happy' : 'thumbs-up'}
                  sizeClassName="w-20 h-20 overflow-visible"
                />
              </motion.div>

              <h3
                id="robot-download-popup-title"
                className="text-lg font-extrabold text-slate-900 dark:text-white tracking-tight mt-0.5 text-balance"
              >
                {payload.headline || 'Your File Is Ready'}
              </h3>
              {payload.subtext && (
                <p className="text-xs text-slate-600 dark:text-zinc-400 mt-1 max-w-xs leading-relaxed">
                  {payload.subtext}
                </p>
              )}
            </div>

            {/* File Metadata & Explicit Download Action */}
            <div className="p-5 space-y-4 bg-white dark:bg-[var(--pl-surface)]">
              <div className="p-3.5 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50/75 dark:bg-zinc-950/75 flex items-center gap-3">
                <div
                  className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${meta.badgeTone}`}
                >
                  <FileIcon className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                    {payload.fileName}
                  </p>
                  <div className="flex items-center gap-1.5 text-[11px] font-mono text-slate-500 dark:text-zinc-400 mt-0.5 tabular-nums">
                    <span>{meta.ext}</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatFileSize(payload.fileSizeBytes ?? payload.blob.size)}</span>
                    {payload.toolLabel && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">{payload.toolLabel}</span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {hasDownloaded && (
                <div className="px-3 py-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-500/35 flex items-center gap-2 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>Saved to your downloads folder.</span>
                </div>
              )}

              <div className="space-y-2.5">
                <LiquidCrystalButton
                  variant="primary"
                  onClick={handleDownloadNow}
                  className="w-full py-3 px-5 rounded-xl text-sm font-extrabold whitespace-nowrap"
                >
                  {hasDownloaded ? (
                    <>
                      <CheckCircle2 className="w-4 h-4 stroke-[2.5]" />
                      <span>Download Again</span>
                    </>
                  ) : (
                    <>
                      <Download className="w-4 h-4 stroke-[2.5]" />
                      <span>Download File Now</span>
                    </>
                  )}
                </LiquidCrystalButton>

                <div className="flex flex-wrap items-center gap-2">
                  {isPreviewable && onPreview && (
                    <button
                      type="button"
                      onClick={() => onPreview(payload)}
                      className="flex-1 min-w-[100px] py-2 px-3 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:border-blue-500 dark:hover:border-yellow-400 text-xs font-bold text-slate-700 dark:text-zinc-200 inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0"
                    >
                      <Eye className="w-3.5 h-3.5 text-blue-600 dark:text-yellow-400 shrink-0" />
                      <span>Preview</span>
                    </button>
                  )}

                  {isPdf && payload.openInStudio !== false && onSendToCoverStudio && (
                    <button
                      type="button"
                      onClick={() => {
                        onSendToCoverStudio(payload);
                        onClose();
                      }}
                      className="flex-1 min-w-[130px] py-2 px-3 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:border-blue-500 dark:hover:border-yellow-400 text-xs font-bold text-slate-700 dark:text-zinc-200 inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0"
                    >
                      <Layout className="w-3.5 h-3.5 text-blue-600 dark:text-yellow-400 shrink-0" />
                      <span>Add Cover Page</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={onClose}
                    className="py-2 px-3.5 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950 hover:bg-slate-100 dark:hover:bg-zinc-900 text-xs font-semibold text-slate-600 dark:text-zinc-300 cursor-pointer transition-colors whitespace-nowrap shrink-0"
                  >
                    Done
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
