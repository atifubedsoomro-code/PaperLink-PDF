import React, { useEffect, useState } from 'react';
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from 'motion/react';

interface LinkPaperRobotCursorProps {
  enabled?: boolean;
  onActiveChange?: (active: boolean) => void;
}

export const LinkPaperRobotCursor: React.FC<LinkPaperRobotCursorProps> = ({
  enabled = true,
  onActiveChange,
}) => {
  const prefersReduced = useReducedMotion();
  const [canShow, setCanShow] = useState(false);
  const [visible, setVisible] = useState(false);
  const [cursorMode, setCursorMode] = useState<'paper-link' | 'robot' | 'native'>('paper-link');
  const [hoverLabel, setHoverLabel] = useState<string>('');
  const [isPressed, setIsPressed] = useState(false);

  // Instant pinpoint cursor coordinates + softer trailing companion springs
  const rawX = useMotionValue(-100);
  const rawY = useMotionValue(-100);

  const dotX = useSpring(rawX, { stiffness: 980, damping: 46, mass: 0.2 });
  const dotY = useSpring(rawY, { stiffness: 980, damping: 46, mass: 0.2 });

  const companionX = useSpring(rawX, { stiffness: 270, damping: 24, mass: 0.45 });
  const companionY = useSpring(rawY, { stiffness: 270, damping: 24, mass: 0.45 });

  useEffect(() => {
    if (typeof window === 'undefined' || !enabled || prefersReduced) {
      setCanShow(false);
      onActiveChange?.(false);
      return;
    }

    const mql = window.matchMedia('(hover: hover) and (pointer: fine)');
    const syncPointerCap = () => {
      const ok = mql.matches && !prefersReduced && enabled;
      setCanShow(ok);
      onActiveChange?.(ok);
    };
    syncPointerCap();
    mql.addEventListener('change', syncPointerCap);
    return () => {
      mql.removeEventListener('change', syncPointerCap);
      onActiveChange?.(false);
    };
  }, [enabled, prefersReduced, onActiveChange]);

  useEffect(() => {
    if (!canShow) return;

    const handleMove = (e: PointerEvent) => {
      rawX.set(e.clientX);
      rawY.set(e.clientY);
      setVisible(true);

      const target = e.target as HTMLElement | null;
      if (!target) {
        setCursorMode('paper-link');
        setHoverLabel('');
        return;
      }

      if (target.closest('input, textarea, select, [contenteditable="true"]')) {
        setCursorMode('native');
        setHoverLabel('');
        return;
      }

      const customLabelEl = target.closest('[data-cursor-label]') as HTMLElement | null;
      const interactiveEl = target.closest(
        'a, button, summary, [role="button"], [role="tab"], [data-cursor="robot"]'
      ) as HTMLElement | null;

      if (interactiveEl || customLabelEl) {
        setCursorMode('robot');
        setHoverLabel(customLabelEl?.getAttribute('data-cursor-label') || '');
      } else {
        setCursorMode('paper-link');
        setHoverLabel('');
      }
    };

    const handleDown = () => setIsPressed(true);
    const handleUp = () => setIsPressed(false);
    const handleLeave = () => setVisible(false);

    window.addEventListener('pointermove', handleMove, { passive: true });
    window.addEventListener('pointerdown', handleDown, { passive: true });
    window.addEventListener('pointerup', handleUp, { passive: true });
    document.addEventListener('mouseleave', handleLeave);

    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerdown', handleDown);
      window.removeEventListener('pointerup', handleUp);
      document.removeEventListener('mouseleave', handleLeave);
    };
  }, [canShow, rawX, rawY]);

  if (!canShow || !visible || cursorMode === 'native') {
    return null;
  }

  const isRobot = cursorMode === 'robot';

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[95] overflow-hidden"
    >
      {/* Pinpoint Optical Cobalt Dot */}
      <motion.div
        style={{ x: dotX, y: dotY }}
        animate={{
          scale: isPressed ? 0.72 : isRobot ? 1.35 : 1,
        }}
        transition={{ type: 'spring', stiffness: 520, damping: 28 }}
        className="fixed left-0 top-0 -translate-x-1/2 -translate-y-1/2"
      >
        <div
          className={`rounded-full transition-colors duration-150 ${
            isRobot
              ? 'h-4 w-4 bg-sky-400/35 ring-2 ring-blue-500 shadow-[0_0_18px_rgba(56,189,248,0.88)]'
              : 'h-2.5 w-2.5 bg-blue-600 dark:bg-sky-400 ring-2 ring-white dark:ring-zinc-950 shadow-[0_0_12px_rgba(37,99,235,0.75)]'
          }`}
        />
      </motion.div>

      {/* Spring-Trailing "Link on the Paper / Robot" Companion */}
      <motion.div
        style={{ x: companionX, y: companionY }}
        animate={{
          scale: isPressed ? 0.9 : isRobot ? 1.08 : 1,
          rotate: isPressed ? -6 : isRobot ? 4 : 0,
        }}
        transition={{ type: 'spring', stiffness: 360, damping: 24 }}
        className="fixed left-0 top-0 translate-x-3.5 translate-y-4 flex items-center gap-2"
      >
        <div
          className={`relative flex items-center justify-center rounded-xl border backdrop-blur-md transition-all duration-200 ${
            isRobot
              ? 'h-9 w-9 border-sky-400/80 bg-[#0b101d]/95 shadow-[0_10px_28px_-6px_rgba(37,99,235,0.68),0_0_18px_rgba(56,189,248,0.5)]'
              : 'h-8 w-8 border-blue-500/45 dark:border-sky-400/50 bg-white/95 dark:bg-[#0d1424]/95 shadow-[0_8px_22px_-6px_rgba(15,23,42,0.3)]'
          }`}
        >
          {isRobot ? (
            /* Mini Robot Head Companion on Action Hover */
            <svg width="24" height="24" viewBox="0 0 28 28" fill="none">
              <line x1="14" y1="2.5" x2="14" y2="6.2" stroke="#38BDF8" strokeWidth="2" strokeLinecap="round" />
              <circle cx="14" cy="2.3" r="1.8" fill="#60A5FA" />
              <rect x="4.5" y="6.5" width="19" height="15" rx="4.5" fill="#1E3A8A" stroke="#60A5FA" strokeWidth="1.4" />
              <rect x="7" y="9.5" width="14" height="7" rx="2.4" fill="#090D16" />
              <circle cx="11" cy="13" r="1.5" fill="#38BDF8" />
              <circle cx="17" cy="13" r="1.5" fill="#38BDF8" />
              <path d="M11.2 18.8H16.8" stroke="#93C5FD" strokeWidth="1.5" strokeLinecap="round" />
              <rect x="2.2" y="11" width="2" height="6" rx="1" fill="#3B82F6" />
              <rect x="23.8" y="11" width="2" height="6" rx="1" fill="#38BDF8" />
            </svg>
          ) : (
            /* Default: Signature "Link on the Paper" Geometric Sheet + Cobalt Clasp */
            <svg width="22" height="22" viewBox="0 0 32 32" fill="none">
              <path
                d="M7.5 4.5H19L25.2 10.7V25.5C25.2 26.8 24.1 27.8 22.8 27.8H7.5C6.2 27.8 5.2 26.8 5.2 25.5V6.8C5.2 5.5 6.2 4.5 7.5 4.5Z"
                className="fill-slate-50 dark:fill-slate-900 stroke-slate-300 dark:stroke-slate-700"
                strokeWidth="1.3"
              />
              <path d="M19 4.5V9.5C19 10.16 19.54 10.7 20.2 10.7H25.2L19 4.5Z" fill="#93C5FD" />
              <path
                d="M10.2 12.6H14.8C16 12.6 17 13.6 17 14.8C17 16 16 17 14.8 17H11.8"
                stroke="#2563EB"
                className="dark:stroke-sky-400"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
              <line
                x1="10"
                y1="20.6"
                x2="14"
                y2="20.6"
                stroke="#0F172A"
                className="dark:stroke-slate-300"
                strokeWidth="2"
                strokeLinecap="round"
              />
              <rect x="16.4" y="18.6" width="5.6" height="5.6" rx="1.2" fill="#2563EB" />
              <rect x="18" y="20.2" width="2.4" height="2.4" rx="0.5" fill="#38BDF8" />
            </svg>
          )}
        </div>

        {/* Dynamic Context Label when hovering featured sections / CTAs */}
        <AnimatePresence>
          {isRobot && hoverLabel && (
            <motion.span
              initial={{ opacity: 0, x: -6, scale: 0.94 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: -4, scale: 0.94 }}
              transition={{ duration: 0.14 }}
              className="rounded-lg border border-blue-400/60 bg-[#0b101d]/95 px-2.5 py-1 text-[11px] font-semibold tracking-tight text-sky-200 shadow-lg whitespace-nowrap"
            >
              {hoverLabel}
            </motion.span>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
};
