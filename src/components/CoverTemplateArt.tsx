import React, { useId } from 'react';
import { CoverLayoutStyle } from '../types';
import { normalizeLayoutStyle } from '../utils/coverFormatting';

interface CoverTemplateChromeProps {
  layoutStyle: CoverLayoutStyle;
  paperH: number;
  primaryColor: string;
  accentColor: string;
  backgroundColor: string;
  isDark?: boolean;
  bannerHeightPx?: number;
  markForExport?: boolean;
}

/**
 * Pure declarative SVG architectural chrome for all 22 distinct Cover Studio templates.
 * Shared identically by CoverPreview, MiniPreview, ThemeSelector cards, and PDF export
 * (via XMLSerializer -> high-DPI canvas rasterization) so PDF output never drifts.
 */
export const CoverTemplateChrome: React.FC<CoverTemplateChromeProps> = ({
  layoutStyle,
  paperH,
  primaryColor,
  accentColor,
  isDark = false,
  bannerHeightPx,
  markForExport = false,
}) => {
  const uid = useId().replace(/:/g, '');
  const norm = normalizeLayoutStyle(layoutStyle);
  const gridPatternId = `cadgrid_${uid}`;
  const dotPatternId = `cyberdots_${uid}`;
  const haloGradId = `saashalo_${uid}`;

  return (
    <svg
      data-cover-chrome={markForExport ? 'true' : undefined}
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`0 0 500 ${paperH}`}
      width="500"
      height={paperH}
      className="absolute inset-0 w-full h-full pointer-events-none z-0"
      aria-hidden="true"
    >
      <defs>
        <pattern id={gridPatternId} width="20" height="20" patternUnits="userSpaceOnUse">
          <path
            d="M 20 0 L 0 0 0 20"
            fill="none"
            stroke={accentColor}
            strokeWidth="0.6"
            strokeOpacity="0.16"
          />
          <path
            d="M 100 0 L 0 0 0 100"
            fill="none"
            stroke={primaryColor}
            strokeWidth="0.9"
            strokeOpacity="0.14"
          />
        </pattern>

        <pattern id={dotPatternId} width="16" height="16" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1" fill={accentColor} fillOpacity="0.18" />
        </pattern>

        <radialGradient id={haloGradId} cx="88%" cy="10%" r="55%">
          <stop offset="0%" stopColor={accentColor} stopOpacity="0.22" />
          <stop offset="55%" stopColor={primaryColor} stopOpacity="0.06" />
          <stop offset="100%" stopColor={primaryColor} stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* 1. MONOLITH SPLIT — Bold 30% vertical dark architectural left tower + gold bar */}
      {norm === 'monolith-split' && (
        <g>
          <rect x="0" y="0" width="144" height={paperH} fill={primaryColor} />
          <rect x="144" y="0" width="6" height={paperH} fill={accentColor} />
          <line x1="28" y1="48" x2="116" y2="48" stroke="#ffffff" strokeOpacity="0.28" strokeWidth="1.5" />
          <circle cx="44" cy={paperH - 54} r="14" fill={accentColor} fillOpacity="0.92" />
          <rect x="70" y={paperH - 59} width="46" height="3" fill="#ffffff" fillOpacity="0.45" />
          <rect x="70" y={paperH - 51} width="28" height="2.5" fill="#ffffff" fillOpacity="0.25" />
        </g>
      )}

      {/* 2. MAGAZINE MASTHEAD — Broadsheet top nameplate & crisp dateline divider rules */}
      {norm === 'magazine-masthead' && (
        <g>
          <rect x="44" y="28" width="412" height="4" fill={primaryColor} />
          <rect x="44" y="35" width="412" height="1.2" fill={primaryColor} fillOpacity="0.45" />
          <rect x="206" y="44" width="88" height="16" rx="2" fill={accentColor} />
          <line x1="44" y1="70" x2="456" y2="70" stroke={primaryColor} strokeWidth="1.5" strokeOpacity="0.85" />
          <line x1="44" y1={paperH - 26} x2="456" y2={paperH - 26} stroke={primaryColor} strokeWidth="2" />
        </g>
      )}

      {/* 3. BAUHAUS BLOCKS — Modernist sculptural blocks, circle arc & structural hairline */}
      {norm === 'bauhaus-blocks' && (
        <g>
          <rect x="0" y="0" width="210" height="86" fill={primaryColor} />
          <circle cx="420" cy="48" r="68" fill={accentColor} fillOpacity="0.92" />
          <rect x="24" y="86" width="2" height={paperH - 120} fill={primaryColor} fillOpacity="0.22" />
          <rect x="16" y="138" width="18" height="58" fill={accentColor} />
          <rect x="0" y={paperH - 18} width="500" height="18" fill={primaryColor} />
          <rect x="340" y={paperH - 18} width="160" height="18" fill={accentColor} />
        </g>
      )}

      {/* 4. EXECUTIVE DOSSIER — Crisp dark upper header band + vertical hairline gutter */}
      {norm === 'executive-dossier' && (
        <g>
          <rect x="0" y="0" width="500" height={bannerHeightPx ?? 168} fill={primaryColor} />
          <rect x="0" y={bannerHeightPx ?? 168} width="500" height="5" fill={accentColor} />
          <line x1="42" y1={paperH - 24} x2="458" y2={paperH - 24} stroke={accentColor} strokeWidth="2" />
        </g>
      )}

      {/* 5. NORDIC GALLERY — Warm Cotton + Typographic Crosshair Registration Marks */}
      {norm === 'nordic-gallery' && (
        <g>
          <rect
            x="24"
            y="24"
            width="452"
            height={paperH - 48}
            fill="none"
            stroke={primaryColor}
            strokeOpacity="0.14"
            strokeWidth="1"
          />
          {/* Corner registration crosshairs */}
          {[
            [24, 24],
            [476, 24],
            [24, paperH - 24],
            [476, paperH - 24],
          ].map(([cx, cy], idx) => (
            <g key={idx}>
              <line x1={cx - 8} y1={cy} x2={cx + 8} y2={cy} stroke={accentColor} strokeWidth="1.5" />
              <line x1={cx} y1={cy - 8} x2={cx} y2={cy + 8} stroke={accentColor} strokeWidth="1.5" />
            </g>
          ))}
          <rect x="24" y="110" width="6" height="44" fill={accentColor} />
        </g>
      )}

      {/* 6. OBSIDIAN NOCTURNE — Pitch matte dark with dual hairline gold frame + corner brackets */}
      {norm === 'obsidian-nocturne' && (
        <g>
          <rect
            x="18"
            y="18"
            width="464"
            height={paperH - 36}
            fill="none"
            stroke={accentColor}
            strokeOpacity="0.32"
            strokeWidth="1"
          />
          <rect
            x="26"
            y="26"
            width="448"
            height={paperH - 52}
            fill="none"
            stroke={accentColor}
            strokeOpacity="0.14"
            strokeWidth="0.8"
          />
          {/* Bold gold corner brackets */}
          <path d="M 18 46 L 18 18 L 46 18" fill="none" stroke={accentColor} strokeWidth="2.8" />
          <path d="M 454 18 L 482 18 L 482 46" fill="none" stroke={accentColor} strokeWidth="2.8" />
          <path
            d={`M 18 ${paperH - 46} L 18 ${paperH - 18} L 46 ${paperH - 18}`}
            fill="none"
            stroke={accentColor}
            strokeWidth="2.8"
          />
          <path
            d={`M 454 ${paperH - 18} L 482 ${paperH - 18} L 482 ${paperH - 46}`}
            fill="none"
            stroke={accentColor}
            strokeWidth="2.8"
          />
        </g>
      )}

      {/* 7. DIAGONAL WEDGE — Exact polygon top-right architectural sweep + clean parallel stripe */}
      {norm === 'diagonal-wedge' && (
        <g>
          <polygon points="270,0 500,0 500,230" fill={primaryColor} />
          <polygon points="242,0 264,0 500,236 500,258" fill={accentColor} />
          <polygon points="0,0 76,0 0,76" fill={accentColor} fillOpacity="0.22" />
          <rect x="0" y={paperH - 10} width="500" height="10" fill={primaryColor} />
          <rect x="0" y={paperH - 14} width="160" height="4" fill={accentColor} />
        </g>
      )}

      {/* 8. ACADEMIC MONOGRAPH — Double scholarly crest frame + top emblem diamond */}
      {norm === 'academic-monograph' && (
        <g>
          <rect x="16" y="16" width="468" height={paperH - 32} fill="none" stroke={primaryColor} strokeWidth="2.2" />
          <rect x="24" y="24" width="452" height={paperH - 48} fill="none" stroke={accentColor} strokeWidth="1" />
          {/* Top scholar emblem ornament */}
          <line x1="120" y1="52" x2="226" y2="52" stroke={accentColor} strokeWidth="1" />
          <line x1="274" y1="52" x2="380" y2="52" stroke={accentColor} strokeWidth="1" />
          <polygon points="250,38 264,52 250,66 236,52" fill={primaryColor} />
          <polygon points="250,43 259,52 250,61 241,52" fill={accentColor} />
        </g>
      )}

      {/* 9. CRIMSON RIBBON — Hung V-cut vertical bookmark ribbon top-left + subtle gold trim */}
      {norm === 'crimson-ribbon' && (
        <g>
          <polygon points="32,0 78,0 78,248 55,224 32,248" fill={primaryColor} />
          <polygon points="38,0 41,0 41,232 38,235" fill={accentColor} fillOpacity="0.85" />
          <polygon points="69,0 72,0 72,235 69,232" fill={accentColor} fillOpacity="0.85" />
          <circle cx="55" cy="186" r="10" fill="none" stroke={accentColor} strokeWidth="1.5" />
          <line x1="102" y1={paperH - 24} x2="458" y2={paperH - 24} stroke={primaryColor} strokeWidth="1.5" strokeOpacity="0.4" />
        </g>
      )}

      {/* 10. ENGINEERING CAD SPEC — Technical blueprint grid + boxed engineering title-block header */}
      {norm === 'cad-blueprint' && (
        <g>
          <rect x="0" y="0" width="500" height={paperH} fill={`url(#${gridPatternId})`} />
          <rect x="20" y="20" width="460" height={paperH - 40} fill="none" stroke={primaryColor} strokeWidth="1.6" />
          {/* Top Engineering Title-Block Grid Box */}
          <rect x="20" y="20" width="460" height="54" fill={primaryColor} fillOpacity="0.06" stroke={primaryColor} strokeWidth="1.2" />
          <line x1="220" y1="20" x2="220" y2="74" stroke={primaryColor} strokeWidth="1" />
          <line x1="360" y1="20" x2="360" y2="74" stroke={primaryColor} strokeWidth="1" />
          <rect x="20" y="74" width="460" height="3" fill={accentColor} />
          {/* Bottom technical tick ruler */}
          <rect x="20" y={paperH - 30} width="460" height="10" fill={primaryColor} fillOpacity="0.08" />
        </g>
      )}

      {/* 11. SPINE ARCHIVE — Crisp bookbinding vertical spine with index notches */}
      {norm === 'spine-archive' && (
        <g>
          <rect x="0" y="0" width="44" height={paperH} fill={primaryColor} />
          <rect x="44" y="0" width="5" height={paperH} fill={accentColor} />
          {[120, 240, 360, 480, 600].map((y) => (
            <line
              key={y}
              x1="10"
              y1={y}
              x2="34"
              y2={y}
              stroke="#ffffff"
              strokeOpacity="0.28"
              strokeWidth="1.5"
            />
          ))}
        </g>
      )}

      {/* 12. FRAMED HERO CARD — Clean outer border & elevated hero photo frame trim */}
      {norm === 'framed-hero-card' && (
        <g>
          <rect
            x="18"
            y="18"
            width="464"
            height={paperH - 36}
            rx="10"
            fill="none"
            stroke={primaryColor}
            strokeOpacity="0.14"
            strokeWidth="1"
          />
          <rect
            x="42"
            y="38"
            width="416"
            height={bannerHeightPx ?? 176}
            rx="12"
            fill={primaryColor}
          />
          <rect
            x="42"
            y={38 + (bannerHeightPx ?? 176) + 8}
            width="92"
            height="4"
            rx="2"
            fill={accentColor}
          />
        </g>
      )}

      {/* 13. NEO-BRUTALIST — Thick solid ink border with hard 7px offset block shadow */}
      {norm === 'neo-brutalist' && (
        <g>
          <rect x="29" y="29" width="450" height={paperH - 54} fill={primaryColor} />
          <rect x="22" y="22" width="450" height={paperH - 54} fill="#fefce8" stroke={primaryColor} strokeWidth="3.2" />
          <rect x="22" y="22" width="450" height="18" fill={accentColor} stroke={primaryColor} strokeWidth="2.5" />
        </g>
      )}

      {/* 14. DUPLEX HORIZON — Bold 42% rich colored top half cleanly divided from crisp white lower page */}
      {norm === 'duplex-horizon' && (
        <g>
          <rect
            x="0"
            y="0"
            width="500"
            height={bannerHeightPx ?? Math.round(paperH * 0.42)}
            fill={primaryColor}
          />
          <rect
            x="0"
            y={bannerHeightPx ?? Math.round(paperH * 0.42)}
            width="500"
            height="6"
            fill={accentColor}
          />
        </g>
      )}

      {/* 15. SAAS PILL MODERN — Ambient soft radial corner halo + pill accents */}
      {norm === 'saas-pill-modern' && (
        <g>
          <rect x="0" y="0" width="500" height={paperH} fill={`url(#${haloGradId})`} />
          <rect x="44" y="28" width="44" height="6" rx="3" fill={accentColor} />
          <rect x="94" y="28" width="14" height="6" rx="3" fill={primaryColor} fillOpacity="0.25" />
          <rect x="44" y={paperH - 18} width="412" height="3" rx="1.5" fill={accentColor} fillOpacity="0.35" />
        </g>
      )}

      {/* 16. ROYAL CHARTER — Triple archival parchment frame + crown/shield crest seal */}
      {norm === 'royal-charter' && (
        <g>
          <rect x="16" y="16" width="468" height={paperH - 32} fill="none" stroke={primaryColor} strokeWidth="3" />
          <rect x="23" y="23" width="454" height={paperH - 46} fill="none" stroke={accentColor} strokeWidth="1.2" />
          <rect x="29" y="29" width="442" height={paperH - 58} fill="none" stroke={primaryColor} strokeOpacity="0.4" strokeWidth="0.7" />
          {/* Ceremonial shield crest */}
          <path
            d="M 234 40 L 266 40 L 266 56 C 266 66 250 74 250 74 C 250 74 234 66 234 56 Z"
            fill={accentColor}
          />
          <path
            d="M 240 46 L 260 46 L 260 56 C 260 62 250 67 250 67 C 250 67 240 62 240 56 Z"
            fill="none"
            stroke="#ffffff"
            strokeWidth="1.2"
          />
          {/* Corner brackets */}
          <path d="M 29 52 L 52 52 L 52 29" fill="none" stroke={accentColor} strokeWidth="1.8" />
          <path d="M 471 52 L 448 52 L 448 29" fill="none" stroke={accentColor} strokeWidth="1.8" />
          <path d={`M 29 ${paperH - 52} L 52 ${paperH - 52} L 52 ${paperH - 29}`} fill="none" stroke={accentColor} strokeWidth="1.8" />
          <path d={`M 471 ${paperH - 52} L 448 ${paperH - 52} L 448 ${paperH - 29}`} fill="none" stroke={accentColor} strokeWidth="1.8" />
        </g>
      )}

      {/* 17. COLUMN LEDGER — Heavy top ink header slab & left-gutter audit ledger rule */}
      {norm === 'column-ledger' && (
        <g>
          <rect x="0" y="0" width="500" height="36" fill={primaryColor} />
          <rect x="0" y="36" width="500" height="4" fill={accentColor} />
          <line x1="28" y1="74" x2="28" y2={paperH - 36} stroke={primaryColor} strokeWidth="2.5" />
          <line x1="33" y1="74" x2="33" y2={paperH - 36} stroke={accentColor} strokeWidth="1" />
        </g>
      )}

      {/* 18. BOTANICAL CURVES — Organic sweeping quarter-ellipse silhouettes */}
      {norm === 'botanical-curves' && (
        <g>
          <path
            d="M 310 0 C 310 105 395 190 500 190 L 500 0 Z"
            fill={primaryColor}
            fillOpacity="0.92"
          />
          <path
            d="M 375 0 C 375 68 430 124 500 124 L 500 0 Z"
            fill={accentColor}
            fillOpacity="0.45"
          />
          <path
            d={`M 0 ${paperH - 165} C 95 ${paperH - 165} 168 ${paperH - 92} 168 ${paperH} L 0 ${paperH} Z`}
            fill={primaryColor}
            fillOpacity="0.14"
          />
          <rect x="28" y="28" width="444" height={paperH - 56} fill="none" stroke={primaryColor} strokeOpacity="0.18" strokeWidth="1" />
        </g>
      )}

      {/* 19. CYBER TERMINAL — Dot-matrix field, glowing neon top bar & reticle brackets */}
      {norm === 'cyber-terminal' && (
        <g>
          <rect x="0" y="0" width="500" height="220" fill={`url(#${dotPatternId})`} />
          <rect x="0" y="0" width="500" height="5" fill={accentColor} />
          <path d="M 22 48 L 22 24 L 52 24" fill="none" stroke={accentColor} strokeWidth="2.5" />
          <path d="M 448 24 L 478 24 L 478 48" fill="none" stroke={accentColor} strokeWidth="2.5" />
          <path d={`M 22 ${paperH - 48} L 22 ${paperH - 24} L 52 ${paperH - 24}`} fill="none" stroke={accentColor} strokeWidth="2.5" />
          <path d={`M 448 ${paperH - 24} L 478 ${paperH - 24} L 478 ${paperH - 48}`} fill="none" stroke={accentColor} strokeWidth="2.5" />
          <line x1="22" y1={paperH - 24} x2="478" y2={paperH - 24} stroke={accentColor} strokeOpacity="0.3" strokeWidth="1" />
        </g>
      )}

      {/* 20. TERRACOTTA ARCH — Warm Mediterranean arch framing top silhouette */}
      {norm === 'terracotta-arch' && (
        <g>
          <path
            d="M 135 200 L 135 128 C 135 64 186 24 250 24 C 314 24 365 64 365 128 L 365 200 Z"
            fill={primaryColor}
            fillOpacity="0.1"
            stroke={accentColor}
            strokeOpacity="0.35"
            strokeWidth="1.5"
          />
          <rect x="44" y={paperH - 26} width="412" height="3" fill={primaryColor} fillOpacity="0.65" />
        </g>
      )}

      {/* 21. CENTERED CLASSIC — Refined ink-saving hairline folio with centered diamond */}
      {norm === 'centered-classic' && (
        <g>
          <line x1="52" y1="34" x2="448" y2="34" stroke={primaryColor} strokeWidth="2" />
          <line x1="52" y1="39" x2="448" y2="39" stroke={accentColor} strokeOpacity="0.7" strokeWidth="0.8" />
          <polygon points="250,30 257,36.5 250,43 243,36.5" fill={accentColor} />
          <line x1="52" y1={paperH - 28} x2="448" y2={paperH - 28} stroke={primaryColor} strokeOpacity="0.65" strokeWidth="1" />
        </g>
      )}

      {/* 22. INK MINIMAL NOIR — Bold horizon accent slash across matte carbon sheet */}
      {norm === 'ink-minimal-noir' && (
        <g>
          <rect x="46" y="34" width="68" height="6" fill={accentColor} />
          <line x1="46" y1={paperH - 28} x2="454" y2={paperH - 28} stroke={isDark ? '#ffffff' : primaryColor} strokeOpacity="0.2" strokeWidth="1" />
        </g>
      )}
    </svg>
  );
};
