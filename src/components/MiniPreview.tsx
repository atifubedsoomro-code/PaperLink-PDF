import React from 'react';
import { CoverData, UploadedDocInfo } from '../types';
import { COVER_THEMES } from '../constants/themes';
import {
  getCoverFontCssFamily,
  getTemplateGeometry,
  resolveEffectiveColors,
} from '../utils/coverFormatting';
import { CoverTemplateChrome } from './CoverTemplateArt';
import { Eye, Layout, Palette, QrCode } from 'lucide-react';

interface MiniPreviewProps {
  coverData: CoverData;
  currentDoc: UploadedDocInfo | null;
  qrDataUrl: string | null;
  activeStep: number;
  onJumpToThemes?: () => void;
  onJumpToColors?: () => void;
  onOpenFullPreview?: () => void;
}

const PAPER_W = 500;
const THUMB_W = 112;
const SCALE = THUMB_W / PAPER_W;

const paperHeightFor = (size: CoverData['paperSize']) =>
  size === 'letter' ? Math.round((PAPER_W * 792) / 612) : Math.round((PAPER_W * 841.89) / 595.28);

export const MiniPreview: React.FC<MiniPreviewProps> = ({
  coverData,
  currentDoc,
  qrDataUrl,
  activeStep,
  onJumpToThemes,
  onJumpToColors,
  onOpenFullPreview,
}) => {
  const theme = COVER_THEMES.find((t) => t.id === coverData.themeId) || COVER_THEMES[0];
  const paperH = paperHeightFor(coverData.paperSize);
  const thumbH = Math.round(paperH * SCALE);
  const includeQr = coverData.includeQr !== false;
  const geom = getTemplateGeometry(theme.layoutStyle, paperH, coverData);

  const {
    isDarkModeTheme,
    isDuplexHorizon,
    effectiveTitleColor,
    effectiveSubtitleColor,
    effectiveTextColor,
    effectiveBorderColor,
    effectiveBorderWidth,
  } = resolveEffectiveColors(coverData, theme);

  const isCentered = geom.isCentered;
  const resolvedLogoH =
    coverData.logoScalePx ??
    (coverData.logoSize === 'large' ? 56 : coverData.logoSize === 'small' ? 32 : 40);
  const resolvedQrSize = coverData.qrSizePx ?? 96;

  const getFontStyle = (): React.CSSProperties => ({
    fontFamily: getCoverFontCssFamily(coverData.font),
    letterSpacing: coverData.font === 'oswald' ? '-0.01em' : undefined,
  });

  const miniQrBlock = (
    <div
      className="p-[6px] rounded-[8px] border flex flex-col items-center flex-shrink-0"
      style={{ backgroundColor: coverData.qrBgColor || '#ffffff', borderColor: '#cbd5e1' }}
    >
      {qrDataUrl ? (
        <img
          src={qrDataUrl}
          alt="Mini QR Preview"
          referrerPolicy="no-referrer"
          style={{ width: resolvedQrSize, height: resolvedQrSize }}
          className="object-contain rounded-[4px]"
        />
      ) : (
        <div
          style={{ width: resolvedQrSize, height: resolvedQrSize }}
          className="bg-slate-100 rounded-[4px] flex items-center justify-center text-slate-400"
        >
          <QrCode className="w-8 h-8" />
        </div>
      )}
    </div>
  );

  const miniMetaBlock = (
    <div className="space-y-[6px] text-[12px]" style={{ color: effectiveTextColor }}>
      {(coverData.preparedBy || currentDoc?.name) && (
        <div>
          <span className="text-[11px] uppercase font-bold opacity-60 block leading-tight">Prepared By</span>
          <span className="font-semibold leading-tight truncate block max-w-[220px]">
            {coverData.preparedBy || 'Author'}
          </span>
        </div>
      )}
      {coverData.date && (
        <div className="text-[11px] font-medium opacity-85 leading-tight">{coverData.date}</div>
      )}
      {includeQr && <div className="pt-[2px] text-[11px] opacity-60 font-mono">Official Soft Copy</div>}
    </div>
  );

  return (
    <section
      aria-label="Cover Mini Preview"
      className="bg-white dark:bg-[var(--pl-surface)] border border-zinc-200 dark:border-zinc-800 rounded-2xl p-3.5 sm:p-4"
    >
      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
        {/* Scaled Live Cover Thumbnail */}
        <div
          className="shrink-0 rounded-lg overflow-hidden border border-zinc-300 dark:border-zinc-700 shadow-sm bg-zinc-100 dark:bg-zinc-950 mx-auto sm:mx-0"
          style={{ width: THUMB_W, height: thumbH }}
        >
          <div
            style={{
              ...getFontStyle(),
              width: PAPER_W,
              height: paperH,
              transform: `scale(${SCALE})`,
              transformOrigin: 'top left',
              backgroundColor: theme.backgroundColor,
              color: isDarkModeTheme ? '#f8fafc' : '#0f172a',
            }}
            className="relative overflow-hidden flex flex-col justify-between pointer-events-none select-none"
          >
            {coverData.backgroundImageUrl && (
              <div
                className="absolute inset-0 bg-cover bg-center z-0"
                style={{
                  backgroundImage: `url(${coverData.backgroundImageUrl})`,
                  opacity: coverData.backgroundImageOpacity ?? 0.35,
                }}
              />
            )}

            <CoverTemplateChrome
              layoutStyle={theme.layoutStyle}
              paperH={paperH}
              primaryColor={coverData.primaryColor}
              accentColor={coverData.accentColor}
              backgroundColor={theme.backgroundColor}
              isDark={theme.isDark}
              bannerHeightPx={coverData.bannerHeightPx}
            />

            {geom.heroRect && coverData.imageUrl && !coverData.backgroundImageUrl && (
              <div
                className="absolute overflow-hidden z-10"
                style={{
                  left: geom.heroRect.x,
                  top: geom.heroRect.y,
                  width: geom.heroRect.width,
                  height: geom.heroRect.height,
                  borderRadius: geom.heroRect.radius,
                }}
              >
                <img
                  src={coverData.imageUrl}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                  style={{ opacity: geom.normalized === 'duplex-horizon' ? 0.25 : 0.9 }}
                />
                {geom.normalized !== 'duplex-horizon' && (
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/25" />
                )}
              </div>
            )}

            {coverData.borderStyle && coverData.borderStyle !== 'none' && (
              <div
                className="absolute inset-[14px] pointer-events-none z-20"
                style={{
                  border: `${effectiveBorderWidth}px ${coverData.borderStyle === 'dashed' ? 'dashed' : 'solid'} ${effectiveBorderColor}`,
                  borderRadius: coverData.borderRadius ?? 4,
                }}
              />
            )}

            <div
              className="flex-1 flex flex-col justify-between z-15 relative"
              style={{
                paddingTop: geom.padTop,
                paddingBottom: geom.padBottom,
                paddingLeft: geom.padLeft,
                paddingRight: geom.padRight,
              }}
            >
              <div className={isCentered ? 'flex-1 flex flex-col justify-center' : ''}>
                {coverData.logoUrl && coverData.logoPosition !== 'qr-center' && (
                  <div
                    className={`mb-[16px] flex ${
                      coverData.logoPosition === 'top-center'
                        ? 'justify-center'
                        : coverData.logoPosition === 'top-right'
                        ? 'justify-end'
                        : 'justify-start'
                    }`}
                  >
                    <img
                      src={coverData.logoUrl}
                      alt=""
                      referrerPolicy="no-referrer"
                      style={{ height: resolvedLogoH, maxWidth: Math.round(resolvedLogoH * 3.8) }}
                      className="object-contain"
                    />
                  </div>
                )}

                <div
                  className={`mt-[8px] space-y-[10px] ${isCentered ? 'text-center' : ''}`}
                  style={{
                    width:
                      coverData.titleAreaWidthPct && coverData.titleAreaWidthPct < 100
                        ? `${coverData.titleAreaWidthPct}%`
                        : '100%',
                    marginLeft: isCentered ? 'auto' : undefined,
                    marginRight: isCentered ? 'auto' : undefined,
                  }}
                >
                  <h4
                    className="leading-[1.2] tracking-tight break-words line-clamp-3"
                    style={{
                      fontSize: `${coverData.titleFontSize ?? 30}px`,
                      color: effectiveTitleColor,
                      fontWeight: coverData.titleBold === false ? 500 : 800,
                      fontStyle: coverData.titleItalic ? 'italic' : 'normal',
                      textDecoration: coverData.titleUnderline ? 'underline' : 'none',
                    }}
                  >
                    {coverData.title || currentDoc?.extractedTitle || currentDoc?.name || 'Document Title'}
                  </h4>

                  {coverData.subtitle && (
                    <p
                      className="leading-[1.35] opacity-90 line-clamp-2"
                      style={{
                        fontSize: `${coverData.subtitleFontSize ?? 14}px`,
                        color: effectiveSubtitleColor,
                        fontWeight: coverData.subtitleBold ? 700 : 500,
                        fontStyle: coverData.subtitleItalic ? 'italic' : 'normal',
                        textDecoration: coverData.subtitleUnderline ? 'underline' : 'none',
                      }}
                    >
                      {coverData.subtitle}
                    </p>
                  )}

                  <div
                    className={`w-[52px] h-[4px] rounded-full my-[8px] ${isCentered ? 'mx-auto' : ''}`}
                    style={{ backgroundColor: isDuplexHorizon ? '#a7f3d0' : coverData.accentColor }}
                  />
                </div>
              </div>

              {!includeQr ? (
                <div className="pt-[16px] border-t border-slate-200/60 flex items-end justify-between gap-[16px]">
                  {miniMetaBlock}
                </div>
              ) : coverData.qrPosition === 'bottom-center' ? (
                <div className="pt-[16px] border-t border-slate-200/60 flex flex-col items-center gap-[8px]">
                  {miniQrBlock}
                </div>
              ) : coverData.qrPosition === 'bottom-left' ? (
                <div className="pt-[16px] border-t border-slate-200/60 flex items-end justify-between gap-[16px]">
                  {miniQrBlock}
                  <div className="text-right">{miniMetaBlock}</div>
                </div>
              ) : (
                <div className="pt-[16px] border-t border-slate-200/60 flex items-end justify-between gap-[16px]">
                  {miniMetaBlock}
                  {miniQrBlock}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Live Layout Readout & Quick Jump Controls */}
        <div className="flex-1 min-w-0 w-full space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-bold text-zinc-900 dark:text-white tracking-tight">
                Mini Preview · {theme.name}
              </h3>
              <p className="text-[11px] text-zinc-600 dark:text-zinc-400 mt-0.5 tabular-nums">
                {theme.category} <span aria-hidden="true">·</span>{' '}
                {coverData.paperSize === 'letter' ? 'US Letter' : 'A4'} <span aria-hidden="true">·</span>{' '}
                <span className="capitalize">{coverData.font}</span>
              </p>
            </div>

            {onOpenFullPreview && (
              <button
                type="button"
                onClick={onOpenFullPreview}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 hover:border-yellow-400 text-[11px] font-semibold text-zinc-800 dark:text-zinc-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Eye className="w-3.5 h-3.5 text-amber-600 dark:text-yellow-400" />
                <span>Full Preview</span>
              </button>
            )}
          </div>

          {/* Real-Time Color & QR Summary */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 py-2 border-y border-zinc-200/80 dark:border-zinc-800/80 text-[11px] text-zinc-600 dark:text-zinc-400">
            <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
              <span
                className="w-3 h-3 rounded-sm border border-zinc-300 dark:border-zinc-700 shrink-0"
                style={{ backgroundColor: coverData.primaryColor }}
              />
              <span>Primary {coverData.primaryColor.toUpperCase()}</span>
            </span>

            <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
              <span
                className="w-3 h-3 rounded-sm border border-zinc-300 dark:border-zinc-700 shrink-0"
                style={{ backgroundColor: coverData.accentColor }}
              />
              <span>Accent {coverData.accentColor.toUpperCase()}</span>
            </span>

            <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
              <span
                className="w-3 h-3 rounded-sm border border-zinc-300 dark:border-zinc-700 shrink-0"
                style={{ backgroundColor: effectiveTitleColor }}
              />
              <span>Title {effectiveTitleColor.toUpperCase()}</span>
            </span>
          </div>

          {/* Quick Jump Buttons Alongside Controls */}
          <div className="flex flex-wrap items-center gap-2">
            {onJumpToThemes && (
              <button
                type="button"
                onClick={onJumpToThemes}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  activeStep === 2
                    ? 'border-yellow-400 bg-yellow-400/15 text-amber-800 dark:text-yellow-300'
                    : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 hover:border-yellow-400/70'
                }`}
              >
                <Layout className="w-3 h-3" />
                <span>Theme Styles</span>
              </button>
            )}

            {onJumpToColors && (
              <button
                type="button"
                onClick={onJumpToColors}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  activeStep === 3
                    ? 'border-yellow-400 bg-yellow-400/15 text-amber-800 dark:text-yellow-300'
                    : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 hover:border-yellow-400/70'
                }`}
              >
                <Palette className="w-3 h-3" />
                <span>Colors & Text</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
