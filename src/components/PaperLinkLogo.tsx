import React, { useId } from 'react';
import { motion, useReducedMotion } from 'motion/react';

interface PaperLinkLogoProps {
  size?: 'xs' | 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  animated?: boolean;
  className?: string;
}

const DIMENSIONS = {
  xs: { badge: 'w-6 h-6 rounded-lg', svg: 22, text: 'text-sm' },
  sm: { badge: 'w-8 h-8 rounded-xl', svg: 28, text: 'text-base sm:text-lg' },
  md: { badge: 'w-10 h-10 rounded-xl', svg: 34, text: 'text-xl' },
  lg: { badge: 'w-12 h-12 rounded-2xl', svg: 42, text: 'text-2xl' },
};

/**
 * PaperLink Iconic Interlock Sign:
 * True mask-woven dual link ribbons (White + Electric Sky)
 * locked around a centered Gold Prism Keystone inside a Cobalt squircle.
 */
export const PaperLinkLogo: React.FC<PaperLinkLogoProps> = ({
  size = 'sm',
  showWordmark = false,
  animated = true,
  className = '',
}) => {
  const prefersReduced = useReducedMotion();
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const cfg = DIMENSIONS[size];
  const skyGradId = `plSky_${uid}`;
  const goldGradId = `plGold_${uid}`;
  const maskWhiteId = `plMaskW_${uid}`;
  const maskSkyId = `plMaskS_${uid}`;

  const mark = (
    <span
      className={`relative inline-flex items-center justify-center shrink-0 overflow-hidden ${cfg.badge} bg-[linear-gradient(145deg,#091124_0%,#17327F_52%,#2563EB_100%)] dark:bg-[linear-gradient(145deg,#0f1f4d_0%,#1d4ed8_54%,#3b82f6_100%)] border border-blue-400/55 dark:border-sky-400/65 shadow-[0_6px_18px_-4px_rgba(37,99,235,0.48),inset_0_1px_0_rgba(255,255,255,0.4)]`}
      aria-hidden="true"
    >
      {/* Subtle optical sheen */}
      {animated && !prefersReduced && (
        <motion.span
          animate={{ x: ['-130%', '220%'], opacity: [0, 0.52, 0] }}
          transition={{ duration: 2.8, repeat: Infinity, repeatDelay: 4.5, ease: [0.22, 1, 0.36, 1] }}
          className="pointer-events-none absolute inset-y-0 left-0 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/55 to-transparent"
        />
      )}

      <svg
        width={cfg.svg}
        height={cfg.svg}
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="relative z-10"
      >
        <defs>
          <linearGradient id={skyGradId} x1="8.9" y1="11.4" x2="25.9" y2="25.4" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#7DD3FC" />
            <stop offset="55%" stopColor="#38BDF8" />
            <stop offset="100%" stopColor="#0EA5E9" />
          </linearGradient>
          <linearGradient id={goldGradId} x1="12.75" y1="12.75" x2="19.25" y2="19.25" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FEF08A" />
            <stop offset="55%" stopColor="#FACC15" />
            <stop offset="100%" stopColor="#F59E0B" />
          </linearGradient>
          <mask id={maskWhiteId}>
            <rect x="0" y="0" width="32" height="32" fill="#FFFFFF" />
            <path
              d="M18.2 11.4 H21.4 C23.95 11.4 25.9 13.35 25.9 15.9"
              stroke="#000000"
              strokeWidth="5.1"
              strokeLinecap="round"
            />
          </mask>
          <mask id={maskSkyId}>
            <rect x="0" y="0" width="32" height="32" fill="#FFFFFF" />
            <path
              d="M13.8 20.6 H10.6 C8.05 20.6 6.1 18.65 6.1 16.1"
              stroke="#000000"
              strokeWidth="5.1"
              strokeLinecap="round"
            />
          </mask>
        </defs>

        {/* Layer 1: Primary Upper-Left White Link Ribbon */}
        <path
          mask={`url(#${maskWhiteId})`}
          d="M13.8 20.6 H10.6 C8.05 20.6 6.1 18.65 6.1 16.1 V11.1 C6.1 8.55 8.05 6.6 10.6 6.6 H18.6 C21.15 6.6 23.1 8.55 23.1 11.1 V11.6"
          stroke="#FFFFFF"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Layer 2: Symmetric Interlocking Electric-Sky Link Ribbon */}
        <path
          mask={`url(#${maskSkyId})`}
          d="M18.2 11.4 H21.4 C23.95 11.4 25.9 13.35 25.9 15.9 V20.9 C25.9 23.45 23.95 25.4 21.4 25.4 H13.4 C10.85 25.4 8.9 23.45 8.9 20.9 V20.4"
          stroke={`url(#${skyGradId})`}
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Centered Gold Prism Keystone Sign */}
        <path
          d="M16 12.75 L19.25 16 L16 19.25 L12.75 16 Z"
          fill={`url(#${goldGradId})`}
        />
      </svg>
    </span>
  );

  if (!showWordmark) return <span className={`inline-flex items-center ${className}`}>{mark}</span>;

  return (
    <span className={`inline-flex items-center gap-2 font-extrabold tracking-tight ${cfg.text} ${className}`}>
      {mark}
      <span className="text-slate-900 dark:text-white leading-none">
        Paper<span className="text-blue-600 dark:text-blue-400">Link</span>
      </span>
    </span>
  );
};
