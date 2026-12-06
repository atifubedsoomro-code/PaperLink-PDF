import React, { useEffect, useRef, useState } from 'react';
import { Upload, FileText, CheckCircle2, AlertCircle, RefreshCw, Files, Eye, ShieldCheck, Info } from 'lucide-react';
import { parseUploadedDocument } from '../services/documentParser';
import { validateUploadedFile, classifyPdfError } from '../services/fileValidation';
import { UploadedDocInfo } from '../types';
import { RobotProgressBar } from './RobotProgressBar';

interface DocumentUploaderProps {
  currentDoc: UploadedDocInfo | null;
  onDocumentParsed: (doc: UploadedDocInfo) => void;
  isLoading: boolean;
  setIsLoading: (val: boolean) => void;
  onSwitchToBatch?: () => void;
  onPreviewDoc?: () => void;
}

const PRIVACY_TOOLTIP_TEXT =
  'Your files are processed locally in your browser and never leave your device.';

export const DocumentUploader: React.FC<DocumentUploaderProps> = ({
  currentDoc,
  onDocumentParsed,
  isLoading,
  setIsLoading,
  onSwitchToBatch,
  onPreviewDoc,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const privacyWrapperRef = useRef<HTMLDivElement>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);
  const [isPrivacyTooltipOpen, setIsPrivacyTooltipOpen] = useState(false);

  useEffect(() => {
    if (!isPrivacyTooltipOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (privacyWrapperRef.current && !privacyWrapperRef.current.contains(e.target as Node)) {
        setIsPrivacyTooltipOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsPrivacyTooltipOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [isPrivacyTooltipOpen]);

  const handleFile = async (file: File) => {
    setParseError(null);
    const check = await validateUploadedFile(file, ['pdf', 'docx', 'doc', 'text']);
    if (!check.ok) {
      setParseError(check.error || `"${file.name}" could not be accepted.`);
      return;
    }

    setIsLoading(true);
    try {
      const parsed = await parseUploadedDocument(file);
      onDocumentParsed(parsed);
    } catch (err: any) {
      console.error('File parsing error:', err);
      const isPdf = file.name.toLowerCase().endsWith('.pdf');
      setParseError(
        isPdf
          ? classifyPdfError(err, file.name)
          : err?.message || `"${file.name}": Failed to parse document. Please check the file format.`
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    const droppedFile = e.dataTransfer.files?.[0];
    if (droppedFile) {
      void handleFile(droppedFile);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    e.target.value = '';
    if (selected) {
      void handleFile(selected);
    }
  };

  return (
    <div className="bg-white dark:bg-[var(--pl-surface)] rounded-2xl border border-zinc-200 dark:border-zinc-800 p-4 shadow-xs space-y-3">
      {/* Compact Step 1 Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-yellow-400/15 text-amber-700 dark:text-yellow-400 border border-yellow-400/35">
            Step 1
          </span>
          <h3 className="text-sm sm:text-base font-bold text-zinc-900 dark:text-white">
            Pick Your File
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {/* Privacy Badge */}
          <div
            ref={privacyWrapperRef}
            className="relative group inline-block"
            onMouseEnter={() => setIsPrivacyTooltipOpen(true)}
            onMouseLeave={() => setIsPrivacyTooltipOpen(false)}
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIsPrivacyTooltipOpen((prev) => !prev);
              }}
              onFocus={() => setIsPrivacyTooltipOpen(true)}
              onBlur={() => setIsPrivacyTooltipOpen(false)}
              title={PRIVACY_TOOLTIP_TEXT}
              aria-describedby="privacy-first-tooltip"
              aria-expanded={isPrivacyTooltipOpen}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-500/12 dark:bg-emerald-500/15 border border-emerald-500/45 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20 text-[11px] font-semibold cursor-pointer whitespace-nowrap"
            >
              <ShieldCheck className="w-3 h-3 shrink-0" />
              <span>Private</span>
              <Info className="w-2.5 h-2.5 opacity-75 shrink-0" />
            </button>

            <div
              id="privacy-first-tooltip"
              role="tooltip"
              className={`absolute left-1/2 -translate-x-1/2 bottom-full mb-2 w-60 max-w-[calc(100vw-3rem)] px-3 py-2 rounded-xl bg-zinc-900 dark:bg-zinc-950 text-white border border-emerald-400/60 shadow-xl text-[11px] leading-relaxed font-medium z-30 transition-all duration-150 ${
                isPrivacyTooltipOpen
                  ? 'opacity-100 translate-y-0 pointer-events-auto'
                  : 'opacity-0 translate-y-1 pointer-events-none group-hover:opacity-100 group-hover:translate-y-0 group-focus-within:opacity-100 group-focus-within:translate-y-0'
              }`}
            >
              {PRIVACY_TOOLTIP_TEXT}
            </div>
          </div>

          {onSwitchToBatch && (
            <button
              type="button"
              onClick={onSwitchToBatch}
              className="inline-flex items-center gap-1 text-[11px] text-amber-700 dark:text-yellow-400 hover:underline font-semibold px-2 py-1 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 cursor-pointer whitespace-nowrap"
            >
              <Files className="w-3 h-3" />
              <span>Batch</span>
            </button>
          )}

          {currentDoc && onPreviewDoc && (
            <button
              type="button"
              onClick={onPreviewDoc}
              className="inline-flex items-center gap-1 text-[11px] text-cyan-700 dark:text-cyan-300 hover:border-cyan-400 font-semibold px-2 py-1 rounded-lg bg-cyan-50/70 dark:bg-cyan-950/30 border border-cyan-300/60 dark:border-cyan-500/40 cursor-pointer whitespace-nowrap"
            >
              <Eye className="w-3 h-3" />
              <span>Preview</span>
            </button>
          )}

          {currentDoc && (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1 text-[11px] text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white font-semibold px-2 py-1 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className="w-3 h-3" />
              <span>Replace</span>
            </button>
          )}
        </div>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.docx,.doc,.txt,.rtf,.md"
        onChange={handleInputChange}
        className="hidden"
      />

      {currentDoc ? (
        <div className="bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl px-3.5 py-2.5 flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-yellow-400 text-black flex items-center justify-center flex-shrink-0 font-bold">
            <FileText className="w-4 h-4 stroke-[2.5]" />
          </div>
          <div className="min-w-0 flex-1">
            <h4 className="font-bold text-zinc-900 dark:text-white text-xs sm:text-sm leading-tight truncate">
              {currentDoc.name}
            </h4>
            <div className="flex flex-wrap items-center gap-1.5 mt-0.5 text-[11px] text-zinc-600 dark:text-zinc-400 tabular-nums">
              <span className="uppercase font-mono text-amber-700 dark:text-yellow-400 font-semibold">
                {currentDoc.extension}
              </span>
              <span aria-hidden="true">·</span>
              <span>{(currentDoc.size / 1024 / 1024).toFixed(2)} MB</span>
              {currentDoc.pageCount && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{currentDoc.pageCount} pages</span>
                </>
              )}
              <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold ml-1">
                <CheckCircle2 className="w-3 h-3" />
                Ready
              </span>
            </div>
          </div>
        </div>
      ) : (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragOver(true);
          }}
          onDragLeave={() => setIsDragOver(false)}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          className={`border-2 border-dashed rounded-xl p-5 text-center cursor-pointer transition-colors ${
            isDragOver
              ? 'border-yellow-400 bg-yellow-400/10'
              : 'border-zinc-300 dark:border-zinc-800 hover:border-yellow-500/70 hover:bg-zinc-50 dark:hover:bg-zinc-950'
          }`}
        >
          {isLoading ? (
            <div className="max-w-sm mx-auto text-left">
              <RobotProgressBar
                compact
                percent={72}
                status="Analyzing document…"
              />
            </div>
          ) : (
            <>
              <Upload className="w-6 h-6 text-amber-600 dark:text-yellow-400 mx-auto mb-2" />
              <p className="text-xs sm:text-sm font-bold text-zinc-900 dark:text-white">
                Click to browse or drag &amp; drop PDF / Word / TXT
              </p>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-1">
                Up to 50 MB · processed locally
              </p>
            </>
          )}
        </div>
      )}

      {parseError && (
        <div className="mt-3 p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-500/40 rounded-lg flex items-center gap-2 text-xs text-red-700 dark:text-red-300">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{parseError}</span>
        </div>
      )}
    </div>
  );
};
