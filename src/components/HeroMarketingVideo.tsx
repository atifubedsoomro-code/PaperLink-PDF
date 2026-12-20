import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { NeonGlowMode } from './SettingsModal';
import { PdfToolTab } from './PdfToolsPanel';
import { ImageToolTab } from './ImageToolsPanel';
import { AppView } from './Navbar';

export interface HeroMarketingVideoProps {
  onNavigate?: (view: AppView | 'batch' | 'library') => void;
  onOpenPdfTool?: (tool: PdfToolTab) => void;
  onOpenImageTool?: (tool: ImageToolTab) => void;
  neonGlowMode?: NeonGlowMode;
  isExpanded: boolean;
  onToggleExpand: () => void;
  enable3DTilt?: boolean;
}

const PROMO_VIDEO_SRC = '/assets/aistudio/PaperLink_PDF_and_Image_Tools_Promo_14517d22.mp4';

function formatSec(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

export const HeroMarketingVideo: React.FC<HeroMarketingVideoProps> = ({
  neonGlowMode = 'full',
  isExpanded,
  onToggleExpand,
  enable3DTilt = false,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const userPausedRef = useRef(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isHovering, setIsHovering] = useState(false);

  useEffect(() => {
    const vid = videoRef.current;
    if (!vid) return;
    vid.muted = isMuted;
  }, [isMuted]);

  // Auto-play (muted) when mobile demo is visible / user pauses scroll on it, pause off-screen
  useEffect(() => {
    const el = containerRef.current;
    const vid = videoRef.current;
    if (!el || !vid) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return;

    let settleTimer = 0;

    const tryAutoPlay = () => {
      if (document.hidden || userPausedRef.current) return;
      vid.muted = true;
      setIsMuted(true);
      void vid
        .play()
        .then(() => {
          setIsPlaying(true);
        })
        .catch(() => {
          setIsPlaying(false);
        });
    };

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        if (entry.isIntersecting && entry.intersectionRatio >= 0.35) {
          if (settleTimer) window.clearTimeout(settleTimer);
          settleTimer = window.setTimeout(tryAutoPlay, 140);
        } else {
          if (settleTimer) {
            window.clearTimeout(settleTimer);
            settleTimer = 0;
          }
          userPausedRef.current = false;
          if (!vid.paused) {
            vid.pause();
            setIsPlaying(false);
          }
        }
      },
      { threshold: [0, 0.35, 0.65] }
    );

    observer.observe(el);
    return () => {
      if (settleTimer) window.clearTimeout(settleTimer);
      observer.disconnect();
    };
  }, []);

  const handleTogglePlay = async () => {
    const vid = videoRef.current;
    if (!vid) return;
    if (vid.paused || vid.ended) {
      userPausedRef.current = false;
      if (vid.ended) vid.currentTime = 0;
      try {
        await vid.play();
        setIsPlaying(true);
      } catch {
        // Fallback if browser blocks unmuted playback on first interaction
        vid.muted = true;
        setIsMuted(true);
        try {
          await vid.play();
          setIsPlaying(true);
        } catch {
          setIsPlaying(false);
        }
      }
    } else {
      userPausedRef.current = true;
      vid.pause();
      setIsPlaying(false);
    }
  };

  const handleReplay = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const vid = videoRef.current;
    if (!vid) return;
    userPausedRef.current = false;
    vid.currentTime = 0;
    setCurrentTime(0);
    try {
      await vid.play();
      setIsPlaying(true);
    } catch {
      vid.muted = true;
      setIsMuted(true);
      try {
        await vid.play();
        setIsPlaying(true);
      } catch {
        setIsPlaying(false);
      }
    }
  };

  const handleScrub = (e: React.ChangeEvent<HTMLInputElement>) => {
    const vid = videoRef.current;
    if (!vid) return;
    const nextTime = Number(e.target.value);
    vid.currentTime = nextTime;
    setCurrentTime(nextTime);
  };

  const progressPct = duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;

  return (
    <div
      ref={containerRef}
      className={`relative flex flex-col items-center justify-center px-6 sm:px-10 py-5 sm:py-7 overflow-visible ${
        enable3DTilt ? 'x-phone' : ''
      }`}
    >
      {/* Studio Ambient Multi-Layer Animated Blue Light System (Zero hard boxes or borders) */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 flex items-center justify-center overflow-visible ${
          neonGlowMode === 'subtle' ? 'opacity-60' : 'opacity-100'
        }`}
      >
        {/* 1. Wide Seamless Radial Atmospheric Diffusion */}
        <motion.div
          animate={{
            scale: [0.96, 1.05, 0.96],
            opacity: [0.68, 0.95, 0.68],
          }}
          transition={{ repeat: Infinity, duration: 5.8, ease: 'easeInOut' }}
          className="absolute w-[390px] sm:w-[470px] h-[540px] sm:h-[620px] rounded-full"
          style={{
            background:
              'radial-gradient(ellipse 68% 72% at 50% 48%, rgba(37, 99, 235, 0.34) 0%, rgba(56, 189, 248, 0.18) 38%, rgba(37, 99, 235, 0.06) 58%, transparent 74%)',
          }}
        />

        {/* 2. Drifting Sapphire-Cyan Upper Right Light Orb */}
        <motion.div
          animate={{
            x: [22, 42, 12, 22],
            y: [-88, -118, -72, -88],
            opacity: [0.55, 0.9, 0.62, 0.55],
            scale: [0.95, 1.08, 0.98, 0.95],
          }}
          transition={{ repeat: Infinity, duration: 8.4, ease: 'easeInOut' }}
          className="absolute w-56 h-56 sm:w-64 sm:h-64 rounded-full blur-[54px]"
          style={{
            background:
              'radial-gradient(circle, rgba(56, 189, 248, 0.52) 0%, rgba(37, 99, 235, 0.24) 55%, transparent 78%)',
          }}
        />

        {/* 3. Counter-Drifting Electric Royal Blue Lower Left Light Orb */}
        <motion.div
          animate={{
            x: [-24, -44, -14, -24],
            y: [86, 114, 70, 86],
            opacity: [0.5, 0.86, 0.58, 0.5],
            scale: [1, 1.1, 0.96, 1],
          }}
          transition={{ repeat: Infinity, duration: 9.6, ease: 'easeInOut' }}
          className="absolute w-60 h-60 sm:w-72 sm:h-72 rounded-full blur-[58px]"
          style={{
            background:
              'radial-gradient(circle, rgba(37, 99, 235, 0.54) 0%, rgba(79, 70, 229, 0.22) 52%, transparent 78%)',
          }}
        />

        {/* 4. Tight Soft Edge-Kissing Backlight Behind Phone Silhouette */}
        <motion.div
          animate={{
            opacity: [0.46, 0.82, 0.46],
            scale: [0.98, 1.02, 0.98],
          }}
          transition={{ repeat: Infinity, duration: 3.8, ease: 'easeInOut' }}
          className={`rounded-[52px] blur-2xl transition-all duration-300 ${
            isExpanded
              ? 'w-[304px] sm:w-[328px] h-[584px] sm:h-[626px]'
              : 'w-[250px] sm:w-[270px] h-[488px] sm:h-[524px]'
          }`}
          style={{
            background:
              'radial-gradient(ellipse at 50% 50%, rgba(56, 189, 248, 0.52) 0%, rgba(37, 99, 235, 0.36) 56%, transparent 82%)',
          }}
        />
      </div>

      {/* Realistic Apple iPhone 16 Pro Titanium Mockup */}
      <div
        onMouseEnter={() => setIsHovering(true)}
        onMouseLeave={() => setIsHovering(false)}
        className={`relative z-10 transition-all duration-300 ${
          isExpanded ? 'w-[306px] sm:w-[330px]' : 'w-[252px] sm:w-[272px]'
        }`}
      >
        {/* Grounded Studio Contact & Ambient Floor Shadow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-4 left-1/2 -translate-x-1/2 w-[82%] h-7 rounded-full bg-slate-950/32 dark:bg-black/75 blur-xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-2 left-1/2 -translate-x-1/2 w-[50%] h-3 rounded-full bg-blue-950/40 dark:bg-blue-950/70 blur-md"
        />

        {/* Left Side Physical Hardware Buttons (Action + Volume Up/Down) */}
        <span
          aria-hidden="true"
          className="absolute -left-[3px] top-[84px] w-[3px] h-5 rounded-l-[2.5px] bg-gradient-to-b from-slate-300 via-slate-500 to-slate-700 border-l border-white/50 shadow-xs"
        />
        <span
          aria-hidden="true"
          className="absolute -left-[3px] top-[118px] w-[3px] h-9 rounded-l-[2.5px] bg-gradient-to-b from-slate-300 via-slate-500 to-slate-700 border-l border-white/50 shadow-xs"
        />
        <span
          aria-hidden="true"
          className="absolute -left-[3px] top-[163px] w-[3px] h-9 rounded-l-[2.5px] bg-gradient-to-b from-slate-300 via-slate-500 to-slate-700 border-l border-white/50 shadow-xs"
        />
        {/* Right Side Power Button */}
        <span
          aria-hidden="true"
          className="absolute -right-[3px] top-[130px] w-[3px] h-14 rounded-r-[2.5px] bg-gradient-to-b from-slate-300 via-slate-500 to-slate-700 border-r border-white/50 shadow-xs"
        />

        {/* Brushed Natural Titanium Outer Chassis with Clean 3-Tier Depth Shadow */}
        <div
          className="relative rounded-[46px] p-[3.5px] ring-1 ring-inset ring-white/45 shadow-[0_28px_58px_-14px_rgba(15,23,42,0.48),0_10px_22px_-8px_rgba(15,23,42,0.24),0_0_24px_-6px_rgba(56,189,248,0.28)] dark:shadow-[0_32px_68px_-14px_rgba(0,0,0,0.85),0_0_28px_-4px_rgba(56,189,248,0.34)]"
          style={{
            background:
              'linear-gradient(145deg, #e2e8f0 0%, #94a3b8 16%, #334155 46%, #475569 76%, #cbd5e1 100%)',
          }}
        >
          {/* Subtle Side Antenna Seam Notches */}
          <span aria-hidden="true" className="absolute left-0 top-14 w-[3.5px] h-[2px] bg-slate-900/45" />
          <span aria-hidden="true" className="absolute right-0 top-14 w-[3.5px] h-[2px] bg-slate-900/45" />
          <span aria-hidden="true" className="absolute left-0 bottom-14 w-[3.5px] h-[2px] bg-slate-900/45" />
          <span aria-hidden="true" className="absolute right-0 bottom-14 w-[3.5px] h-[2px] bg-slate-900/45" />

          {/* Precision Ultra-Thin Ceramic Black Display Bezel */}
          <div className="relative rounded-[42.5px] bg-[#04060b] p-[5.5px] ring-1 ring-white/15 shadow-[inset_0_0_5px_rgba(255,255,255,0.12)]">
            {/* Edge-to-Edge Unified OLED Display Screen */}
            <div className="relative rounded-[37px] overflow-hidden bg-[#eef4ff] flex flex-col">
              {/* Top Speaker Slit */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-[1.5px] left-1/2 -translate-x-1/2 z-30 w-10 h-[2px] rounded-full bg-zinc-700/80"
              />

              {/* Authentic Apple iOS Status Bar + Dynamic Island */}
              <div className="relative z-20 h-7.5 px-4 bg-[#eff4ff] flex items-center justify-between shrink-0 select-none">
                {/* iOS Clock */}
                <span className="text-[11px] font-bold tracking-tight text-slate-900 tabular-nums pl-0.5">
                  9:41
                </span>

                {/* Apple Dynamic Island Capsule with TrueDepth Lens & Live Activity Bars */}
                <div className="relative flex items-center justify-between px-2 w-[76px] h-[20px] rounded-full bg-[#05070a] shadow-[0_2px_6px_rgba(0,0,0,0.32),inset_0_0_0_0.5px_rgba(255,255,255,0.16)]">
                  {isPlaying ? (
                    <div className="flex items-end gap-[1.5px] h-2 pl-0.5">
                      {[0.6, 1, 0.7].map((scale, idx) => (
                        <motion.span
                          key={idx}
                          animate={{ height: ['3px', `${Math.round(scale * 8)}px`, '3px'] }}
                          transition={{
                            repeat: Infinity,
                            duration: 0.65,
                            delay: idx * 0.14,
                            ease: 'easeInOut',
                          }}
                          className="w-[1.5px] rounded-full bg-sky-400"
                        />
                      ))}
                    </div>
                  ) : (
                    <span className="w-2 h-2 rounded-full bg-[#111827] border border-white/5" />
                  )}

                  {/* Glossy Sapphire Front Camera Lens */}
                  <span
                    className="w-2.5 h-2.5 rounded-full flex items-center justify-center ring-1 ring-white/10"
                    style={{
                      background:
                        'radial-gradient(circle at 35% 35%, #38bdf8 0%, #1e3a8a 42%, #020617 85%)',
                    }}
                  >
                    <span className="w-[2px] h-[2px] rounded-full bg-sky-200/90 -translate-x-[1px] -translate-y-[1px]" />
                  </span>
                </div>

                {/* iOS Signal & Battery Cluster */}
                <div className="flex items-center gap-1 pr-0.5 text-slate-900">
                  <div className="flex items-end gap-[1px] h-2">
                    <span className="w-[1.5px] h-[3px] rounded-xs bg-slate-900" />
                    <span className="w-[1.5px] h-[4.5px] rounded-xs bg-slate-900" />
                    <span className="w-[1.5px] h-[6px] rounded-xs bg-slate-900" />
                    <span className="w-[1.5px] h-[7.5px] rounded-xs bg-slate-900" />
                  </div>
                  <div className="flex items-center">
                    <div className="w-[14px] h-[7.5px] rounded-[2px] border border-slate-900/85 p-[1px] flex items-center">
                      <div className="w-full h-full rounded-[1px] bg-slate-900" />
                    </div>
                    <span className="w-[1px] h-[3px] bg-slate-900/80 rounded-r-xs ml-[0.5px]" />
                  </div>
                </div>
              </div>

              {/* 9:16 Playable Promo Video Viewport (Sibling controls prevent nested-interactive) */}
              <div className="relative w-full aspect-[9/16] bg-[#eef4ff] select-none overflow-hidden group">
                <video
                  ref={videoRef}
                  src={PROMO_VIDEO_SRC}
                  muted={isMuted}
                  loop
                  playsInline
                  preload="metadata"
                  onLoadedMetadata={(e) => {
                    const vid = e.currentTarget;
                    if (Number.isFinite(vid.duration)) setDuration(vid.duration);
                    if (vid.currentTime === 0) vid.currentTime = 0.08;
                  }}
                  onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
                  onPlay={() => setIsPlaying(true)}
                  onPause={() => setIsPlaying(false)}
                  onEnded={() => setIsPlaying(false)}
                  className="w-full h-full object-cover block pointer-events-none"
                />

                {/* Full-Bleed Play/Pause Toggle Button (Sibling to Bottom Control Bar) */}
                <button
                  type="button"
                  onClick={() => void handleTogglePlay()}
                  aria-label={
                    isPlaying
                      ? 'Pause PaperLink iPhone preview video'
                      : 'Watch Demo — play PaperLink iPhone preview video'
                  }
                  className={`absolute inset-0 z-10 flex flex-col items-center justify-center cursor-pointer transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-sky-400 ${
                    !isPlaying ? 'bg-slate-950/22 backdrop-blur-[1px]' : 'bg-transparent'
                  }`}
                >
                  {!isPlaying && (
                    <>
                      <motion.span
                        whileHover={{ scale: 1.07 }}
                        whileTap={{ scale: 0.95 }}
                        className="w-14 h-14 rounded-2xl bg-[linear-gradient(180deg,#3b82f6_0%,#2563eb_55%,#1d4ed8_100%)] text-white flex items-center justify-center shadow-[0_14px_30px_rgba(37,99,235,0.6),inset_0_1px_0_rgba(255,255,255,0.45)] border border-sky-300/60"
                      >
                        <Play className="w-6 h-6 fill-current ml-0.5" />
                      </motion.span>
                      <span className="mt-2.5 px-3 py-1 rounded-lg bg-slate-950/85 border border-sky-400/40 text-[11px] font-bold text-white tracking-wide shadow-md">
                        Watch Demo
                      </span>
                    </>
                  )}
                </button>

                {/* Subtle Bottom Glass Control Bar Inside Screen */}
                <div
                  className={`absolute inset-x-2 bottom-2.5 z-20 rounded-xl bg-slate-950/82 backdrop-blur-md border border-white/15 px-2 py-1 text-white transition-opacity duration-200 ${
                    !isPlaying || isHovering ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 focus-within:opacity-100'
                  }`}
                >
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      data-compact-control="true"
                      onClick={() => void handleTogglePlay()}
                      aria-label={isPlaying ? 'Pause video' : 'Play video'}
                      className="min-w-[26px] min-h-[26px] inline-flex items-center justify-center rounded-md hover:bg-white/15 text-white cursor-pointer shrink-0 transition-colors"
                    >
                      {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 fill-current" />}
                    </button>

                    <input
                      type="range"
                      min={0}
                      max={duration > 0 ? duration : 1}
                      step={0.1}
                      value={Math.min(currentTime, duration || 1)}
                      onChange={handleScrub}
                      aria-label="Video seek timeline"
                      className="w-full h-6 accent-blue-400 cursor-pointer bg-transparent"
                      style={{
                        backgroundImage: `linear-gradient(to right, #38bdf8 ${progressPct}%, rgba(255,255,255,0.22) ${progressPct}%)`,
                        backgroundRepeat: 'no-repeat',
                        backgroundPosition: 'center',
                        backgroundSize: '100% 4px',
                      }}
                    />

                    <span className="text-[9.5px] font-mono text-slate-300 tabular-nums shrink-0">
                      {formatSec(currentTime)}
                    </span>

                    <button
                      type="button"
                      data-compact-control="true"
                      onClick={() => setIsMuted((m) => !m)}
                      aria-label={isMuted ? 'Unmute video' : 'Mute video'}
                      className="min-w-[26px] min-h-[26px] inline-flex items-center justify-center rounded-md hover:bg-white/15 text-slate-200 cursor-pointer shrink-0 transition-colors"
                    >
                      {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                    </button>

                    <button
                      type="button"
                      data-compact-control="true"
                      onClick={handleReplay}
                      aria-label="Restart video"
                      className="min-w-[26px] min-h-[26px] inline-flex items-center justify-center rounded-md hover:bg-white/15 text-slate-200 cursor-pointer shrink-0 transition-colors"
                    >
                      <RotateCcw className="w-3 h-3" />
                    </button>

                    <button
                      type="button"
                      data-compact-control="true"
                      onClick={() => onToggleExpand()}
                      aria-label={isExpanded ? 'Shrink iPhone view' : 'Enlarge iPhone view'}
                      title={isExpanded ? 'Standard size' : 'Enlarge'}
                      className="hidden sm:inline-flex min-w-[26px] min-h-[26px] items-center justify-center rounded-md hover:bg-white/15 text-slate-200 cursor-pointer shrink-0 transition-colors"
                    >
                      {isExpanded ? <Minimize2 className="w-3 h-3" /> : <Maximize2 className="w-3 h-3" />}
                    </button>
                  </div>
                </div>
              </div>

              {/* Seamless Bottom iOS Home Indicator Bar */}
              <div className="h-4 bg-[#eef6f4] flex items-center justify-center shrink-0">
                <span aria-hidden="true" className="w-20 h-[3.5px] rounded-full bg-slate-900/75" />
              </div>

              {/* Subtle 3D Glass Diagonal Screen Glare Overlay */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 z-20"
                style={{
                  background:
                    'linear-gradient(125deg, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0.03) 26%, transparent 45%)',
                }}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
