import React from 'react';
import { CvTemplateSpec } from '../services/cvService';

interface CvTemplateThumbnailProps {
  template: CvTemplateSpec;
  selected?: boolean;
}

/**
 * Crisp miniature SVG schematic representing each CV template's true
 * structural layout, color palette, sidebar/banner placement, and skill style.
 */
export const CvTemplateThumbnail: React.FC<CvTemplateThumbnailProps> = ({ template }) => {
  const p = template.primaryColor;
  const a = template.accentColor;
  const bg = template.id === 'paper-editorial' ? '#FCFBF8' : '#FFFFFF';
  const tint = template.surfaceTint;
  const isLeft = template.layout === 'left-sidebar';
  const isRight = template.layout === 'right-sidebar';
  const isBanner = template.layout === 'top-banner' || template.layout === 'dark-header';
  const isBordered = template.layout === 'bordered-classic';
  const isSplit = template.layout === 'two-column-split';
  const isEditorial = template.layout === 'minimal-editorial';
  const isTimeline = template.layout === 'timeline';
  const isGrid = template.layout === 'grid-header';
  const sbDark = Boolean(template.sidebarDark);

  const lineInk = '#CBD5E1';
  const lineHead = '#334155';
  const lineOnDark = 'rgba(255,255,255,0.45)';
  const lineOnDarkStrong = 'rgba(255,255,255,0.88)';

  return (
    <svg
      viewBox="0 0 140 198"
      className="w-full h-full block select-none"
      aria-hidden="true"
    >
      <rect x="0" y="0" width="140" height="198" fill={bg} />

      {/* Classic double frame */}
      {isBordered && (
        <>
          <rect x="6" y="6" width="128" height="186" fill="none" stroke={p} strokeWidth="1.2" />
          <rect x="8.5" y="8.5" width="123" height="181" fill="none" stroke={a} strokeWidth="0.45" opacity="0.65" />
        </>
      )}

      {/* Left Sidebar Layout */}
      {isLeft && (
        <>
          <rect x="0" y="0" width="44" height="198" fill={sbDark ? p : tint} />
          <rect x="0" y="0" width="44" height="3" fill={a} />
          {!sbDark && <rect x="43.5" y="0" width="0.5" height="198" fill={p} opacity="0.18" />}
          <circle cx="22" cy="21" r="10" fill={sbDark ? 'rgba(255,255,255,0.18)' : 'rgba(15,23,42,0.1)'} stroke={a} strokeWidth="1" />
          {/* Sidebar sections */}
          <rect x="7" y="40" width="18" height="2.6" rx="1" fill={sbDark ? lineOnDarkStrong : p} />
          <rect x="7" y="45" width="28" height="1.8" rx="0.8" fill={sbDark ? lineOnDark : lineInk} />
          <rect x="7" y="49.5" width="24" height="1.8" rx="0.8" fill={sbDark ? lineOnDark : lineInk} />
          <rect x="7" y="54" width="29" height="1.8" rx="0.8" fill={sbDark ? lineOnDark : lineInk} />

          <rect x="7" y="68" width="16" height="2.6" rx="1" fill={sbDark ? lineOnDarkStrong : p} />
          {[0, 1, 2, 3].map((i) => (
            <g key={i} transform={`translate(7, ${75 + i * 9})`}>
              <rect width="20" height="1.8" rx="0.8" fill={sbDark ? lineOnDark : lineHead} opacity="0.7" />
              <rect y="3.5" width="30" height="2" rx="1" fill={sbDark ? 'rgba(255,255,255,0.2)' : 'rgba(15,23,42,0.12)'} />
              <rect y="3.5" width={26 - i * 4} height="2" rx="1" fill={a} />
            </g>
          ))}

          <rect x="7" y="120" width="22" height="2.6" rx="1" fill={sbDark ? lineOnDarkStrong : p} />
          <rect x="7" y="126" width="28" height="1.8" rx="0.8" fill={sbDark ? lineOnDark : lineInk} />
          <rect x="7" y="131" width="22" height="1.8" rx="0.8" fill={sbDark ? lineOnDark : lineInk} />

          {/* Main column */}
          <rect x="54" y="16" width="56" height="6" rx="1.2" fill={p} />
          <rect x="54" y="25" width="38" height="2.8" rx="0.8" fill={a} />
          <rect x="54" y="32" width="76" height="0.8" fill={p} opacity="0.2" />
          <rect x="54" y="32" width="16" height="1.6" fill={a} />

          {[44, 72, 114, 152].map((y, idx) => (
            <g key={idx}>
              <rect x="54" y={y} width={idx === 0 ? 28 : 34} height="2.8" rx="0.8" fill={p} />
              <rect x="54" y={y + 4.5} width="76" height="0.6" fill={lineInk} />
              <rect x="54" y={y + 8} width="72" height="2" rx="0.8" fill={lineHead} opacity="0.65" />
              <rect x="54" y={y + 12.5} width="75" height="1.7" rx="0.7" fill={lineInk} />
              <rect x="54" y={y + 16.5} width="66" height="1.7" rx="0.7" fill={lineInk} />
              {idx > 0 && idx < 3 && (
                <>
                  <rect x="54" y={y + 23} width="54" height="2" rx="0.8" fill={lineHead} opacity="0.6" />
                  <rect x="54" y={y + 27.5} width="73" height="1.7" rx="0.7" fill={lineInk} />
                  <rect x="54" y={y + 31.5} width="62" height="1.7" rx="0.7" fill={lineInk} />
                </>
              )}
            </g>
          ))}
        </>
      )}

      {/* Right Sidebar Layout */}
      {isRight && (
        <>
          <rect x="96" y="0" width="44" height="198" fill={tint} />
          <rect x="96" y="0" width="44" height="3" fill={a} />
          <rect x="96" y="0" width="0.5" height="198" fill={p} opacity="0.18" />
          <rect x="108" y="13" width="20" height="20" rx={template.photoShape === 'circle' ? '10' : '3'} fill="rgba(15,23,42,0.1)" stroke={a} strokeWidth="0.9" />
          <rect x="103" y="42" width="18" height="2.6" rx="0.8" fill={p} />
          <rect x="103" y="47" width="28" height="1.7" rx="0.7" fill={lineInk} />
          <rect x="103" y="51.5" width="24" height="1.7" rx="0.7" fill={lineInk} />
          <rect x="103" y="64" width="18" height="2.6" rx="0.8" fill={p} />
          {[0, 1, 2, 3].map((i) => (
            <g key={i} transform={`translate(103, ${71 + i * 8.5})`}>
              <rect width="17" height="1.7" rx="0.7" fill={lineHead} opacity="0.65" />
              {[0, 1, 2, 3, 4].map((d) => (
                <circle key={d} cx={20 + d * 3} cy="1" r="1" fill={d < 5 - (i % 2) ? a : lineInk} />
              ))}
            </g>
          ))}

          {/* Main Left Column */}
          <rect x="11" y="16" width="56" height="6" rx="1.2" fill={p} />
          <rect x="11" y="25" width="38" height="2.8" rx="0.8" fill={a} />
          <rect x="11" y="32" width="76" height="0.8" fill={p} opacity="0.22" />
          {[44, 76, 118, 156].map((y, idx) => (
            <g key={idx}>
              <rect x="11" y={y} width="32" height="2.8" rx="0.8" fill={p} />
              <rect x="11" y={y + 4.5} width="76" height="0.6" fill={lineInk} />
              <rect x="11" y={y + 8.5} width="64" height="2" rx="0.8" fill={lineHead} opacity="0.65" />
              <rect x="11" y={y + 13} width="75" height="1.7" rx="0.7" fill={lineInk} />
              <rect x="11" y={y + 17} width="68" height="1.7" rx="0.7" fill={lineInk} />
              {idx === 1 && (
                <>
                  <rect x="11" y={y + 23} width="58" height="2" rx="0.8" fill={lineHead} opacity="0.55" />
                  <rect x="11" y={y + 27.5} width="72" height="1.7" rx="0.7" fill={lineInk} />
                </>
              )}
            </g>
          ))}
        </>
      )}

      {/* Top Banner / Dark Header */}
      {isBanner && (
        <>
          <rect x="0" y="0" width="140" height="36" fill={p} />
          {template.layout === 'dark-header' && (
            <polygon points="104,0 140,0 140,36" fill={a} opacity="0.16" />
          )}
          <rect x="0" y="35" width="140" height="2.2" fill={a} />
          <rect x="12" y="10" width="60" height="6" rx="1.2" fill="#FFFFFF" />
          <rect x="12" y="19" width="40" height="2.6" rx="0.8" fill={template.layout === 'dark-header' ? a : 'rgba(255,255,255,0.75)'} />
          <rect x="12" y="26" width="84" height="1.8" rx="0.7" fill="rgba(255,255,255,0.55)" />
          <circle cx="120" cy="18" r="8.5" fill="rgba(255,255,255,0.16)" stroke={a} strokeWidth="0.9" />

          {[48, 76, 118, 154].map((y, idx) => (
            <g key={idx}>
              {template.sectionRuleStyle === 'band' ? (
                <>
                  <rect x="12" y={y - 1} width="116" height="6.2" rx="1" fill={p} opacity="0.09" />
                  <rect x="12" y={y - 1} width="2" height="6.2" fill={a} />
                  <rect x="17" y={y + 1} width="32" height="2.2" rx="0.7" fill={p} />
                </>
              ) : (
                <>
                  <rect x="12" y={y} width="36" height="2.8" rx="0.8" fill={p} />
                  <rect x="12" y={y + 4.4} width="116" height="0.6" fill={lineInk} />
                  <rect x="12" y={y + 4} width="16" height="1.4" fill={a} />
                </>
              )}
              {idx === 3 && template.skillDisplay === 'tags' ? (
                <g transform={`translate(12, ${y + 9})`}>
                  {[0, 24, 52, 76, 98].map((x, ti) => (
                    <rect key={ti} x={x} y="0" width={ti % 2 === 0 ? 20 : 24} height="5.5" rx="1.4" fill={p} opacity="0.12" />
                  ))}
                  {[0, 28, 54, 80].map((x, ti) => (
                    <rect key={ti} x={x} y="8.5" width={22} height="5.5" rx="1.4" fill={p} opacity="0.12" />
                  ))}
                </g>
              ) : (
                <>
                  <rect x="12" y={y + 9} width="74" height="2.2" rx="0.8" fill={lineHead} opacity="0.68" />
                  <rect x="108" y={y + 9} width="20" height="1.8" rx="0.6" fill={lineInk} />
                  <rect x="12" y={y + 13.5} width="114" height="1.8" rx="0.7" fill={lineInk} />
                  <rect x="12" y={y + 17.5} width="102" height="1.8" rx="0.7" fill={lineInk} />
                  {idx === 1 && (
                    <>
                      <rect x="12" y={y + 24} width="66" height="2.2" rx="0.8" fill={lineHead} opacity="0.62" />
                      <rect x="12" y={y + 28.5} width="110" height="1.8" rx="0.7" fill={lineInk} />
                      <rect x="12" y={y + 32.5} width="94" height="1.8" rx="0.7" fill={lineInk} />
                    </>
                  )}
                </>
              )}
            </g>
          ))}
        </>
      )}

      {/* Grid Header */}
      {isGrid && (
        <>
          <rect x="0" y="0" width="140" height="3" fill={p} />
          <rect x="12" y="13" width="54" height="6" rx="1.2" fill={p} />
          <rect x="12" y="22" width="38" height="2.8" rx="0.8" fill={a} />
          <rect x="82" y="10" width="46" height="23" rx="2.5" fill={tint} />
          <rect x="82" y="10" width="2" height="23" fill={a} />
          <rect x="87" y="14" width="35" height="1.8" rx="0.7" fill={lineHead} opacity="0.5" />
          <rect x="87" y="19" width="31" height="1.8" rx="0.7" fill={lineHead} opacity="0.5" />
          <rect x="87" y="24" width="36" height="1.8" rx="0.7" fill={lineHead} opacity="0.5" />
          <rect x="87" y="29" width="26" height="1.8" rx="0.7" fill={lineHead} opacity="0.5" />
          <rect x="12" y="38" width="116" height="0.8" fill={p} opacity="0.2" />

          {[48, 80, 122, 158].map((y, idx) => (
            <g key={idx}>
              <rect x="12" y={y} width="34" height="2.8" rx="0.8" fill={p} />
              <rect x="12" y={y + 4.4} width="116" height="0.6" fill={lineInk} />
              {idx === 3 ? (
                <g transform={`translate(12, ${y + 9})`}>
                  {[0, 24, 50, 74, 98].map((x, ti) => (
                    <rect key={ti} x={x} y="0" width="20" height="5.2" rx="1.2" fill={p} opacity="0.12" />
                  ))}
                  {[0, 26, 52, 78].map((x, ti) => (
                    <rect key={ti} x={x} y="8" width="22" height="5.2" rx="1.2" fill={a} opacity="0.22" />
                  ))}
                </g>
              ) : (
                <>
                  <rect x="12" y={y + 8.5} width="72" height="2.2" rx="0.8" fill={lineHead} opacity="0.65" />
                  <rect x="12" y={y + 13} width="115" height="1.8" rx="0.7" fill={lineInk} />
                  <rect x="12" y={y + 17} width="98" height="1.8" rx="0.7" fill={lineInk} />
                </>
              )}
            </g>
          ))}
        </>
      )}

      {/* Two Column Split */}
      {isSplit && (
        <>
          <rect x="12" y="13" width="58" height="6" rx="1.2" fill={p} />
          <rect x="12" y="22" width="40" height="2.6" rx="0.8" fill={a} />
          <rect x="12" y="28" width="88" height="1.6" rx="0.6" fill={lineInk} />
          <rect x="12" y="34" width="116" height="1.2" fill={p} />
          <rect x="12" y="34" width="24" height="1.6" fill={a} />

          <rect x="86" y="42" width="0.6" height="142" fill={p} opacity="0.18" />

          {[44, 78, 124].map((y, idx) => (
            <g key={idx}>
              <rect x="12" y={y} width="32" height="2.8" rx="0.8" fill={p} />
              <rect x="12" y={y + 4.4} width="68" height="0.6" fill={lineInk} />
              <rect x="12" y={y + 8.5} width="54" height="2.1" rx="0.7" fill={lineHead} opacity="0.65" />
              <rect x="12" y={y + 13} width="67" height="1.7" rx="0.7" fill={lineInk} />
              <rect x="12" y={y + 17} width="61" height="1.7" rx="0.7" fill={lineInk} />
              <rect x="12" y={y + 21} width="52" height="1.7" rx="0.7" fill={lineInk} />
            </g>
          ))}

          {[44, 96, 138].map((y, idx) => (
            <g key={idx}>
              <rect x="92" y={y} width="24" height="2.6" rx="0.8" fill={p} />
              <rect x="92" y={y + 4.2} width="36" height="0.6" fill={lineInk} />
              <rect x="92" y={y + 8.5} width="34" height="1.8" rx="0.7" fill={lineInk} />
              <rect x="92" y={y + 13} width="28" height="1.8" rx="0.7" fill={lineInk} />
              <rect x="92" y={y + 17.5} width="32" height="1.8" rx="0.7" fill={lineInk} />
            </g>
          ))}
        </>
      )}

      {/* Minimal Editorial (Left rail labels) */}
      {isEditorial && (
        <>
          <rect x="12" y="15" width="60" height="6.2" rx="1" fill={p} />
          <rect x="12" y="24" width="40" height="2.5" rx="0.7" fill={a} />
          <rect x="12" y="30" width="90" height="1.5" rx="0.6" fill={lineInk} />
          <rect x="12" y="36" width="116" height="0.8" fill={p} />

          {[46, 74, 118, 154].map((y, idx) => (
            <g key={idx}>
              <rect x="12" y={y} width="116" height="0.5" fill={p} opacity="0.16" />
              <rect x="12" y={y + 5} width="24" height="2.3" rx="0.6" fill={a} />
              <rect x="44" y={y + 5} width="54" height="2.2" rx="0.7" fill={lineHead} opacity="0.7" />
              <rect x="44" y={y + 10} width="82" height="1.7" rx="0.6" fill={lineInk} />
              <rect x="44" y={y + 14} width="74" height="1.7" rx="0.6" fill={lineInk} />
              {idx === 1 && (
                <>
                  <rect x="44" y={y + 21} width="48" height="2.2" rx="0.7" fill={lineHead} opacity="0.6" />
                  <rect x="44" y={y + 26} width="80" height="1.7" rx="0.6" fill={lineInk} />
                  <rect x="44" y={y + 30} width="68" height="1.7" rx="0.6" fill={lineInk} />
                </>
              )}
            </g>
          ))}
        </>
      )}

      {/* Timeline Layout */}
      {isTimeline && (
        <>
          <rect x="0" y="0" width="140" height="2.8" fill={p} />
          <rect x="12" y="13" width="58" height="6" rx="1" fill={p} />
          <rect x="12" y="22" width="40" height="2.6" rx="0.7" fill={a} />
          <rect x="12" y="28" width="94" height="1.6" rx="0.6" fill={lineInk} />
          <rect x="12" y="34" width="116" height="1.2" fill={p} />
          <rect x="12" y="34" width="22" height="1.6" fill={a} />

          <rect x="12" y="45" width="32" height="2.8" rx="0.7" fill={p} />
          <rect x="12" y="49.5" width="116" height="0.6" fill={lineInk} />
          <line x1="15.5" y1="58" x2="15.5" y2="112" stroke={p} strokeWidth="0.9" opacity="0.28" />
          {[58, 82, 106].map((y, idx) => (
            <g key={idx}>
              <circle cx="15.5" cy={y} r="2.2" fill={a} />
              <rect x="22" y={y - 1.5} width="58" height="2.3" rx="0.7" fill={lineHead} opacity="0.7" />
              <rect x="108" y={y - 1.5} width="20" height="1.8" rx="0.6" fill={lineInk} />
              <rect x="22" y={y + 3} width="104" height="1.7" rx="0.6" fill={lineInk} />
              <rect x="22" y={y + 7} width="92" height="1.7" rx="0.6" fill={lineInk} />
            </g>
          ))}

          {[126, 158].map((y, idx) => (
            <g key={idx}>
              <rect x="12" y={y} width="30" height="2.8" rx="0.7" fill={p} />
              <rect x="12" y={y + 4.4} width="116" height="0.6" fill={lineInk} />
              <rect x="12" y={y + 9} width="78" height="2.1" rx="0.7" fill={lineHead} opacity="0.65" />
              <rect x="12" y={y + 13.5} width="112" height="1.7" rx="0.6" fill={lineInk} />
              <rect x="12" y={y + 17.5} width="96" height="1.7" rx="0.6" fill={lineInk} />
            </g>
          ))}
        </>
      )}

      {/* Single Column & Bordered Classic */}
      {(template.layout === 'single-column' || isBordered) && (
        <>
          {template.centeredHeader ? (
            <>
              <rect x="42" y={isBordered ? 16 : 14} width="56" height="5.6" rx="1" fill={p} />
              <rect x="52" y={isBordered ? 24.5 : 22.5} width="36" height="2.4" rx="0.7" fill={a} />
              <rect x="28" y={isBordered ? 30 : 28} width="84" height="1.6" rx="0.6" fill={lineInk} />
              <rect x="14" y={isBordered ? 35.5 : 33.5} width="112" height="1.1" fill={p} />
              {isBordered && <rect x="14" y="37.4" width="112" height="0.4" fill={a} opacity="0.65" />}
            </>
          ) : (
            <>
              <rect x="14" y="14" width="60" height="6" rx="1" fill={p} />
              <rect x="14" y="23" width="42" height="2.5" rx="0.7" fill={a} />
              <rect x="14" y="28.5" width="90" height="1.6" rx="0.6" fill={lineInk} />
              <rect x="14" y="34" width="112" height="1.2" fill={p} />
            </>
          )}

          {[46, 74, 114, 152].map((y, idx) => (
            <g key={idx}>
              <rect x="14" y={y} width="34" height="2.6" rx="0.6" fill={p} />
              <rect x="14" y={y + 4.2} width="112" height="0.7" fill={p} opacity="0.3" />
              {isBordered && <rect x="14" y={y + 5.6} width="112" height="0.35" fill={a} opacity="0.55" />}
              <rect x="14" y={y + 9} width="68" height="2.1" rx="0.7" fill={lineHead} opacity="0.68" />
              <rect x="106" y={y + 9} width="20" height="1.7" rx="0.6" fill={lineInk} />
              <rect x="14" y={y + 13.5} width="110" height="1.7" rx="0.6" fill={lineInk} />
              <rect x="14" y={y + 17.5} width="98" height="1.7" rx="0.6" fill={lineInk} />
              {idx === 1 && (
                <>
                  <rect x="14" y={y + 23.5} width="62" height="2.1" rx="0.7" fill={lineHead} opacity="0.6" />
                  <rect x="14" y={y + 28} width="108" height="1.7" rx="0.6" fill={lineInk} />
                </>
              )}
            </g>
          ))}
        </>
      )}
    </svg>
  );
};
