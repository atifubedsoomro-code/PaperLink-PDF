import React from 'react';
import { motion } from 'motion/react';

interface HeroLauncherCardsProps {
  onOpenCoverStudio: () => void;
  onOpenPdfOffice: () => void;
  onOpenImageTools: () => void;
}

export const HeroLauncherCards: React.FC<HeroLauncherCardsProps> = ({
  onOpenCoverStudio,
  onOpenPdfOffice,
  onOpenImageTools,
}) => {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-3.5 max-w-xl">
      {/* 1. COVER STUDIO */}
      <motion.button
        type="button"
        onClick={onOpenCoverStudio}
        whileHover={{ y: -5 }}
        whileTap={{ scale: 0.97 }}
        transition={{ type: 'spring', stiffness: 360, damping: 24 }}
        className="group relative flex flex-col items-center justify-between text-center rounded-2xl border-2 border-zinc-900/85 dark:border-zinc-700 bg-white dark:bg-zinc-900/95 p-3 sm:aspect-square hover:border-[var(--pl-accent)] dark:hover:border-yellow-400 hover:shadow-[0_16px_30px_-10px_rgba(var(--pl-accent-rgb),0.36)] transition-[border-color,box-shadow] duration-200 cursor-pointer overflow-hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pl-accent)]"
      >
        {/* Subtle animated hover gloss */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300 bg-[radial-gradient(circle_at_50%_18%,rgba(var(--pl-accent-rgb),0.14),transparent_68%)]"
        />

        {/* Custom Multi-Layer Cover Studio Infographic */}
        <div className="relative z-10 w-full flex items-center justify-center pt-0.5 pb-1">
          <svg
            viewBox="0 0 112 92"
            fill="none"
            aria-hidden="true"
            className="w-24 h-20 sm:w-[88px] sm:h-[74px] lg:w-24 lg:h-20 overflow-visible drop-shadow-[0_4px_10px_rgba(15,23,42,0.12)]"
          >
            {/* Secondary backing cover sheet fanning on hover */}
            <g className="origin-bottom-left transition-transform duration-300 ease-out group-hover:-rotate-6 group-hover:-translate-x-1">
              <rect
                x="18"
                y="12"
                width="62"
                height="72"
                rx="8"
                fill="#E2E8F0"
                stroke="#64748B"
                strokeWidth="2"
              />
              <rect x="24" y="20" width="14" height="5" rx="2.5" fill="#94A3B8" />
            </g>

            {/* Primary Smart Cover Folio */}
            <g className="transition-transform duration-300 ease-out group-hover:-translate-y-1">
              <rect
                x="28"
                y="8"
                width="62"
                height="74"
                rx="8"
                fill="#FFFFFF"
                stroke="#0F172A"
                strokeWidth="2.2"
              />
              {/* Top designer header block */}
              <path
                d="M29.1 16C29.1 12.1892 32.1892 9.1 36 9.1H82C85.8108 9.1 88.9 12.1892 88.9 16V33H29.1V16Z"
                fill="#2563EB"
              />
              {/* Diagonal marigold / gold accent stripe */}
              <path d="M58 9.1H82C85.8 9.1 88.9 12.2 88.9 16V29L58 9.1Z" fill="#FACC15" />
              {/* Title placeholder bars */}
              <rect x="35" y="16" width="24" height="4.5" rx="2.25" fill="#FFFFFF" />
              <rect x="35" y="23" width="16" height="3" rx="1.5" fill="#BFDBFE" />

              {/* Body clean lines */}
              <rect x="35" y="40" width="38" height="3.5" rx="1.75" fill="#CBD5E1" />
              <rect x="35" y="47" width="31" height="3.5" rx="1.75" fill="#E2E8F0" />
              <rect x="35" y="54" width="24" height="3.5" rx="1.75" fill="#E2E8F0" />

              {/* Wax / Stamp badge left corner */}
              <circle
                cx="42"
                cy="70"
                r="6.5"
                fill="#FEF3C7"
                stroke="#F59E0B"
                strokeWidth="1.8"
                className="origin-[42px_70px] transition-transform duration-300 ease-out group-hover:scale-110 group-hover:rotate-12"
              />
              <path d="M39.5 70L41.3 71.8L44.8 68.3" stroke="#B45309" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />

              {/* Crisp Smart QR Matrix Square bottom-right */}
              <g className="origin-[74px_67px] transition-transform duration-300 ease-out group-hover:scale-110">
                <rect
                  x="64"
                  y="57"
                  width="20"
                  height="20"
                  rx="4"
                  fill="#F8FAFC"
                  stroke="#0F172A"
                  strokeWidth="1.6"
                />
                <rect x="67" y="60" width="5" height="5" rx="1" fill="#0F172A" />
                <rect x="76" y="60" width="5" height="5" rx="1" fill="#2563EB" />
                <rect x="67" y="69" width="5" height="5" rx="1" fill="#0F172A" />
                <rect x="75" y="68" width="2.5" height="2.5" fill="#0F172A" />
                <rect x="78.5" y="71.5" width="2.5" height="2.5" fill="#0F172A" />
              </g>
            </g>
          </svg>
        </div>

        <div className="relative z-10 w-full space-y-0.5 pt-1">
          <h3 className="text-[12.5px] xl:text-[13.5px] font-extrabold tracking-tight text-zinc-950 dark:text-white group-hover:text-[var(--pl-accent-text)] dark:group-hover:text-yellow-400 transition-colors whitespace-nowrap">
            Cover Studio
          </h3>
          <p className="text-[11px] text-zinc-600 dark:text-zinc-400 leading-tight line-clamp-2">
            QR covers, templates &amp; stamps
          </p>
        </div>
      </motion.button>

      {/* 2. PDF & OFFICE */}
      <motion.button
        type="button"
        onClick={onOpenPdfOffice}
        whileHover={{ y: -5 }}
        whileTap={{ scale: 0.97 }}
        transition={{ type: 'spring', stiffness: 360, damping: 24 }}
        className="group relative flex flex-col items-center justify-between text-center rounded-2xl border-2 border-zinc-900/85 dark:border-zinc-700 bg-white dark:bg-zinc-900/95 p-3 sm:aspect-square hover:border-[var(--pl-accent)] dark:hover:border-yellow-400 hover:shadow-[0_16px_30px_-10px_rgba(var(--pl-accent-rgb),0.36)] transition-[border-color,box-shadow] duration-200 cursor-pointer overflow-hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pl-accent)]"
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300 bg-[radial-gradient(circle_at_50%_18%,rgba(var(--pl-accent-rgb),0.14),transparent_68%)]"
        />

        {/* Custom Multi-Layer PDF & Office Infographic */}
        <div className="relative z-10 w-full flex items-center justify-center pt-0.5 pb-1">
          <svg
            viewBox="0 0 112 92"
            fill="none"
            aria-hidden="true"
            className="w-24 h-20 sm:w-[88px] sm:h-[74px] lg:w-24 lg:h-20 overflow-visible drop-shadow-[0_4px_10px_rgba(15,23,42,0.12)]"
          >
            {/* Excel / Sheet Layer peeking right */}
            <g className="origin-bottom-left transition-transform duration-300 ease-out group-hover:rotate-6 group-hover:translate-x-1.5">
              <rect
                x="44"
                y="14"
                width="48"
                height="62"
                rx="7"
                fill="#DCFCE7"
                stroke="#15803D"
                strokeWidth="2"
              />
              <rect x="52" y="22" width="32" height="5" rx="2" fill="#16A34A" />
              <line x1="52" y1="33" x2="84" y2="33" stroke="#86EFAC" strokeWidth="2" />
              <line x1="52" y1="41" x2="84" y2="41" stroke="#86EFAC" strokeWidth="2" />
            </g>

            {/* Primary Document & Letterhead Sheet */}
            <g className="transition-transform duration-300 ease-out group-hover:-translate-y-1">
              <rect
                x="20"
                y="10"
                width="56"
                height="70"
                rx="7"
                fill="#FFFFFF"
                stroke="#0F172A"
                strokeWidth="2.2"
              />
              {/* Coral PDF / Letterhead Bar */}
              <rect x="27" y="17" width="42" height="10" rx="3" fill="#EF4444" />
              <circle cx="33" cy="22" r="2.2" fill="#FFFFFF" />
              <rect x="38" y="20.5" width="24" height="3" rx="1.5" fill="#FEE2E2" />

              {/* Body paragraphs */}
              <rect x="27" y="33" width="38" height="3.5" rx="1.75" fill="#94A3B8" />
              <rect x="27" y="40" width="42" height="3.5" rx="1.75" fill="#CBD5E1" />
              <rect x="27" y="47" width="30" height="3.5" rx="1.75" fill="#CBD5E1" />

              {/* Handwritten Blue Ink Signature */}
              <path
                d="M28 66C32 58 36 59 38 65C40 70 44 61 48 63C51 65 55 62 61 63"
                stroke="#2563EB"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>

            {/* Floating Interactive Stylus / Pen nib */}
            <g className="origin-[86px_42px] transition-transform duration-300 ease-out group-hover:-translate-y-2 group-hover:translate-x-1 group-hover:-rotate-6">
              <path
                d="M89 19L97 27L69 55L58 58L61 47L89 19Z"
                fill="#0EA5E9"
                stroke="#0F172A"
                strokeWidth="2"
                strokeLinejoin="round"
              />
              <path d="M84 24L92 32" stroke="#E0F2FE" strokeWidth="2.2" strokeLinecap="round" />
              <path d="M58 58L63.5 56.5L59.5 52.5L58 58Z" fill="#0F172A" />
            </g>
          </svg>
        </div>

        <div className="relative z-10 w-full space-y-0.5 pt-1">
          <h3 className="text-[12.5px] xl:text-[13.5px] font-extrabold tracking-tight text-zinc-950 dark:text-white group-hover:text-[var(--pl-accent-text)] dark:group-hover:text-yellow-400 transition-colors whitespace-nowrap">
            PDF &amp; Office
          </h3>
          <p className="text-[11px] text-zinc-600 dark:text-zinc-400 leading-tight line-clamp-2">
            Edit, convert, scan &amp; sign files
          </p>
        </div>
      </motion.button>

      {/* 3. IMAGE TOOLS */}
      <motion.button
        type="button"
        onClick={onOpenImageTools}
        whileHover={{ y: -5 }}
        whileTap={{ scale: 0.97 }}
        transition={{ type: 'spring', stiffness: 360, damping: 24 }}
        className="group relative flex flex-col items-center justify-between text-center rounded-2xl border-2 border-zinc-900/85 dark:border-zinc-700 bg-white dark:bg-zinc-900/95 p-3 sm:aspect-square hover:border-[var(--pl-accent)] dark:hover:border-yellow-400 hover:shadow-[0_16px_30px_-10px_rgba(var(--pl-accent-rgb),0.36)] transition-[border-color,box-shadow] duration-200 cursor-pointer overflow-hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pl-accent)]"
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300 bg-[radial-gradient(circle_at_50%_18%,rgba(var(--pl-accent-rgb),0.14),transparent_68%)]"
        />

        {/* Custom Multi-Layer Image Tools Infographic */}
        <div className="relative z-10 w-full flex items-center justify-center pt-0.5 pb-1">
          <svg
            viewBox="0 0 112 92"
            fill="none"
            aria-hidden="true"
            className="w-24 h-20 sm:w-[88px] sm:h-[74px] lg:w-24 lg:h-20 overflow-visible drop-shadow-[0_4px_10px_rgba(15,23,42,0.12)]"
          >
            {/* Background Checkerboard Transparent Cutout Layer */}
            <g className="origin-center transition-transform duration-300 ease-out group-hover:-translate-x-1.5 group-hover:-translate-y-1 group-hover:-rotate-6">
              <rect
                x="14"
                y="12"
                width="52"
                height="48"
                rx="8"
                fill="#F1F5F9"
                stroke="#475569"
                strokeWidth="2"
              />
              {/* Checkerboard squares symbolizing BG Remover */}
              <rect x="20" y="18" width="8" height="8" fill="#CBD5E1" />
              <rect x="36" y="18" width="8" height="8" fill="#CBD5E1" />
              <rect x="28" y="26" width="8" height="8" fill="#CBD5E1" />
              <rect x="20" y="34" width="8" height="8" fill="#CBD5E1" />
            </g>

            {/* Primary Studio Frame & Optical Enhancer Lens */}
            <g className="transition-transform duration-300 ease-out group-hover:translate-y-0.5">
              <rect
                x="28"
                y="24"
                width="68"
                height="54"
                rx="11"
                fill="#1E3A8A"
                stroke="#0F172A"
                strokeWidth="2.2"
              />
              {/* Top viewfinder cap */}
              <rect x="44" y="17" width="22" height="8" rx="3.5" fill="#2563EB" stroke="#0F172A" strokeWidth="2" />
              {/* Shutter accent dot */}
              <circle cx="84" cy="34" r="3.5" fill="#FACC15" />
              <rect x="35" y="33" width="12" height="3.5" rx="1.75" fill="#93C5FD" />

              {/* Center Studio Lens Ring rotating gently on hover */}
              <g className="origin-[62px_52px] transition-transform duration-500 ease-out group-hover:rotate-45 group-hover:scale-105">
                <circle cx="62" cy="52" r="16" fill="#0F172A" stroke="#60A5FA" strokeWidth="2.5" />
                <circle cx="62" cy="52" r="10.5" fill="#1D4ED8" stroke="#93C5FD" strokeWidth="1.5" strokeDasharray="4 3" />
                <circle cx="62" cy="52" r="5" fill="#020617" />
                <circle cx="66" cy="48" r="2.3" fill="#FFFFFF" fillOpacity="0.9" />
              </g>
            </g>

            {/* Floating Magic Upscale / AI Sparkle Star */}
            <g className="origin-[90px_19px] transition-transform duration-300 ease-out group-hover:scale-125 group-hover:rotate-12 group-hover:-translate-y-1">
              <path
                d="M90 9L92.5 16.5L100 19L92.5 21.5L90 29L87.5 21.5L80 19L87.5 16.5L90 9Z"
                fill="#FACC15"
                stroke="#0F172A"
                strokeWidth="1.4"
                strokeLinejoin="round"
              />
            </g>
          </svg>
        </div>

        <div className="relative z-10 w-full space-y-0.5 pt-1">
          <h3 className="text-[12px] sm:text-[12px] xl:text-[13px] font-extrabold tracking-tight text-zinc-950 dark:text-white group-hover:text-[var(--pl-accent-text)] dark:group-hover:text-yellow-400 transition-colors whitespace-nowrap">
            Image &amp; Video Tools
          </h3>
          <p className="text-[11px] text-zinc-600 dark:text-zinc-400 leading-tight line-clamp-2">
            Video watermark, HD enhance &amp; BG
          </p>
        </div>
      </motion.button>
    </div>
  );
};
