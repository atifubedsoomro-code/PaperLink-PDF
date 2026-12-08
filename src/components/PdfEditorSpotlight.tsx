import React, { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useAccessibleModal } from '../hooks/useAccessibleModal';
import {
  X,
  FileUp,
  MousePointer2,
  PenTool,
  Layers,
  ShieldCheck,
  FileOutput,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
} from 'lucide-react';

export const PDF_EDITOR_TOUR_STORAGE_KEY = 'paperlink_pdf_editor_tour_seen_v1';

interface PdfEditorSpotlightProps {
  isOpen: boolean;
  onClose: () => void;
}

interface EditorTourStep {
  id: string;
  stepNum: string;
  title: string;
  subtitle: string;
  description: string;
  selector: string;
  icon: React.ComponentType<{ className?: string }>;
}

const EDITOR_TOUR_STEPS: EditorTourStep[] = [
  {
    id: 'open-pdf',
    stepNum: '01',
    title: 'Open or Switch Any PDF',
    subtitle: 'Start Here',
    description:
      'Pick a PDF from your device to load it onto the canvas. Everything stays 100% private in your browser — nothing is uploaded.',
    selector: '[data-pdf-tour="open-pdf"]',
    icon: FileUp,
  },
  {
    id: 'canvas-tools',
    stepNum: '02',
    title: 'Direct Canvas Markup Tools',
    subtitle: 'Draw & Edit On Page',
    description:
      'Select and move layers, add editable text, insert images, highlight passages, whiteout/redact areas, draw boxes, or sketch freehand ink.',
    selector: '[data-pdf-tour="canvas-tools"]',
    icon: MousePointer2,
  },
  {
    id: 'edit-annotate',
    stepNum: '03',
    title: 'Batch Images & Signatures',
    subtitle: 'Edit & Annotate',
    description:
      'Place multiple photos or company logos at once, or draw, type, and upload clean digital signatures onto any page.',
    selector: '[data-pdf-tour="group-0"]',
    icon: PenTool,
  },
  {
    id: 'pages-structure',
    stepNum: '04',
    title: 'Rotate, Merge & Split Pages',
    subtitle: 'Pages & Structure',
    description:
      'Reorient sideways scans, combine multiple PDFs into one file, or extract specific page ranges in a couple of clicks.',
    selector: '[data-pdf-tour="group-1"]',
    icon: Layers,
  },
  {
    id: 'clean-security',
    stepNum: '05',
    title: 'Crop, Watermark, Compress & Lock',
    subtitle: 'Clean & Protect',
    description:
      'Auto-crop scanned borders, add text/logo watermarks or letterhead stamps, shrink file size, and protect sensitive PDFs with a password.',
    selector: '[data-pdf-tour="group-2"]',
    icon: ShieldCheck,
  },
  {
    id: 'export-office',
    stepNum: '06',
    title: 'Office Import & Instant Export',
    subtitle: 'Word, Excel, PPT & Images',
    description:
      'Convert your PDF to Word or images, or import Word, Excel, PowerPoint, and text files straight into this editor. Hover any icon anytime to see its name.',
    selector: '[data-pdf-tour="group-3"]',
    icon: FileOutput,
  },
];

interface HighlightRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

function markTourSeen(): void {
  try {
    localStorage.setItem(PDF_EDITOR_TOUR_STORAGE_KEY, '1');
  } catch {
    // ignore storage errors
  }
}

