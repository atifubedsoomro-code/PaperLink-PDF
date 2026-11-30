import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  Building2,
  Check,
  Eraser,
  Expand,
  FileSpreadsheet,
  FileText,
  FileType2,
  Film,
  HardDrive,
  Layers,
  Lock,
  Minimize2,
  MousePointer2,
  Pause,
  PenTool,
  Play,
  Presentation,
  QrCode,
  RotateCcw,
  ScanLine,
  ShieldCheck,
  Sparkles,
  Stamp,
  Wand2,
} from 'lucide-react';
import { LiquidCrystalButton, LiquidCrystalCard } from './LiquidCrystal';
import { MiniAiRobot } from './MiniAiRobot';
import { NeonGlowMode } from './SettingsModal';
import { PdfToolTab } from './PdfToolsPanel';
import { ImageToolTab } from './ImageToolsPanel';
import { AppView } from './Navbar';

export interface HeroMarketingVideoProps {
  onNavigate: (view: AppView | 'batch' | 'library') => void;
  onOpenPdfTool: (tool: PdfToolTab) => void;
  onOpenImageTool: (tool: ImageToolTab) => void;
  neonGlowMode?: NeonGlowMode;
  isExpanded: boolean;
  onToggleExpand: () => void;
}

interface VideoAct {
  id:
    | 'cover-studio'
    | 'letterhead'
    | 'pdf-office'
    | 'scan-clean'
    | 'image-studio'
    | 'video-studio';
  kicker: string;
  headline: string;
  caption: string;
  ctaLabel: string;
  target:
    | { type: 'view'; view: AppView }
    | { type: 'pdf'; tool: PdfToolTab }
    | { type: 'image'; tool: ImageToolTab };
}

const ACT_DURATION_MS = 4500;

const VIDEO_ACTS: VideoAct[] = [
  {
    id: 'cover-studio',
    kicker: 'QR Cover Studio · 20+ Templates',
    headline: 'Bind Live Google Drive QR Links to Print Covers',
    caption:
      'Design custom covers, drag elements into place, attach scannable Drive QR codes, or export clean offline covers.',
    ctaLabel: 'Open Cover Studio',
    target: { type: 'view', view: 'studio' },
  },
  {
    id: 'letterhead',
    kicker: 'Company Letterhead Studio',
    headline: 'Generate Branded A4 & Letter Stationery in Seconds',
    caption:
      'Pick an executive crest, auto-fill your company identity and signature, and export crisp PDF or editable Word (.docx).',
    ctaLabel: 'Open Letterhead',
    target: { type: 'pdf', tool: 'pdf-letterhead' },
  },
  {
    id: 'pdf-office',
    kicker: 'PDF & Office Conversion Suite',
    headline: 'Convert Word, PowerPoint & Excel — Edit, Merge & Sign',
    caption:
      'Bidirectional Office conversions plus full PDF editing, watermarks, password locks, signatures, and page organizing.',
    ctaLabel: 'Open PDF Editor',
    target: { type: 'pdf', tool: 'pdf-edit' },
  },
  {
    id: 'scan-clean',
    kicker: 'AI Page Scanner & Watermark Cleaner',
    headline: 'Straighten Camera Scans & Erase Diagonal Watermarks',
    caption:
      'Flatten skewed phone photos into bright studio PDFs while removing shadows, glare, and background stamps locally.',
    ctaLabel: 'Open Crop & Scan',
    target: { type: 'pdf', tool: 'pdf-scan-crop' },
  },
  {
    id: 'image-studio',
    kicker: 'AI Cutouts, Upscaler & Batch Studio',
    headline: 'Strip Backgrounds & Upscale Photos 4× Ultra HD',
    caption:
      'Remove backdrops with split preview, extract brand palettes, apply curated color looks, and batch export ZIP archives.',
    ctaLabel: 'Open Image Studio',
    target: { type: 'image', tool: 'bg-remove' },
  },
  {
    id: 'video-studio',
    kicker: 'Video Watermark & HD Enhancer',
    headline: 'Watermark Videos & Enhance Clarity Without Heavy Software',
    caption:
      'Auto-remove watermark backgrounds, drag logos anywhere on your video frame, and export at High, Medium, or Low quality.',
    ctaLabel: 'Open Video Studio',
    target: { type: 'image', tool: 'video-watermark' },
  },
];

const TOTAL_DURATION_MS = VIDEO_ACTS.length * ACT_DURATION_MS;
const EASE_OUT_QUINT = [0.22, 1, 0.36, 1] as const;