export const PdfEditorSpotlight: React.FC<PdfEditorSpotlightProps> = ({
  isOpen,
  onClose,
}) => {
  const [stepIdx, setStepIdx] = useState(0);
  const [targetRect, setTargetRect] = useState<HighlightRect | null>(null);
  const [viewport, setViewport] = useState<{ w: number; h: number }>({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? window.innerHeight : 800,
  });

  const handleDismiss = useCallback(() => {
    markTourSeen();
    onClose();
  }, [onClose]);

  const dialogRef = useAccessibleModal(isOpen, handleDismiss);
  const currentStep = EDITOR_TOUR_STEPS[stepIdx];

  const findVisibleTarget = useCallback((selector: string): HTMLElement | null => {
    if (typeof document === 'undefined') return null;
    const el = document.querySelector(selector) as HTMLElement | null;
    if (!el) return null;
    const r = el.getBoundingClientRect();
    if (r.width > 8 && r.height > 8) return el;
    return null;
  }, []);

  const measureTarget = useCallback(() => {
    if (!isOpen || !currentStep) return;
    setViewport({ w: window.innerWidth, h: window.innerHeight });

    const el = findVisibleTarget(currentStep.selector);
    if (!el) {
      setTargetRect(null);
      return;
    }
    const r = el.getBoundingClientRect();
    const pad = 6;
    setTargetRect({
      top: Math.max(4, r.top - pad),
      left: Math.max(4, r.left - pad),
      width: Math.min(window.innerWidth - 8, r.width + pad * 2),
      height: Math.min(window.innerHeight - 8, r.height + pad * 2),
    });
  }, [isOpen, currentStep, findVisibleTarget]);

  useEffect(() => {
    if (isOpen) {
      setStepIdx(0);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !currentStep) return;

    const scrollTimer = setTimeout(() => {
      const el = findVisibleTarget(currentStep.selector);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
      }
      measureTarget();
    }, 60);

    const settleTimer = setTimeout(measureTarget, 280);

    return () => {
      clearTimeout(scrollTimer);
      clearTimeout(settleTimer);
    };
  }, [isOpen, stepIdx, currentStep, findVisibleTarget, measureTarget]);

  useLayoutEffect(() => {
    if (!isOpen) return;
    measureTarget();
    window.addEventListener('resize', measureTarget);
    window.addEventListener('scroll', measureTarget, true);
    return () => {
      window.removeEventListener('resize', measureTarget);
      window.removeEventListener('scroll', measureTarget, true);
    };
  }, [isOpen, measureTarget]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        setStepIdx((i) => Math.min(EDITOR_TOUR_STEPS.length - 1, i + 1));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setStepIdx((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen]);

  if (!isOpen || !currentStep || typeof document === 'undefined') return null;

  const Icon = currentStep.icon;
  const isLast = stepIdx === EDITOR_TOUR_STEPS.length - 1;

  // Position popover cleanly below the highlighted toolbar group
  const cardWidth = Math.min(368, viewport.w - 24);
  const estimatedCardHeight = viewport.w < 640 ? 210 : 244;
  const gap = 14;

  let popoverTop = Math.round((viewport.h - estimatedCardHeight) / 2);
  let popoverLeft = Math.round((viewport.w - cardWidth) / 2);

  if (targetRect) {
    const centeredLeft = targetRect.left + targetRect.width / 2 - cardWidth / 2;
    popoverLeft = Math.max(12, Math.min(viewport.w - cardWidth - 12, centeredLeft));

    const belowTop = targetRect.top + targetRect.height + gap;
    if (belowTop + estimatedCardHeight <= viewport.h - 12) {
      popoverTop = belowTop;
    } else {
      popoverTop = Math.max(12, targetRect.top - estimatedCardHeight - gap);
    }
  }

  return createPortal(
    <div
      ref={dialogRef}
      className="fixed inset-0 z-[140]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdf-editor-tour-heading"
    >
      {/* SVG Spotlight Overlay with Illuminated Cutout */}
      <svg
        className="fixed inset-0 w-full h-full pointer-events-auto"
        onClick={handleDismiss}
        aria-hidden="true"
      >
        <defs>
          <mask id="paperlink-pdf-editor-spotlight-mask">
            <rect width="100%" height="100%" fill="white" />
            {targetRect && (
              <rect
                x={targetRect.left}
                y={targetRect.top}
                width={targetRect.width}
                height={targetRect.height}
                rx={12}
                fill="black"
              />
            )}
          </mask>
        </defs>
        <rect
          width="100%"
          height="100%"
          fill="rgba(9, 9, 11, 0.72)"
          mask="url(#paperlink-pdf-editor-spotlight-mask)"
        />
      </svg>

      {/* Crisp Cobalt Ring Around Exact Highlighted Tool Group */}
      {targetRect && (
        <div
          aria-hidden="true"
          className="fixed pointer-events-none rounded-xl border-2 border-blue-500 shadow-[0_0_0_4px_rgba(37,99,235,0.28)] transition-all duration-300 ease-out"
          style={{
            top: targetRect.top,
            left: targetRect.left,
            width: targetRect.width,
            height: targetRect.height,
          }}
        />
      )}

      {/* Contextual Floating Popover Card */}
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          top: popoverTop,
          left: popoverLeft,
          width: cardWidth,
        }}
        className="fixed z-[141] bg-white dark:bg-[#14161c] border-2 border-blue-600 dark:border-blue-500 rounded-2xl shadow-2xl overflow-hidden transition-all duration-300 ease-out"
      >
        {/* Progress Header */}
        <div className="px-3.5 py-2.5 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-2 bg-zinc-50 dark:bg-[#0e1015]">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-6 h-6 rounded-lg bg-blue-600 text-white flex items-center justify-center font-mono text-[11px] font-bold shrink-0">
              {currentStep.stepNum}
            </span>
            <span className="text-[11px] font-mono font-semibold text-zinc-600 dark:text-zinc-400 tabular-nums truncate">
              <span className="hidden sm:inline">PDF Editor Guide · </span>
              Step {stepIdx + 1} of {EDITOR_TOUR_STEPS.length}
            </span>
          </div>

          <button
            type="button"
            data-compact-control="true"
            onClick={handleDismiss}
            aria-label="Skip PDF editor tour"
            className="text-xs font-medium text-zinc-500 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white underline-offset-4 hover:underline bg-transparent border-0 px-1.5 py-1 cursor-pointer transition-colors shrink-0 inline-flex items-center gap-1"
          >
            <span>Skip</span>
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Body */}
        <div className="px-3.5 py-3 sm:p-4 space-y-2.5">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800/80 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <Icon className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-mono font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                {currentStep.subtitle}
              </p>
              <h2
                id="pdf-editor-tour-heading"
                className="text-sm font-bold text-zinc-900 dark:text-white leading-snug mt-0.5"
              >
                {currentStep.title}
              </h2>
            </div>
          </div>

          <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed">
            {currentStep.description}
          </p>

          {/* Thin 4px Step Progress Bars */}
          <div
            className="flex items-center gap-1.5 pt-0.5"
            role="tablist"
            aria-label="PDF editor tour progress"
          >
            {EDITOR_TOUR_STEPS.map((st, idx) => (
              <button
                key={st.id}
                type="button"
                role="tab"
                aria-selected={idx === stepIdx}
                onClick={() => setStepIdx(idx)}
                aria-label={`Highlight step ${idx + 1}: ${st.title}`}
                data-tour-progress-bar="true"
                className="flex-1 flex items-center py-2 bg-transparent border-0 cursor-pointer group"
              >
                <span
                  data-tour-progress-fill="true"
                  className={`block w-full h-[4px] rounded-full transition-colors ${
                    idx <= stepIdx
                      ? 'bg-blue-600 dark:bg-blue-500'
                      : 'bg-zinc-200 dark:bg-zinc-800 group-hover:bg-zinc-300 dark:group-hover:bg-zinc-700'
                  }`}
                />
              </button>
            ))}
          </div>
        </div>

        {/* Navigation Controls */}
        <div className="px-3.5 py-2.5 border-t border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-[#0e1015]/80 flex items-center justify-between gap-2">
          <button
            type="button"
            data-compact-control="true"
            onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
            disabled={stepIdx === 0}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back</span>
          </button>

          {isLast ? (
            <button
              type="button"
              data-compact-control="true"
              onClick={handleDismiss}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs cursor-pointer transition-colors shadow-xs"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Start Editing</span>
            </button>
          ) : (
            <button
              type="button"
              data-compact-control="true"
              onClick={() => setStepIdx((i) => Math.min(EDITOR_TOUR_STEPS.length - 1, i + 1))}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs cursor-pointer transition-colors shadow-xs"
            >
              <span>Next</span>
              <span className="hidden sm:inline">Highlight</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};