function formatClock(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

export const HeroMarketingVideo: React.FC<HeroMarketingVideoProps> = ({
  onNavigate,
  onOpenPdfTool,
  onOpenImageTool,
  neonGlowMode = 'full',
  isExpanded,
  onToggleExpand,
}) => {
  const [elapsedMs, setElapsedMs] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isScrubbing, setIsScrubbing] = useState(false);
  const [hoverActIdx, setHoverActIdx] = useState<number | null>(null);
  const scrubTrackRef = useRef<HTMLDivElement | null>(null);
  const lastFrameRef = useRef<number | null>(null);

  useEffect(() => {
    if (!isPlaying || isScrubbing) {
      lastFrameRef.current = null;
      return;
    }

    let rafId = 0;
    const tick = (now: number) => {
      if (lastFrameRef.current !== null) {
        const dt = Math.min(80, now - lastFrameRef.current);
        setElapsedMs((prev) => (prev + dt) % TOTAL_DURATION_MS);
      }
      lastFrameRef.current = now;
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      lastFrameRef.current = null;
    };
  }, [isPlaying, isScrubbing]);

  const actIdx = Math.min(
    VIDEO_ACTS.length - 1,
    Math.floor(elapsedMs / ACT_DURATION_MS)
  );
  const currentAct = VIDEO_ACTS[actIdx];
  const overallProgress = Math.min(1, Math.max(0, elapsedMs / TOTAL_DURATION_MS));

  const seekFromClientX = useCallback((clientX: number) => {
    const track = scrubTrackRef.current;
    if (!track) return;
    const rect = track.getBoundingClientRect();
    const ratio = Math.min(
      0.999,
      Math.max(0, (clientX - rect.left) / Math.max(1, rect.width))
    );
    setElapsedMs(ratio * TOTAL_DURATION_MS);
  }, []);

  const handleLaunchActTool = () => {
    if (currentAct.target.type === 'view') {
      onNavigate(currentAct.target.view);
    } else if (currentAct.target.type === 'pdf') {
      onOpenPdfTool(currentAct.target.tool);
    } else {
      onOpenImageTool(currentAct.target.tool);
    }
  };

  return (
    <div className="relative group">
      {neonGlowMode === 'full' && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-3 rounded-3xl bg-gradient-to-tr from-blue-600/20 via-sky-400/14 to-amber-400/10 dark:from-yellow-400/14 dark:via-amber-500/8 dark:to-transparent blur-2xl"
        />
      )}

      <LiquidCrystalCard
        accentGlow="yellow"
        className={`rounded-2xl overflow-hidden transition-shadow duration-300 ${
          neonGlowMode === 'full'
            ? 'shadow-[0_22px_54px_-14px_rgba(15,23,42,0.26),0_0_28px_-6px_rgba(var(--pl-accent-rgb),0.24)] dark:shadow-[0_24px_60px_-14px_rgba(0,0,0,0.72),0_0_30px_-8px_rgba(var(--pl-accent-rgb),0.16)]'
            : ''
        }`}
      >
        {/* Crisp Top Studio Accent Bar */}
        <div
          aria-hidden="true"
          className="h-1.5 w-full"
          style={{
            background:
              'linear-gradient(90deg, #0f172a 0%, #1e3a8a 26%, #2563eb 56%, #0ea5e9 82%, #f59e0b 100%)',
          }}
        />

        {/* Cinema 16:10 / Theater Viewport */}
        <div
          onClick={() => setIsPlaying((p) => !p)}
          role="region"
          aria-label="PaperLink product reel video"
          className={`relative w-full overflow-hidden select-none cursor-pointer bg-gradient-to-br from-[#070d1f] via-[#0d1734] to-[#172c6b] dark:from-[#06070a] dark:via-[#0d1018] dark:to-[#161923] ${
            isExpanded
              ? 'h-[430px] sm:h-[500px] lg:h-[560px]'
              : 'h-[330px] sm:h-[395px] lg:h-[445px]'
          } transition-[height] duration-300`}
        >
          {/* Ambient Studio Backdrop Glows (Compositor-only) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-20 -right-14 w-72 h-72 rounded-full blur-3xl opacity-35"
            style={{ background: 'radial-gradient(circle, #38bdf8 0%, transparent 70%)' }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-16 -left-12 w-64 h-64 rounded-full blur-3xl opacity-30"
            style={{ background: 'radial-gradient(circle, #2563eb 0%, transparent 70%)' }}
          />

          {/* Top Floating Cinema Title Overlay */}
          <div className="pointer-events-none absolute inset-x-0 top-0 z-20 px-4 sm:px-6 pt-4 pb-10 bg-gradient-to-b from-black/70 via-black/25 to-transparent flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[11px] font-mono font-semibold text-sky-300 tracking-wide truncate">
                {currentAct.kicker}
              </p>
              <AnimatePresence mode="wait">
                <motion.h2
                  key={currentAct.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -5 }}
                  transition={{ duration: 0.25, ease: EASE_OUT_QUINT }}
                  className="text-sm sm:text-lg lg:text-xl font-extrabold text-white tracking-tight leading-snug mt-0.5 max-w-xl"
                >
                  {currentAct.headline}
                </motion.h2>
              </AnimatePresence>
            </div>

            <span className="text-[11px] font-mono text-slate-300/90 tabular-nums shrink-0 pt-0.5">
              {formatClock(elapsedMs)} / {formatClock(TOTAL_DURATION_MS)}
            </span>
          </div>

          {/* Main Animated Feature Stage */}
          <div className="relative z-10 w-full h-full flex items-center justify-center px-5 sm:px-8 pt-14 pb-24">
            <AnimatePresence mode="wait">
              {/* ACT 1: COVER STUDIO & QR SYNC */}
              {currentAct.id === 'cover-studio' && (
                <motion.div
                  key="act-cover-studio"
                  initial={{ opacity: 0, scale: 0.96, y: 12 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.98, y: -10 }}
                  transition={{ duration: 0.35, ease: EASE_OUT_QUINT }}
                  className="w-full max-w-2xl grid grid-cols-12 gap-4 sm:gap-6 items-center"
                >
                  {/* Animated Floating Cover Sheet + Robot */}
                  <div className="col-span-5 relative flex items-center justify-center">
                    <div className="absolute -top-7 -left-1 z-20 pointer-events-none">
                      <MiniAiRobot
                        variant="hero"
                        expressionOverride="child-peek"
                        externalPopup={null}
                        sizeClassName="w-12 h-12 sm:w-14 sm:h-14 overflow-visible drop-shadow-[0_8px_14px_rgba(0,0,0,0.45)]"
                      />
                    </div>

                    <motion.div
                      animate={{ y: [0, -6, 0], rotate: [-1.5, 0.8, -1.5] }}
                      transition={{ repeat: Infinity, duration: 4.2, ease: 'easeInOut' }}
                      className="relative w-full max-w-[195px] aspect-[3/4] rounded-xl bg-white p-3.5 shadow-[0_24px_48px_-12px_rgba(0,0,0,0.65)] border border-sky-300/70 flex flex-col justify-between overflow-hidden"
                    >
                      <div>
                        <div
                          className="h-3.5 w-full rounded-sm mb-2.5"
                          style={{
                            background: 'linear-gradient(90deg, #0f172a, #2563eb, #38bdf8)',
                          }}
                        />
                        <div className="h-3 w-4/5 rounded-sm bg-slate-900 mb-1.5" />
                        <div className="h-2 w-3/5 rounded-sm bg-blue-600/70 mb-3" />
                        <div className="space-y-1.5">
                          <div className="h-1.5 w-full rounded bg-slate-300" />
                          <div className="h-1.5 w-5/6 rounded bg-slate-200" />
                        </div>
                      </div>

                      {/* Animated Dragged Logo Block */}
                      <motion.div
                        animate={{ x: [0, 12, 6, 0], y: [0, -8, -4, 0] }}
                        transition={{ repeat: Infinity, duration: 3.4, ease: 'easeInOut' }}
                        className="relative my-auto mx-auto w-20 h-10 rounded-lg border-2 border-dashed border-amber-400 bg-amber-50 flex items-center justify-center gap-1.5 px-2"
                      >
                        <Layers className="w-3.5 h-3.5 text-amber-600" />
                        <span className="text-[9px] font-extrabold text-slate-900">Brand Logo</span>
                        <motion.span
                          animate={{ x: [2, 6, 2], y: [2, 5, 2] }}
                          transition={{ repeat: Infinity, duration: 3.4, ease: 'easeInOut' }}
                          className="absolute -bottom-3 -right-3 text-slate-900 drop-shadow"
                        >
                          <MousePointer2 className="w-4 h-4 fill-yellow-400 text-slate-900" />
                        </motion.span>
                      </motion.div>

                      <div className="flex items-end justify-between gap-2 pt-2 border-t border-slate-100">
                        <div className="space-y-1">
                          <div className="h-1.5 w-12 rounded bg-slate-400/60" />
                          <div className="h-1.5 w-9 rounded bg-slate-300" />
                        </div>
                        <div className="relative w-12 h-12 sm:w-14 sm:h-14 rounded-lg border-2 border-blue-600 bg-white p-1 flex items-center justify-center overflow-hidden">
                          <QrCode className="w-9 h-9 text-slate-900" />
                          <motion.span
                            aria-hidden="true"
                            animate={{ y: [-20, 20, -20] }}
                            transition={{ repeat: Infinity, duration: 2.1, ease: 'easeInOut' }}
                            className="absolute inset-x-0 h-0.5 bg-sky-400 shadow-[0_0_8px_#38bdf8]"
                          />
                        </div>
                      </div>
                    </motion.div>
                  </div>

                  {/* Right Workflow Readout */}
                  <div className="col-span-7 space-y-3 text-slate-100">
                    <div className="rounded-xl bg-black/35 border border-sky-400/35 p-3.5 sm:p-4 space-y-2.5 backdrop-blur-xs">
                      <div className="flex items-center justify-between text-xs font-bold">
                        <span className="flex items-center gap-2 text-sky-300">
                          <HardDrive className="w-4 h-4" />
                          <span>Drive QR Cover + Clean Export</span>
                        </span>
                        <span className="font-mono text-[11px] text-emerald-300">Synced</span>
                      </div>

                      <div className="grid grid-cols-3 gap-2 pt-1">
                        {['Modern Cobalt', 'Editorial Serif', 'Minimal Grid'].map((tpl, i) => (
                          <motion.div
                            key={tpl}
                            animate={{
                              borderColor:
                                i === 0
                                  ? ['rgba(56,189,248,0.8)', 'rgba(250,204,21,0.9)', 'rgba(56,189,248,0.8)']
                                  : 'rgba(148,163,184,0.25)',
                            }}
                            transition={{ repeat: Infinity, duration: 3, delay: i * 0.4 }}
                            className="rounded-lg bg-white/10 border px-2 py-2 text-center"
                          >
                            <div className="h-5 rounded bg-gradient-to-r from-blue-500/70 to-sky-400/70 mb-1.5" />
                            <span className="block text-[9.5px] font-semibold text-slate-200 truncate">
                              {tpl}
                            </span>
                          </motion.div>
                        ))}
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-slate-300 pt-1">
                        <span>Drag &amp; resize objects directly</span>
                        <span className="font-mono text-amber-300 font-bold">20+ Templates</span>
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}

              {/* ACT 2: COMPANY LETTERHEAD STUDIO */}
              {currentAct.id === 'letterhead' && (
                <motion.div
                  key="act-letterhead"
                  initial={{ opacity: 0, scale: 0.96, y: 12 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.98, y: -10 }}
                  transition={{ duration: 0.35, ease: EASE_OUT_QUINT }}
                  className="w-full max-w-2xl grid grid-cols-12 gap-4 sm:gap-6 items-center"
                >
                  <div className="col-span-6 flex justify-center">
                    <motion.div
                      initial={{ y: 12 }}
                      animate={{ y: [0, -4, 0] }}
                      transition={{ repeat: Infinity, duration: 4, ease: 'easeInOut' }}
                      className="w-full max-w-[235px] aspect-[1/1.28] rounded-xl bg-white shadow-[0_24px_48px_-12px_rgba(0,0,0,0.65)] border border-slate-200 overflow-hidden flex flex-col justify-between p-4"
                    >
                      <div>
                        {/* Executive Navy Header Banner */}
                        <div className="flex items-center justify-between pb-2.5 border-b-2 border-[#1e3a8a]">
                          <div className="flex items-center gap-2">
                            <div className="w-7 h-7 rounded-md bg-[#1e3a8a] flex items-center justify-center text-white">
                              <Building2 className="w-4 h-4" />
                            </div>
                            <div>
                              <div className="h-2.5 w-20 rounded-sm bg-slate-900 mb-1" />
                              <div className="h-1.5 w-14 rounded-sm bg-blue-600/70" />
                            </div>
                          </div>
                          <div className="space-y-1 text-right">
                            <div className="h-1.5 w-12 rounded bg-slate-400 ml-auto" />
                            <div className="h-1.5 w-10 rounded bg-slate-300 ml-auto" />
                          </div>
                        </div>

                        {/* Letter Body Stagger Reveal */}
                        <div className="mt-3.5 space-y-2">
                          <motion.div
                            animate={{ width: ['40%', '85%', '85%'] }}
                            transition={{ repeat: Infinity, duration: 3.5, ease: 'easeOut' }}
                            className="h-2 rounded bg-slate-800"
                          />
                          <div className="h-1.5 w-full rounded bg-slate-300" />
                          <div className="h-1.5 w-11/12 rounded bg-slate-200" />
                          <div className="h-1.5 w-4/5 rounded bg-slate-200" />
                          <div className="h-1.5 w-full rounded bg-slate-200" />
                        </div>
                      </div>

                      {/* Animated Ink Signature & Stamp */}
                      <div className="pt-3 flex items-end justify-between border-t border-slate-100">
                        <div>
                          <svg viewBox="0 0 110 34" className="w-24 h-7 overflow-visible">
                            <motion.path
                              d="M4 24 C14 8, 22 28, 32 16 C40 6, 46 27, 56 17 C66 10, 76 22, 98 15"
                              fill="none"
                              stroke="#1d4ed8"
                              strokeWidth="2.8"
                              strokeLinecap="round"
                              initial={{ pathLength: 0 }}
                              animate={{ pathLength: [0, 1, 1] }}
                              transition={{ repeat: Infinity, duration: 3.2, ease: 'easeInOut' }}
                            />
                          </svg>
                          <div className="h-1.5 w-20 rounded bg-slate-400" />
                        </div>

                        <motion.div
                          animate={{ scale: [0.85, 1.05, 1], rotate: [-12, -8, -8] }}
                          transition={{ repeat: Infinity, duration: 3.2 }}
                          className="px-2 py-1 rounded border-2 border-emerald-600 text-[9px] font-extrabold text-emerald-700 tracking-wider"
                        >
                          OFFICIAL
                        </motion.div>
                      </div>
                    </motion.div>
                  </div>

                  <div className="col-span-6 space-y-3 text-slate-100">
                    <div className="rounded-xl bg-black/35 border border-sky-400/35 p-4 space-y-3">
                      <div className="flex items-center gap-2 text-xs font-bold text-amber-300">
                        <Building2 className="w-4 h-4" />
                        <span>Auto-Profile + Dual Export</span>
                      </div>
                      <div className="space-y-2 text-[11px] text-slate-200">
                        <div className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-white/10">
                          <span>Print-Ready PDF</span>
                          <span className="font-mono text-emerald-300 font-bold">A4 / Letter</span>
                        </div>
                        <div className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-white/10">
                          <span>Editable Word</span>
                          <span className="font-mono text-sky-300 font-bold">.DOCX</span>
                        </div>
                        <div className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-white/10">
                          <span>Saved Brand Presets</span>
                          <span className="font-mono text-amber-300 font-bold">1-Click</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}

              {/* ACT 3: PDF & OFFICE CONVERSIONS + FULL PDF EDITOR */}
              {currentAct.id === 'pdf-office' && (
                <motion.div
                  key="act-pdf-office"
                  initial={{ opacity: 0, scale: 0.96, y: 12 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.98, y: -10 }}
                  transition={{ duration: 0.35, ease: EASE_OUT_QUINT }}
                  className="w-full max-w-2xl flex flex-col sm:flex-row items-center justify-center gap-5"
                >
                  {/* Office Source Cards Flowing Into Unified PDF */}
                  <div className="flex sm:flex-col gap-2.5 shrink-0">
                    {[
                      { label: 'Word .docx', color: 'from-blue-600 to-blue-500', icon: FileType2 },
                      { label: 'PPT .pptx', color: 'from-orange-600 to-amber-500', icon: Presentation },
                      { label: 'Excel .xlsx', color: 'from-emerald-600 to-teal-500', icon: FileSpreadsheet },
                    ].map((doc, i) => {
                      const DocIcon = doc.icon;
                      return (
                        <motion.div
                          key={doc.label}
                          animate={{ x: [0, 8, 0] }}
                          transition={{ repeat: Infinity, duration: 2.4, delay: i * 0.25 }}
                          className={`px-3 py-2 rounded-xl bg-gradient-to-r ${doc.color} text-white shadow-lg flex items-center gap-2 text-xs font-bold`}
                        >
                          <DocIcon className="w-4 h-4 shrink-0" />
                          <span className="whitespace-nowrap">{doc.label}</span>
                        </motion.div>
                      );
                    })}
                  </div>

                  {/* Animated Transfer Pulse */}
                  <motion.div
                    animate={{ scale: [0.92, 1.12, 0.92], opacity: [0.7, 1, 0.7] }}
                    transition={{ repeat: Infinity, duration: 1.8 }}
                    className="w-9 h-9 rounded-full bg-yellow-400 text-black flex items-center justify-center shadow-[0_0_20px_rgba(250,204,21,0.55)] shrink-0 rotate-90 sm:rotate-0"
                  >
                    <ArrowRight className="w-4 h-4 stroke-[2.6]" />
                  </motion.div>

                  {/* Unified PDF Workspace Stage */}
                  <div className="flex-1 w-full rounded-xl bg-white p-4 shadow-[0_24px_48px_-12px_rgba(0,0,0,0.65)] border border-sky-300/60 space-y-3">
                    <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                      <span className="flex items-center gap-1.5 text-xs font-extrabold text-slate-900">
                        <FileText className="w-4 h-4 text-rose-600" />
                        <span>Unified PDF Workspace</span>
                      </span>
                      <span className="font-mono text-[10px] font-bold text-blue-700">
                        22 Local Tools
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      {[
                        { label: 'Merge & Split', icon: Layers, accent: 'text-blue-600' },
                        { label: 'Sign & Stamp', icon: PenTool, accent: 'text-amber-600' },
                        { label: 'Lock / Unlock', icon: Lock, accent: 'text-emerald-600' },
                        { label: 'Compress Size', icon: Minimize2, accent: 'text-rose-600' },
                      ].map((feat, idx) => {
                        const FeatIcon = feat.icon;
                        return (
                          <motion.div
                            key={feat.label}
                            animate={{ y: [0, idx % 2 === 0 ? -2 : 2, 0] }}
                            transition={{ repeat: Infinity, duration: 2.6, delay: idx * 0.2 }}
                            className="px-2.5 py-2 rounded-lg bg-slate-50 border border-slate-200 flex items-center gap-2"
                          >
                            <FeatIcon className={`w-3.5 h-3.5 shrink-0 ${feat.accent}`} />
                            <span className="text-[11px] font-bold text-slate-800 truncate">
                              {feat.label}
                            </span>
                          </motion.div>
                        );
                      })}
                    </div>
                  </div>
                </motion.div>
              )}

              {/* ACT 4: CROP & AUTO-SCAN + WATERMARK REMOVER */}
              {currentAct.id === 'scan-clean' && (
                <motion.div
                  key="act-scan-clean"
                  initial={{ opacity: 0, scale: 0.96, y: 12 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.98, y: -10 }}
                  transition={{ duration: 0.35, ease: EASE_OUT_QUINT }}
                  className="w-full max-w-2xl grid grid-cols-12 gap-5 items-center"
                >
                  <div className="col-span-6 flex items-center justify-center">
                    <motion.div
                      animate={{
                        rotate: [-7, 0, 0, -7],
                        skewX: [5, 0, 0, 5],
                        scale: [0.94, 1.03, 1.03, 0.94],
                      }}
                      transition={{ repeat: Infinity, duration: 4.2, ease: 'easeInOut' }}
                      className="relative w-40 sm:w-44 h-52 sm:h-56 rounded-xl bg-white border-2 border-sky-400 shadow-[0_24px_48px_rgba(0,0,0,0.6)] p-4 flex flex-col justify-between overflow-hidden"
                    >
                      {/* Corner Detection Brackets */}
                      <span className="absolute top-1.5 left-1.5 w-3 h-3 border-t-2 border-l-2 border-blue-600" />
                      <span className="absolute top-1.5 right-1.5 w-3 h-3 border-t-2 border-r-2 border-blue-600" />
                      <span className="absolute bottom-1.5 left-1.5 w-3 h-3 border-b-2 border-l-2 border-blue-600" />
                      <span className="absolute bottom-1.5 right-1.5 w-3 h-3 border-b-2 border-r-2 border-blue-600" />

                      <div className="space-y-2">
                        <div className="h-2.5 w-4/5 rounded bg-slate-900" />
                        <div className="h-1.5 w-full rounded bg-slate-300" />
                        <div className="h-1.5 w-5/6 rounded bg-slate-300" />
                        <div className="h-1.5 w-3/4 rounded bg-slate-200" />
                      </div>

                      {/* Fading Diagonal Watermark Being Cleaned */}
                      <motion.div
                        animate={{ opacity: [0.55, 0.05, 0.05, 0.55] }}
                        transition={{ repeat: Infinity, duration: 4.2, ease: 'easeInOut' }}
                        className="my-auto text-center -rotate-18 font-extrabold text-sm tracking-widest text-rose-500/70 select-none"
                      >
                        CAMSCAN STAMP
                      </motion.div>

                      <div className="space-y-1.5">
                        <div className="h-1.5 w-full rounded bg-slate-300" />
                        <div className="h-1.5 w-4/5 rounded bg-slate-200" />
                      </div>

                      {/* Laser Scan Sweep */}
                      <motion.div
                        animate={{ y: [-200, 220] }}
                        transition={{ repeat: Infinity, duration: 2.1, ease: 'linear' }}
                        className="pointer-events-none absolute inset-x-0 h-8 bg-gradient-to-b from-transparent via-sky-400/55 to-transparent"
                      />
                    </motion.div>
                  </div>

                  <div className="col-span-6 space-y-3 text-slate-100">
                    <div className="flex items-center gap-3">
                      <MiniAiRobot
                        variant="hero"
                        expressionOverride="push"
                        sizeClassName="w-12 h-12 overflow-visible drop-shadow-[0_6px_14px_rgba(0,0,0,0.45)]"
                      />
                      <div>
                        <p className="text-sm font-extrabold text-sky-300 flex items-center gap-1.5">
                          <ScanLine className="w-4 h-4" />
                          <span>Perspective &amp; Shadow Lift</span>
                        </p>
                        <p className="text-xs text-slate-300">
                          Snaps crooked photos flat &amp; brightens paper contrast.
                        </p>
                      </div>
                    </div>

                    <div className="rounded-xl bg-black/35 border border-sky-400/35 p-3.5 space-y-2">
                      <div className="flex justify-between text-[11px] font-bold">
                        <span>Scanner Cleanup</span>
                        <span className="font-mono text-emerald-300">100% Crisp White</span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-white/15 overflow-hidden">
                        <motion.div
                          animate={{ width: ['15%', '100%', '100%'] }}
                          transition={{ repeat: Infinity, duration: 3.4, ease: 'easeInOut' }}
                          className="h-full rounded-full bg-gradient-to-r from-blue-600 via-sky-400 to-emerald-400"
                        />
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}

              {/* ACT 5: IMAGE STUDIO (BG REMOVER, UPSCALE 4X & BATCH) */}
              {currentAct.id === 'image-studio' && (
                <motion.div
                  key="act-image-studio"
                  initial={{ opacity: 0, scale: 0.96, y: 12 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.98, y: -10 }}
                  transition={{ duration: 0.35, ease: EASE_OUT_QUINT }}
                  className="w-full max-w-2xl grid grid-cols-12 gap-5 items-center"
                >
                  {/* Animated Split Curtain Comparison Card */}
                  <div className="col-span-6">
                    <div className="relative h-48 sm:h-52 rounded-xl overflow-hidden border-2 border-sky-400/70 shadow-[0_24px_48px_rgba(0,0,0,0.6)]">
                      {/* Checkerboard Transparent Right Half */}
                      <div
                        className="absolute inset-0 flex items-center justify-center"
                        style={{
                          backgroundColor: '#e2e8f0',
                          backgroundImage:
                            'linear-gradient(45deg,#cbd5e1 25%,transparent 25%),linear-gradient(-45deg,#cbd5e1 25%,transparent 25%),linear-gradient(45deg,transparent 75%,#cbd5e1 75%),linear-gradient(-45deg,transparent 75%,#cbd5e1 75%)',
                          backgroundSize: '18px 18px',
                          backgroundPosition: '0 0,0 9px,9px -9px,-9px 0',
                        }}
                      >
                        {/* Clean Cutout Subject */}
                        <div className="w-24 h-24 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-800 shadow-[0_14px_24px_rgba(15,23,42,0.4)] flex items-center justify-center border-2 border-white">
                          <Wand2 className="w-10 h-10 text-yellow-300" />
                        </div>
                      </div>

                      {/* Original Cluttered Left Half Sliding */}
                      <motion.div
                        animate={{ clipPath: ['inset(0 75% 0 0)', 'inset(0 25% 0 0)', 'inset(0 75% 0 0)'] }}
                        transition={{ repeat: Infinity, duration: 3.6, ease: 'easeInOut' }}
                        className="absolute inset-0 bg-gradient-to-br from-slate-700 via-slate-600 to-amber-900/60 flex items-center justify-center"
                      >
                        <div className="w-24 h-24 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-800 flex items-center justify-center border-2 border-white">
                          <Wand2 className="w-10 h-10 text-yellow-300" />
                        </div>
                      </motion.div>

                      {/* Divider Line */}
                      <motion.div
                        animate={{ left: ['25%', '75%', '25%'] }}
                        transition={{ repeat: Infinity, duration: 3.6, ease: 'easeInOut' }}
                        className="absolute inset-y-0 w-0.5 bg-yellow-400 shadow-[0_0_10px_#facc15]"
                      />

                      <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-black/75 text-white text-[10px] font-bold">
                        Original
                      </span>
                      <span className="absolute top-2 right-2 px-2 py-0.5 rounded bg-yellow-400 text-black text-[10px] font-extrabold">
                        Alpha Cutout
                      </span>
                    </div>
                  </div>

                  <div className="col-span-6 space-y-2.5 text-slate-100">
                    {[
                      { label: 'AI & Color Key BG Remover', tag: 'Split Compare', icon: Eraser },
                      { label: 'Vector & Photo Upscaler', tag: '2× / 4× HD', icon: Sparkles },
                      { label: 'Photo Batch Studio + Looks', tag: 'ZIP Export', icon: Layers },
                    ].map((row, idx) => {
                      const RowIcon = row.icon;
                      return (
                        <motion.div
                          key={row.label}
                          animate={{ x: [0, 3, 0] }}
                          transition={{ repeat: Infinity, duration: 2.8, delay: idx * 0.25 }}
                          className="rounded-xl bg-black/35 border border-sky-400/35 px-3.5 py-2.5 flex items-center justify-between gap-2"
                        >
                          <span className="flex items-center gap-2 text-xs font-bold truncate">
                            <RowIcon className="w-4 h-4 text-yellow-400 shrink-0" />
                            <span className="truncate">{row.label}</span>
                          </span>
                          <span className="font-mono text-[10px] font-bold text-sky-300 shrink-0">
                            {row.tag}
                          </span>
                        </motion.div>
                      );
                    })}
                  </div>
                </motion.div>
              )}

              {/* ACT 6: VIDEO WATERMARK & QUALITY ENHANCER */}
              {currentAct.id === 'video-studio' && (
                <motion.div
                  key="act-video-studio"
                  initial={{ opacity: 0, scale: 0.96, y: 12 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.98, y: -10 }}
                  transition={{ duration: 0.35, ease: EASE_OUT_QUINT }}
                  className="w-full max-w-2xl grid grid-cols-12 gap-5 items-center"
                >
                  {/* Video Frame with Dragging Watermark */}
                  <div className="col-span-7">
                    <div className="relative h-48 sm:h-52 rounded-xl overflow-hidden border-2 border-yellow-400/70 bg-gradient-to-tr from-slate-900 via-blue-950 to-sky-900 shadow-[0_24px_48px_rgba(0,0,0,0.65)] p-3 flex flex-col justify-between">
                      {/* Animated Horizon Wave simulating moving video footage */}
                      <motion.div
                        animate={{ x: [-20, 20, -20] }}
                        transition={{ repeat: Infinity, duration: 4.5, ease: 'easeInOut' }}
                        className="absolute inset-x-0 bottom-10 h-24 opacity-45 bg-gradient-to-r from-sky-400/30 via-blue-500/40 to-amber-400/30 blur-xl pointer-events-none"
                      />

                      <div className="relative z-10 flex items-center justify-between text-[10px] font-mono text-sky-200">
                        <span className="flex items-center gap-1.5 font-bold">
                          <Film className="w-3.5 h-3.5 text-yellow-400" />
                          <span>1920×1080 · High Quality</span>
                        </span>
                        <span className="text-emerald-300 font-bold">HDR Clarity ON</span>
                      </div>

                      {/* Draggable Watermark Being Positioned Live */}
                      <motion.div
                        animate={{ x: [12, 85, 45, 12], y: [8, 28, 12, 8] }}
                        transition={{ repeat: Infinity, duration: 4, ease: 'easeInOut' }}
                        className="relative z-10 w-fit px-2.5 py-1.5 rounded-lg border-2 border-dashed border-yellow-400 bg-black/55 backdrop-blur-xs flex items-center gap-1.5 shadow-lg"
                      >
                        <Stamp className="w-3.5 h-3.5 text-yellow-400" />
                        <span className="text-[11px] font-extrabold text-white">
                          BRAND LOGO
                        </span>
                        <MousePointer2 className="w-3.5 h-3.5 fill-yellow-400 text-slate-900 ml-1" />
                      </motion.div>

                      {/* Mini Timeline Scrubber inside video demo */}
                      <div className="relative z-10 space-y-1.5">
                        <div className="h-5 rounded bg-black/45 border border-white/15 flex items-center gap-1 px-2">
                          {[35, 70, 45, 85, 60, 90, 50, 75, 40, 80, 55, 70].map((h, i) => (
                            <motion.span
                              key={i}
                              animate={{ scaleY: [0.5, 1, 0.65] }}
                              transition={{
                                repeat: Infinity,
                                duration: 1.2,
                                delay: i * 0.08,
                              }}
                              style={{ height: `${Math.round(h * 0.16)}px` }}
                              className="flex-1 rounded-full bg-sky-400/80"
                            />
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Video Editor Inspector Highlights */}
                  <div className="col-span-5 space-y-2.5 text-slate-100">
                    <div className="rounded-xl bg-black/35 border border-emerald-400/40 p-3 space-y-2">
                      <div className="flex items-center gap-2 text-xs font-bold text-emerald-300">
                        <Check className="w-4 h-4 shrink-0" />
                        <span>Remove Watermark BG</span>
                      </div>
                      <p className="text-[11px] text-slate-300 leading-snug">
                        Auto-strips solid logo backgrounds before stamping onto your video.
                      </p>
                    </div>

                    <div className="rounded-xl bg-black/35 border border-sky-400/35 p-3 space-y-1.5">
                      <p className="text-[11px] font-bold text-yellow-300">
                        Export Quality Tiers
                      </p>
                      <div className="grid grid-cols-3 gap-1 text-[10px] font-bold text-center">
                        <span className="py-1 rounded bg-yellow-400 text-black">High</span>
                        <span className="py-1 rounded bg-white/10 text-slate-200">Medium</span>
                        <span className="py-1 rounded bg-white/10 text-slate-200">Low</span>
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Center Pause Overlay Indicator (when paused) */}
          {!isPlaying && (
            <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-black/25">
              <div className="w-14 h-14 rounded-full bg-yellow-400/95 text-black flex items-center justify-center shadow-[0_12px_32px_rgba(0,0,0,0.45)]">
                <Play className="w-6 h-6 fill-current ml-0.5" />
              </div>
            </div>
          )}

          {/* Measured Bottom Scrim + Video Caption & Continuous Scrub Bar */}
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute inset-x-0 bottom-0 z-30 bg-gradient-to-t from-black/92 via-black/72 to-transparent px-4 sm:px-6 pt-8 pb-3.5 space-y-2.5"
          >
            <p className="text-xs sm:text-[13px] text-slate-200 leading-snug max-w-2xl line-clamp-2">
              {currentAct.caption}
            </p>

            {/* Continuous Video Timeline Scrubber */}
            <div
              ref={scrubTrackRef}
              role="slider"
              aria-label="Marketing video timeline"
              aria-valuemin={0}
              aria-valuemax={Math.round(TOTAL_DURATION_MS / 1000)}
              aria-valuenow={Math.round(elapsedMs / 1000)}
              tabIndex={0}
              onPointerDown={(e) => {
                e.stopPropagation();
                setIsScrubbing(true);
                seekFromClientX(e.clientX);
              }}
              onPointerMove={(e) => {
                if (isScrubbing) seekFromClientX(e.clientX);
                const rect = e.currentTarget.getBoundingClientRect();
                const ratio = Math.min(0.999, Math.max(0, (e.clientX - rect.left) / Math.max(1, rect.width)));
                setHoverActIdx(Math.floor(ratio * VIDEO_ACTS.length));
              }}
              onPointerUp={() => setIsScrubbing(false)}
              onPointerLeave={() => {
                setIsScrubbing(false);
                setHoverActIdx(null);
              }}
              className="relative h-4 flex items-center cursor-pointer group/scrub"
            >
              <div className="relative w-full h-1.5 group-hover/scrub:h-2 rounded-full bg-white/25 overflow-hidden transition-[height] duration-150">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-blue-500 via-sky-400 to-yellow-400 origin-left"
                  style={{ width: `${overallProgress * 100}%` }}
                />
                {/* Subtle chapter tick notches inside the scrub bar */}
                {VIDEO_ACTS.slice(1).map((act, i) => (
                  <span
                    key={act.id}
                    aria-hidden="true"
                    style={{ left: `${((i + 1) / VIDEO_ACTS.length) * 100}%` }}
                    className="absolute inset-y-0 w-0.5 bg-black/50"
                  />
                ))}
              </div>

              {/* Hover Chapter Tooltip */}
              {hoverActIdx !== null && VIDEO_ACTS[hoverActIdx] && (
                <div
                  style={{
                    left: `${Math.min(82, Math.max(18, ((hoverActIdx + 0.5) / VIDEO_ACTS.length) * 100))}%`,
                  }}
                  className="pointer-events-none -translate-x-1/2 absolute -top-7 px-2 py-0.5 rounded bg-zinc-950/95 border border-white/15 text-[10px] font-semibold text-white whitespace-nowrap shadow-md"
                >
                  {VIDEO_ACTS[hoverActIdx].kicker.split('·')[0].trim()}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Clean Video Transport & Action Footer Bar */}
        <div className="px-4 py-2.5 bg-[var(--pl-surface)] border-t border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsPlaying((p) => !p)}
              aria-label={isPlaying ? 'Pause marketing video' : 'Play marketing video'}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-[var(--pl-surface-soft)] hover:border-[var(--pl-accent)] text-xs font-bold text-zinc-900 dark:text-white cursor-pointer transition-colors whitespace-nowrap shrink-0"
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{isPlaying ? 'Pause' : 'Play'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setElapsedMs(0);
                setIsPlaying(true);
              }}
              aria-label="Replay marketing video"
              title="Replay from start"
              className="p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-[var(--pl-surface-soft)] hover:border-[var(--pl-accent)] text-zinc-700 dark:text-zinc-300 cursor-pointer transition-colors shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={onToggleExpand}
              aria-label={isExpanded ? 'Exit wide video view' : 'Expand marketing video'}
              title={isExpanded ? 'Standard size' : 'Theater wide view'}
              className="hidden lg:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-[var(--pl-surface-soft)] hover:border-[var(--pl-accent)] text-[11px] font-semibold text-zinc-700 dark:text-zinc-300 cursor-pointer transition-colors whitespace-nowrap shrink-0"
            >
              {isExpanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Expand className="w-3.5 h-3.5" />}
              <span>{isExpanded ? 'Fit' : 'Expand'}</span>
            </button>

            <span className="hidden sm:inline-flex items-center gap-1 text-[11px] text-zinc-500 dark:text-zinc-400 pl-1 whitespace-nowrap">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>All features previewed live</span>
            </span>
          </div>

          <LiquidCrystalButton
            variant="primary"
            onClick={handleLaunchActTool}
            className="px-4 py-2 rounded-xl text-xs whitespace-nowrap shrink-0"
          >
            <span>{currentAct.ctaLabel}</span>
            <ArrowRight className="w-3.5 h-3.5 stroke-[2.5]" />
          </LiquidCrystalButton>
        </div>
      </LiquidCrystalCard>
    </div>
  );
};
