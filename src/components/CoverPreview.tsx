import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useAccessibleModal } from '../hooks/useAccessibleModal';
import {
  AppliedPdfStamp,
  CoverData,
  CoverDraggableKey,
  CoverSelectableKey,
  PdfStampPlacement,
  UploadedDocInfo,
} from '../types';
import { COVER_THEMES } from '../constants/themes';
import {
  computeCoverRenderSignature,
  getCoverFontCssFamily,
  parseSummaryLines,
  resolveAutoLayoutCoverMetrics,
  resolveEffectiveColors,
} from '../utils/coverFormatting';
import { renderCustomTextStampDataUrl } from '../utils/stampRenderer';
import { CoverTemplateChrome } from './CoverTemplateArt';
import {
  QrCode,
  Maximize2,
  Minimize2,
  ChevronLeft,
  ChevronRight,
  Move,
  RotateCcw,
  X,
  Sliders,
  Bold,
  Italic,
  Underline,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Sparkles,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { EdgeGrabRobot } from './EdgeGrabRobot';

interface CoverPreviewProps {
  coverData: CoverData;
  currentDoc: UploadedDocInfo | null;
  driveLink: string | null;
  qrDataUrl: string | null;
  onPrint?: () => void;
  onFullPreview?: () => void;
  isPreparingFullPreview?: boolean;
  isDriveUploaded: boolean;
  onUpdateCoverData?: (updater: (prev: CoverData) => CoverData) => void;
  isPro?: boolean;
  onRequestUpgrade?: (title: string, description: string) => void;
}

const PAPER_W = 500;
const paperHeightFor = (size: CoverData['paperSize']) =>
  size === 'letter' ? Math.round((PAPER_W * 792) / 612) : Math.round((PAPER_W * 841.89) / 595.28);

const OBJECT_LABELS: Record<string, string> = {
  logo: 'Logo Picture',
  bannerImage: 'Cover Picture',
  headerMeta: 'Header Org & ID',
  titleBlock: 'Title & Subtitle',
  summary: 'Summary Text Area',
  metaBlock: 'Footer Metadata',
  qrBlock: 'QR Code Card',
  signature: 'Authorized Signature',
};

interface FitPageProps {
  width: number;
  height: number;
  mode: 'contain' | 'width';
  onScaleChange?: (scale: number) => void;
  children: React.ReactNode;
}

const FitPage: React.FC<FitPageProps> = ({ width, height, mode, onScaleChange, children }) => {
  const hostRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);

  useLayoutEffect(() => {
    const el = hostRef.current;
    if (!el) return;

    const update = () => {
      const rect = el.getBoundingClientRect();
      if (!rect.width) return;
      const byWidth = rect.width / width;
      const next = Math.max(
        0.05,
        mode === 'width' ? byWidth : rect.height > 0 ? Math.min(byWidth, rect.height / height) * 0.99 : byWidth
      );
      setScale(next);
      onScaleChange?.(next);
    };

    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, [width, height, mode, onScaleChange]);

  return (
    <div
      ref={hostRef}
      className={
        mode === 'contain'
          ? 'w-full h-full flex items-center justify-center overflow-hidden'
          : 'w-full flex justify-center'
      }
    >
      <div className="fit-wrapper flex-shrink-0" style={{ width: width * scale, height: height * scale }}>
        <div style={{ width, height, transform: `scale(${scale})`, transformOrigin: 'top left' }}>{children}</div>
      </div>
    </div>
  );
};

export const CoverPreview: React.FC<CoverPreviewProps> = ({
  coverData,
  currentDoc,
  qrDataUrl,
  onFullPreview,
  onUpdateCoverData,
  isPro = false,
  onRequestUpgrade,
}) => {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [activePageIndex, setActivePageIndex] = useState<number>(0);
  const [draggingKey, setDraggingKey] = useState<string | null>(null);
  const [selectedKey, setSelectedKey] = useState<CoverSelectableKey | null>(null);
  const [showDragTipPopup, setShowDragTipPopup] = useState(true);
  const [canvasScale, setCanvasScale] = useState(1);
  const previewContainerRef = useRef<HTMLDivElement>(null);
  const stageScrollRef = useRef<HTMLDivElement>(null);

  const dragSessionRef = useRef<{
    type: 'element';
    key: CoverDraggableKey;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
    scale: number;
  } | {
    type: 'stamp';
    stampId: string;
    startClientX: number;
    startClientY: number;
    origPctX: number;
    origPctY: number;
    scale: number;
    paperH: number;
  } | {
    type: 'resize';
    key: CoverSelectableKey;
    startClientX: number;
    startClientY: number;
    origVal: number;
    scale: number;
  } | null>(null);

  const theme = COVER_THEMES.find((t) => t.id === coverData.themeId) || COVER_THEMES[0];
  const paperH = paperHeightFor(coverData.paperSize);
  const includeQr = coverData.includeQr !== false;
  const autoMetrics = resolveAutoLayoutCoverMetrics(coverData, theme, paperH);
  const geom = autoMetrics.geom;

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

  const fontCssStyle: React.CSSProperties = {
    fontFamily: getCoverFontCssFamily(coverData.font),
    letterSpacing: coverData.font === 'oswald' ? '-0.01em' : undefined,
  };

  const originalPagesCount =
    currentDoc?.pageCount || (currentDoc?.renderedPagePreviews?.length ?? (currentDoc ? 1 : 0));
  const previewableOriginalCount =
    currentDoc?.renderedPagePreviews && currentDoc.renderedPagePreviews.length > 0
      ? currentDoc.renderedPagePreviews.length
      : currentDoc
      ? originalPagesCount
      : 0;
  const totalPreviewPages = 1 + previewableOriginalCount;
  const totalExportPages = 1 + (currentDoc ? originalPagesCount : 0);

  useEffect(() => {
    if (activePageIndex > totalPreviewPages - 1) setActivePageIndex(0);
  }, [totalPreviewPages, activePageIndex]);

  // Clear selection if stamp was removed
  useEffect(() => {
    if (selectedKey && selectedKey.startsWith('stamp:')) {
      const sid = selectedKey.slice(6);
      if (!(coverData.appliedStamps || []).some((s) => s.id === sid)) {
        setSelectedKey(null);
      }
    }
  }, [coverData.appliedStamps, selectedKey]);

  // Pointer drag + resize tracking on canvas
  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const ds = dragSessionRef.current;
      if (!ds || !onUpdateCoverData) return;

      if (ds.type === 'element') {
        const dx = Math.round((e.clientX - ds.startClientX) / ds.scale);
        const dy = Math.round((e.clientY - ds.startClientY) / ds.scale);
        const nx = Math.max(-240, Math.min(240, ds.origX + dx));
        const ny = Math.max(-360, Math.min(360, ds.origY + dy));
        onUpdateCoverData((prev) => ({
          ...prev,
          autoLayout: false,
          elementOffsets: {
            ...(prev.elementOffsets || {}),
            [ds.key]: { x: nx, y: ny },
          },
        }));
      } else if (ds.type === 'stamp') {
        const dxPct = ((e.clientX - ds.startClientX) / ds.scale / PAPER_W) * 100;
        const dyPct = ((e.clientY - ds.startClientY) / ds.scale / ds.paperH) * 100;
        const nx = Math.max(4, Math.min(96, ds.origPctX + dxPct));
        const ny = Math.max(4, Math.min(96, ds.origPctY + dyPct));
        onUpdateCoverData((prev) => ({
          ...prev,
          appliedStamps: (prev.appliedStamps || []).map((st) =>
            st.id === ds.stampId ? { ...st, customX: nx, customY: ny } : st
          ),
        }));
      } else if (ds.type === 'resize') {
        const dx = (e.clientX - ds.startClientX) / ds.scale;
        const dy = (e.clientY - ds.startClientY) / ds.scale;
        const delta = Math.round((dx + dy) * 0.5);

        onUpdateCoverData((prev) => {
          if (ds.key === 'logo') {
            return { ...prev, autoLayout: false, logoScalePx: Math.max(20, Math.min(120, ds.origVal + Math.round(dy))) };
          }
          if (ds.key === 'bannerImage') {
            return { ...prev, autoLayout: false, bannerHeightPx: Math.max(90, Math.min(340, ds.origVal + Math.round(dy))) };
          }
          if (ds.key === 'qrBlock') {
            return { ...prev, autoLayout: false, qrSizePx: Math.max(64, Math.min(168, ds.origVal + delta)) };
          }
          if (ds.key === 'signature') {
            return { ...prev, autoLayout: false, signatureScalePx: Math.max(20, Math.min(96, ds.origVal + Math.round(dy))) };
          }
          if (ds.key === 'titleBlock') {
            return { ...prev, autoLayout: false, titleFontSize: Math.max(16, Math.min(54, ds.origVal + Math.round(dy * 0.25))) };
          }
          if (ds.key === 'summary') {
            return { ...prev, autoLayout: false, summaryAreaWidthPct: Math.max(40, Math.min(100, ds.origVal + Math.round(dx * 0.25))) };
          }
          if (ds.key.startsWith('stamp:')) {
            const sid = ds.key.slice(6);
            return {
              ...prev,
              appliedStamps: (prev.appliedStamps || []).map((st) =>
                st.id === sid
                  ? { ...st, scale: Math.max(8, Math.min(50, ds.origVal + Math.round(dx * 0.15))) }
                  : st
              ),
            };
          }
          return prev;
        });
      }
    };

    const onPointerUp = () => {
      if (dragSessionRef.current) {
        dragSessionRef.current = null;
        setDraggingKey(null);
      }
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };
  }, [onUpdateCoverData]);

  const resolvedLogoHeight = autoMetrics.logoScalePx;
  const resolvedLogoMaxW = Math.round(resolvedLogoHeight * 3.8);
  const resolvedQrSize = autoMetrics.qrSizePx;
  const resolvedSigHeight = autoMetrics.signatureScalePx;
  const resolvedMetaFont = autoMetrics.metaFontSize;
  const resolvedHeaderFont = autoMetrics.headerMetaFontSize;

  const getOffsetTransform = (key: CoverDraggableKey): React.CSSProperties => {
    if (!autoMetrics.allowOffsets) return {};
    const off = coverData.elementOffsets?.[key];
    if (!off || (off.x === 0 && off.y === 0)) return {};
    return { transform: `translate(${off.x}px, ${off.y}px)` };
  };

  const startResizeDrag = (
    e: React.PointerEvent,
    key: CoverSelectableKey,
    origVal: number
  ) => {
    if (!onUpdateCoverData) return;
    e.preventDefault();
    e.stopPropagation();
    setSelectedKey(key);
    setDraggingKey(`resize:${key}`);
    dragSessionRef.current = {
      type: 'resize',
      key,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origVal,
      scale: canvasScale || 1,
    };
  };

  const SelectionFrameChrome: React.FC<{
    isSelected: boolean;
    onResizeDown?: (e: React.PointerEvent) => void;
  }> = ({ isSelected, onResizeDown }) => {
    if (!isSelected) return null;
    return (
      <>
        <span className="pointer-events-none absolute -top-1 -left-1 w-2 h-2 rounded-xs bg-yellow-400 border border-black" />
        <span className="pointer-events-none absolute -top-1 -right-1 w-2 h-2 rounded-xs bg-yellow-400 border border-black" />
        <span className="pointer-events-none absolute -bottom-1 -left-1 w-2 h-2 rounded-xs bg-yellow-400 border border-black" />
        {onResizeDown ? (
          <span
            onPointerDown={onResizeDown}
            title="Drag corner to resize"
            style={{ touchAction: 'none' }}
            className="absolute -bottom-1.5 -right-1.5 w-3 h-3 rounded-xs bg-yellow-400 border border-black cursor-nwse-resize z-40 shadow-xs hover:scale-125 transition-transform"
          />
        ) : (
          <span className="pointer-events-none absolute -bottom-1 -right-1 w-2 h-2 rounded-xs bg-yellow-400 border border-black" />
        )}
      </>
    );
  };

  const getDragProps = (
    key: CoverDraggableKey,
    extraStyle?: React.CSSProperties,
    extraClassName = ''
  ) => {
    const baseStyle: React.CSSProperties = {
      ...extraStyle,
      ...getOffsetTransform(key),
    };
    if (!onUpdateCoverData) {
      return { style: baseStyle, className: extraClassName };
    }
    const isDraggingThis = draggingKey === key;
    const isSelected = selectedKey === key;

    return {
      style: {
        ...baseStyle,
        touchAction: 'none' as const,
      },
      onPointerDown: (e: React.PointerEvent) => {
        if (e.button !== 0) return;
        const targetEl = e.target as HTMLElement | null;
        if (targetEl && targetEl.closest('button, a, input, textarea, select')) return;
        e.preventDefault();
        e.stopPropagation();
        setSelectedKey(key);
        const cur = coverData.elementOffsets?.[key] || { x: 0, y: 0 };
        setDraggingKey(key);
        dragSessionRef.current = {
          type: 'element',
          key,
          startClientX: e.clientX,
          startClientY: e.clientY,
          origX: cur.x,
          origY: cur.y,
          scale: canvasScale || 1,
        };
      },
      className: `${extraClassName} relative cursor-grab active:cursor-grabbing transition-shadow select-none rounded-md ${
        isDraggingThis
          ? 'ring-2 ring-yellow-400 bg-yellow-400/12 z-30'
          : isSelected
          ? 'ring-2 ring-yellow-400 bg-yellow-400/8 z-20'
          : 'hover:ring-1 hover:ring-dashed hover:ring-yellow-400/75'
      }`,
      title: 'Click to resize or drag to move anywhere on cover',
    };
  };

  const syncStampText = coverData.showSyncTimestamp
    ? `Synced ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC`
    : '';
  const verificationParts = [
    coverData.version?.trim() ? `Rev ${coverData.version.trim()}` : '',
    syncStampText,
    coverData.expiryNote?.trim() || '',
  ].filter(Boolean);
  const verificationLine = verificationParts.join(' · ');

  const qrBlock = (
    <div
      {...getDragProps('qrBlock', undefined, 'flex flex-col items-center flex-shrink-0 p-0.5')}
    >
      <div
        data-cover-slot="qrCard"
        className="p-[8px] rounded-[10px] border shadow-md flex flex-col items-center"
        style={{ backgroundColor: coverData.qrBgColor || '#ffffff', borderColor: '#cbd5e1' }}
      >
        {qrDataUrl ? (
          <img
            data-cover-slot="qrImg"
            src={qrDataUrl}
            alt="Drive Document QR Code"
            referrerPolicy="no-referrer"
            style={{ width: resolvedQrSize, height: resolvedQrSize }}
            className="object-contain rounded-[4px] pointer-events-none"
          />
        ) : (
          <div
            style={{ width: resolvedQrSize, height: resolvedQrSize }}
            className="bg-slate-100 rounded-[4px] flex flex-col items-center justify-center text-slate-400 p-[8px] text-center"
          >
            <QrCode className="w-8 h-8 mb-1" />
            <span className="text-[11px]">Preparing QR</span>
          </div>
        )}

        <span
          data-cover-slot="qrBadge"
          className="text-[11px] font-bold tracking-wider mt-[6px] uppercase text-center leading-none"
          style={{ color: '#0f172a' }}
        >
          Scan For Drive Copy
        </span>

        {!isPro && (
          <span
            data-cover-slot="qrWatermark"
            className="text-[8px] font-bold tracking-[0.14em] uppercase mt-[3px] px-[5px] py-[1px] rounded-[3px] text-center leading-none select-none"
            style={{
              color: '#64748b',
              backgroundColor: 'rgba(15, 23, 42, 0.06)',
              border: '1px solid rgba(100, 116, 139, 0.25)',
            }}
          >
            PaperLink Free
          </span>
        )}
      </div>

      {!isPro && onRequestUpgrade && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onRequestUpgrade(
              'Remove QR Card Watermark (Pro)',
              'Upgrade to PaperLink Pro ($2/year) to remove the mini PaperLink Free watermark from all QR cover cards and unlock unlimited Cover Studio documents.'
            );
          }}
          className="mt-1 text-[10px] font-bold text-amber-700 dark:text-yellow-400 hover:underline cursor-pointer print:hidden"
        >
          Remove watermark · Pro
        </button>
      )}

      <p
        data-cover-slot="qrCta"
        className="text-center mt-[6px] opacity-75 leading-[1.25]"
        style={{
          fontSize: `${autoMetrics.qrCtaFontSize}px`,
          maxWidth: Math.max(110, resolvedQrSize + 24),
        }}
      >
        {coverData.qrCallToAction || 'Scan with phone camera to view full soft copy on Google Drive.'}
      </p>

      <SelectionFrameChrome
        isSelected={selectedKey === 'qrBlock' && !!onUpdateCoverData}
        onResizeDown={(e) => startResizeDrag(e, 'qrBlock', resolvedQrSize)}
      />
    </div>
  );

  const metaBlock = (
    <div
      {...getDragProps(
        'metaBlock',
        {
          color: effectiveTextColor,
          fontSize: `${resolvedMetaFont}px`,
          width: autoMetrics.metaAreaWidthPct < 100
            ? `${autoMetrics.metaAreaWidthPct}%`
            : undefined,
        },
        'space-y-[7px] p-1'
      )}
    >
      <div data-cover-slot="metaBlock" className="space-y-[7px]">
        {coverData.preparedBy && (
          <div>
            <span
              data-cover-slot="metaPreparedLabel"
              className="uppercase font-bold tracking-wider opacity-60 block leading-tight"
              style={{ fontSize: `${Math.max(8, resolvedMetaFont - 2)}px` }}
            >
              Prepared By
            </span>
            <span data-cover-slot="metaPreparedVal" className="font-semibold leading-tight block">
              {coverData.preparedBy}
            </span>
          </div>
        )}

        {coverData.date && (
          <div>
            <span
              data-cover-slot="metaDateLabel"
              className="uppercase font-bold tracking-wider opacity-60 block leading-tight"
              style={{ fontSize: `${Math.max(8, resolvedMetaFont - 2)}px` }}
            >
              Date
            </span>
            <span data-cover-slot="metaDateVal" className="font-medium opacity-90 leading-tight block">
              {coverData.date}
            </span>
          </div>
        )}

        {verificationLine && (
          <div
            data-cover-slot="metaVerification"
            className="font-mono font-bold tracking-tight"
            style={{ color: coverData.accentColor, fontSize: `${Math.max(7.5, resolvedMetaFont - 3.5)}px` }}
          >
            {verificationLine}
          </div>
        )}

        {includeQr && (
          <div
            data-cover-slot="metaSoftCopy"
            className="pt-[3px] opacity-60 font-mono"
            style={{ fontSize: `${Math.max(7.5, resolvedMetaFont - 3)}px` }}
          >
            Official Soft Copy · Google Drive
          </div>
        )}
      </div>

      <SelectionFrameChrome isSelected={selectedKey === 'metaBlock' && !!onUpdateCoverData} />
    </div>
  );

  const signatureNode = coverData.signatureUrl ? (
    <div {...getDragProps('signature', undefined, 'inline-flex flex-col items-center p-1')}>
      <img
        data-cover-slot="signatureImg"
        src={coverData.signatureUrl}
        alt="Authorized signature"
        style={{ height: resolvedSigHeight, maxWidth: Math.round(resolvedSigHeight * 3.4) }}
        className="object-contain pointer-events-none"
      />
      <div
        data-cover-slot="signatureLine"
        className="w-[115px] border-t mt-[2px]"
        style={{ borderColor: effectiveTextColor, opacity: 0.85 }}
      />
      <div
        data-cover-slot="signatureLabel"
        className="w-[115px] pt-[2px] text-center text-[11px] font-semibold opacity-80 truncate"
        style={{ color: effectiveTextColor }}
      >
        {coverData.signatureLabel || coverData.preparedBy || 'Authorized Signature'}
      </div>
      <SelectionFrameChrome
        isSelected={selectedKey === 'signature' && !!onUpdateCoverData}
        onResizeDown={(e) => startResizeDrag(e, 'signature', resolvedSigHeight)}
      />
    </div>
  ) : null;

  const renderCustomBorderOverlay = () => {
    const style = coverData.borderStyle || 'none';
    if (style === 'none') return null;

    if (style === 'solid') {
      return (
        <div
          className="absolute inset-[14px] pointer-events-none z-20"
          style={{
            border: `${effectiveBorderWidth}px solid ${effectiveBorderColor}`,
            borderRadius: coverData.borderRadius ?? 6,
          }}
        />
      );
    }
    if (style === 'dashed') {
      return (
        <div
          className="absolute inset-[14px] pointer-events-none z-20"
          style={{
            border: `${effectiveBorderWidth}px dashed ${effectiveBorderColor}`,
            borderRadius: coverData.borderRadius ?? 6,
          }}
        />
      );
    }
    if (style === 'double') {
      return (
        <div
          className="absolute inset-[12px] pointer-events-none z-20"
          style={{
            border: `${effectiveBorderWidth}px solid ${effectiveBorderColor}`,
            borderRadius: coverData.borderRadius ?? 4,
          }}
        >
          <div
            className="absolute inset-[5px] pointer-events-none"
            style={{
              border: `1px solid ${coverData.accentColor}`,
              borderRadius: Math.max(0, (coverData.borderRadius ?? 4) - 2),
            }}
          />
        </div>
      );
    }
    if (style === 'corner-accents') {
      const b = `${effectiveBorderWidth + 1}px`;
      return (
        <div className="absolute inset-[16px] pointer-events-none z-20">
          <div className="absolute top-0 left-0 w-[26px] h-[26px]" style={{ borderTop: `${b} solid ${effectiveBorderColor}`, borderLeft: `${b} solid ${effectiveBorderColor}` }} />
          <div className="absolute top-0 right-0 w-[26px] h-[26px]" style={{ borderTop: `${b} solid ${effectiveBorderColor}`, borderRight: `${b} solid ${effectiveBorderColor}` }} />
          <div className="absolute bottom-0 left-0 w-[26px] h-[26px]" style={{ borderBottom: `${b} solid ${effectiveBorderColor}`, borderLeft: `${b} solid ${effectiveBorderColor}` }} />
          <div className="absolute bottom-0 right-0 w-[26px] h-[26px]" style={{ borderBottom: `${b} solid ${effectiveBorderColor}`, borderRight: `${b} solid ${effectiveBorderColor}` }} />
        </div>
      );
    }
    if (style === 'inset-frame') {
      return (
        <>
          <div
            className="absolute inset-[10px] pointer-events-none z-20"
            style={{ border: `${effectiveBorderWidth}px solid ${effectiveBorderColor}`, opacity: 0.9 }}
          />
          <div
            className="absolute inset-[20px] pointer-events-none z-20"
            style={{ border: `1px solid ${coverData.accentColor}`, opacity: 0.65 }}
          />
        </>
      );
    }
    return null;
  };

  function getStampWrapperPositionStyle(stamp: AppliedPdfStamp): React.CSSProperties {
    const safeWidth = `${Math.max(8, Math.min(50, stamp.scale || 18))}%`;
    if (stamp.customX !== undefined && stamp.customY !== undefined) {
      return {
        width: safeWidth,
        left: `${stamp.customX}%`,
        top: `${stamp.customY}%`,
        transform: 'translate(-50%, -50%)',
      };
    }
    switch (stamp.position) {
      case 'top-left':
        return { width: safeWidth, left: '5.5%', top: '5.5%' };
      case 'top-center':
        return { width: safeWidth, left: '50%', top: '5.5%', transform: 'translateX(-50%)' };
      case 'top-right':
        return { width: safeWidth, right: '5.5%', top: '5.5%' };
      case 'center':
        return { width: safeWidth, left: '50%', top: '50%', transform: 'translate(-50%, -50%)' };
      case 'bottom-left':
        return { width: safeWidth, left: '5.5%', bottom: '6.5%' };
      case 'bottom-center':
        return { width: safeWidth, left: '50%', bottom: '6.5%', transform: 'translateX(-50%)' };
      case 'bottom-right':
      default:
        return { width: safeWidth, right: '5.5%', bottom: '6.5%' };
    }
  }

  function renderAppliedStampsLayer(stamps: AppliedPdfStamp[], interactiveCoverStamps = false) {
    if (!stamps.length) return null;
    return (
      <div className="absolute inset-0 pointer-events-none overflow-hidden z-25">
        {stamps.map((stamp) => {
          const src =
            stamp.kind === 'image'
              ? stamp.imageUrl || ''
              : renderCustomTextStampDataUrl(
                  {
                    text: stamp.text,
                    subtext: stamp.subtext,
                    shape: stamp.shape,
                    color: stamp.color,
                  },
                  360
                );
          if (!src) return null;
          const stampSelKey: CoverSelectableKey = `stamp:${stamp.id}`;
          const isSel = selectedKey === stampSelKey;

          return (
            <div
              key={stamp.id}
              data-cover-slot={`stamp:${stamp.id}`}
              style={{
                ...getStampWrapperPositionStyle(stamp),
                touchAction: interactiveCoverStamps ? 'none' : 'auto',
              }}
              onPointerDown={
                interactiveCoverStamps && onUpdateCoverData
                  ? (e) => {
                      if (e.button !== 0) return;
                      e.preventDefault();
                      e.stopPropagation();
                      setSelectedKey(stampSelKey);
                      setDraggingKey(stampSelKey);
                      const sheet = document.getElementById('printable-cover-sheet');
                      const elRect = e.currentTarget.getBoundingClientRect();
                      const sheetRect = sheet?.getBoundingClientRect();
                      const origPctX =
                        stamp.customX ??
                        (sheetRect
                          ? ((elRect.left + elRect.width / 2 - sheetRect.left) / sheetRect.width) * 100
                          : 80);
                      const origPctY =
                        stamp.customY ??
                        (sheetRect
                          ? ((elRect.top + elRect.height / 2 - sheetRect.top) / sheetRect.height) * 100
                          : 80);
                      dragSessionRef.current = {
                        type: 'stamp',
                        stampId: stamp.id,
                        startClientX: e.clientX,
                        startClientY: e.clientY,
                        origPctX,
                        origPctY,
                        scale: canvasScale || 1,
                        paperH,
                      };
                    }
                  : undefined
              }
              className={`absolute ${
                interactiveCoverStamps && onUpdateCoverData
                  ? `pointer-events-auto cursor-grab active:cursor-grabbing rounded transition-shadow ${
                      isSel ? 'ring-2 ring-yellow-400 bg-yellow-400/10' : 'hover:ring-1 hover:ring-dashed hover:ring-yellow-400/80'
                    }`
                  : 'pointer-events-none'
              }`}
              title={interactiveCoverStamps ? 'Click to resize/rotate or drag to move stamp' : undefined}
            >
              <img
                src={src}
                alt={stamp.name}
                className="w-full h-auto max-h-[45%] object-contain select-none pointer-events-none"
                style={{
                  opacity: Math.min(1, Math.max(0.1, stamp.opacity ?? 0.88)),
                  transform: `rotate(${stamp.rotationDeg || 0}deg)`,
                  transformOrigin: 'center center',
                }}
              />
              {interactiveCoverStamps && (
                <SelectionFrameChrome
                  isSelected={isSel && !!onUpdateCoverData}
                  onResizeDown={(e) => startResizeDrag(e, stampSelKey, stamp.scale || 18)}
                />
              )}
            </div>
          );
        })}
      </div>
    );
  }

  const summaryParsedLines = parseSummaryLines(coverData.summary || '');
  const summaryLineHeightVal = autoMetrics.summaryLineHeight;

  const renderSignatureKey = computeCoverRenderSignature(coverData, theme);

  const renderCoverPage = (withId = true) => (
    <div
      id={withId ? 'printable-cover-sheet' : undefined}
      data-cover-signature={withId ? renderSignatureKey : undefined}
      onPointerDown={() => setSelectedKey(null)}
      onDragOver={(e) => {
        if (onUpdateCoverData && e.dataTransfer?.types?.includes('Files')) {
          e.preventDefault();
        }
      }}
      onDrop={(e) => {
        if (!onUpdateCoverData) return;
        const file = e.dataTransfer?.files?.[0];
        if (!file || !file.type.startsWith('image/')) return;
        e.preventDefault();
        const reader = new FileReader();
        reader.onload = (ev) => {
          const url = String(ev.target?.result || '');
          if (url) {
            onUpdateCoverData((prev) => ({
              ...prev,
              logoUrl: url,
              logoPosition: prev.logoPosition || 'top-left',
            }));
          }
        };
        reader.readAsDataURL(file);
      }}
      className="rounded-xl shadow-2xl border border-zinc-300 dark:border-zinc-800 relative overflow-hidden flex flex-col justify-between select-none"
      style={{
        ...fontCssStyle,
        width: PAPER_W,
        height: paperH,
        backgroundColor: theme.backgroundColor,
        color: isDarkModeTheme ? '#f8fafc' : '#0f172a',
      }}
    >
      {/* Background Watermark / Art Image */}
      {coverData.backgroundImageUrl && (
        <div
          className="absolute inset-0 pointer-events-none bg-cover bg-center z-0"
          style={{
            backgroundImage: `url(${coverData.backgroundImageUrl})`,
            opacity: coverData.backgroundImageOpacity ?? 0.35,
          }}
        />
      )}

      {/* Architectural SVG Layer shared 1:1 with PDF export */}
      <CoverTemplateChrome
        layoutStyle={theme.layoutStyle}
        paperH={paperH}
        primaryColor={coverData.primaryColor}
        accentColor={coverData.accentColor}
        backgroundColor={theme.backgroundColor}
        isDark={theme.isDark}
        bannerHeightPx={autoMetrics.bannerHeightPx}
        markForExport={withId}
      />

      {/* Interactive Hero / Banner Photo Card Slot */}
      {geom.heroRect && coverData.imageUrl && !coverData.backgroundImageUrl && (
        <div
          data-cover-slot="bannerImage"
          onPointerDown={(e) => {
            if (!onUpdateCoverData) return;
            e.stopPropagation();
            setSelectedKey('bannerImage');
          }}
          style={{
            left: geom.heroRect.x,
            top: geom.heroRect.y,
            width: geom.heroRect.width,
            height: geom.heroRect.height,
            borderRadius: geom.heroRect.radius,
          }}
          className={`absolute overflow-hidden z-10 ${
            onUpdateCoverData ? 'cursor-pointer' : 'pointer-events-none'
          } ${
            selectedKey === 'bannerImage'
              ? 'ring-2 ring-yellow-400'
              : onUpdateCoverData
              ? 'hover:ring-1 hover:ring-dashed hover:ring-yellow-400/80'
              : ''
          }`}
          title={onUpdateCoverData ? 'Click cover picture to adjust height or opacity' : undefined}
        >
          <img
            src={coverData.imageUrl}
            alt="Cover Banner"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
            style={{ opacity: geom.normalized === 'duplex-horizon' ? 0.25 : 0.9 }}
          />
          {geom.normalized !== 'duplex-horizon' && (
            <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/25 pointer-events-none" />
          )}
          <SelectionFrameChrome
            isSelected={selectedKey === 'bannerImage' && !!onUpdateCoverData}
            onResizeDown={(e) => startResizeDrag(e, 'bannerImage', geom.heroRect!.height)}
          />
        </div>
      )}

      {/* Template Specific Header Chrome Text Overlays (Non-inline Header Templates) */}
      {geom.normalized === 'executive-dossier' && (coverData.documentId || coverData.organization) && (
        <div
          className="absolute inset-x-[28px] top-[18px] flex items-center justify-between text-white text-[11px] font-semibold tracking-wider z-20 pointer-events-none"
        >
          <span data-cover-slot="bannerDocId" className="font-mono opacity-90">
            {coverData.documentId || ''}
          </span>
          <span data-cover-slot="bannerOrg" className="uppercase tracking-wider">
            {coverData.organization || ''}
          </span>
        </div>
      )}

      {geom.normalized === 'framed-hero-card' && (coverData.documentId || coverData.organization) && (
        <div
          className="absolute inset-x-[58px] top-[52px] flex items-center justify-between text-white text-[10.5px] font-semibold tracking-wider z-20 pointer-events-none"
        >
          <span data-cover-slot="bannerDocId" className="font-mono bg-black/50 px-2 py-0.5 rounded">
            {coverData.documentId || ''}
          </span>
          <span data-cover-slot="bannerOrg" className="uppercase bg-black/50 px-2 py-0.5 rounded">
            {coverData.organization || ''}
          </span>
        </div>
      )}

      {geom.normalized === 'magazine-masthead' && (
        <div className="absolute inset-x-[44px] top-[44px] flex items-center justify-between text-[11px] font-bold uppercase tracking-wider z-20 pointer-events-none">
          <span data-cover-slot="mastheadOrg" className="truncate max-w-[140px]" style={{ color: effectiveTextColor }}>
            {coverData.organization || 'EDITION'}
          </span>
          <span data-cover-slot="mastheadBadge" className="text-white text-[8.5px] font-extrabold tracking-widest px-2 py-0.5">
            {coverData.documentId || 'OFFICIAL ISSUE'}
          </span>
          <span data-cover-slot="mastheadDate" className="truncate max-w-[140px] text-right font-mono" style={{ color: effectiveTextColor }}>
            {coverData.date || ''}
          </span>
        </div>
      )}

      {geom.normalized === 'cad-blueprint' && (
        <div className="absolute top-[30px] inset-x-[32px] grid grid-cols-3 text-[9.5px] font-mono z-20 pointer-events-none">
          <div className="truncate pr-2">
            <span data-cover-slot="cadOrgLabel" className="opacity-55 block text-[11px]">PROJECT / ORG</span>
            <span data-cover-slot="cadOrg" className="font-bold block" style={{ color: coverData.primaryColor }}>
              {coverData.organization || 'SPECIFICATION'}
            </span>
          </div>
          <div className="truncate px-2">
            <span data-cover-slot="cadDocLabel" className="opacity-55 block text-[11px]">DOC REF NO.</span>
            <span data-cover-slot="cadDocId" className="font-bold block" style={{ color: coverData.accentColor }}>
              {coverData.documentId || 'DOC-001'}
            </span>
          </div>
          <div className="truncate pl-2 text-right">
            <span data-cover-slot="cadDateLabel" className="opacity-55 block text-[11px]">ISSUE DATE</span>
            <span data-cover-slot="cadDate" className="font-bold block" style={{ color: coverData.primaryColor }}>
              {coverData.date || 'CURRENT'}
            </span>
          </div>
        </div>
      )}

      {/* User Custom Border Overlay */}
      {renderCustomBorderOverlay()}

      {/* Main Content Stage */}
      <div
        className="flex-1 flex flex-col justify-between z-15 relative min-h-0"
        style={{
          paddingTop: geom.padTop,
          paddingBottom: geom.padBottom,
          paddingLeft: geom.padLeft,
          paddingRight: geom.padRight,
        }}
      >
        <div className={isCentered ? 'flex-1 flex flex-col justify-center' : ''}>
          {/* Draggable & Resizable Logo */}
          {coverData.logoUrl && coverData.logoPosition !== 'qr-center' && (
            <div
              {...getDragProps(
                'logo',
                undefined,
                `mb-[16px] flex p-1 ${
                  autoMetrics.logoPosition === 'top-center'
                    ? 'justify-center'
                    : autoMetrics.logoPosition === 'top-right'
                    ? 'justify-end'
                    : 'justify-start'
                }`
              )}
            >
              <img
                data-cover-slot="logo"
                src={coverData.logoUrl}
                alt="Organization logo"
                referrerPolicy="no-referrer"
                style={{ height: resolvedLogoHeight, maxWidth: resolvedLogoMaxW }}
                className="object-contain pointer-events-none"
              />
              <SelectionFrameChrome
                isSelected={selectedKey === 'logo' && !!onUpdateCoverData}
                onResizeDown={(e) => startResizeDrag(e, 'logo', resolvedLogoHeight)}
              />
            </div>
          )}

          {/* Draggable Inline Header Meta */}
          {geom.showInlineHeaderMeta && (coverData.documentId || coverData.organization) && (
            <div
              data-cover-slot="headerMeta"
              {...getDragProps(
                'headerMeta',
                { fontSize: `${resolvedHeaderFont}px` },
                `flex items-center mb-[18px] pb-[8px] border-b p-1 ${
                  isCentered ? 'justify-center gap-[16px]' : 'justify-between'
                }`
              )}
              style={{
                ...getDragProps('headerMeta', { fontSize: `${resolvedHeaderFont}px` }).style,
                borderColor: isDuplexHorizon
                  ? 'rgba(255,255,255,0.28)'
                  : isDarkModeTheme
                  ? 'rgba(255,255,255,0.18)'
                  : 'rgba(148,163,184,0.4)',
              }}
            >
              {coverData.documentId ? (
                <span
                  data-cover-slot="headerDocId"
                  className="font-mono font-semibold"
                  style={{ color: isDuplexHorizon ? '#a7f3d0' : coverData.accentColor }}
                >
                  {coverData.documentId}
                </span>
              ) : (
                !isCentered && <span />
              )}
              {coverData.organization && (
                <span
                  data-cover-slot="headerOrg"
                  className="font-bold uppercase tracking-wider"
                  style={{ color: isDuplexHorizon ? '#ffffff' : undefined }}
                >
                  {coverData.organization}
                </span>
              )}
              <SelectionFrameChrome isSelected={selectedKey === 'headerMeta' && !!onUpdateCoverData} />
            </div>
          )}

          {/* Draggable & Resizable Title & Subtitle Block */}
          <div
            {...getDragProps(
              'titleBlock',
              {
                width:
                  autoMetrics.titleAreaWidthPct < 100
                    ? `${autoMetrics.titleAreaWidthPct}%`
                    : '100%',
                marginLeft: isCentered ? 'auto' : undefined,
                marginRight: isCentered ? 'auto' : undefined,
              },
              `mt-[8px] flex flex-col gap-[10px] p-1 ${isCentered ? 'text-center items-center' : ''}`
            )}
          >
            <p
              data-cover-slot="title"
              className="leading-[1.2] tracking-tight break-words w-full"
              style={{
                fontSize: `${autoMetrics.titleFontSize}px`,
                color: effectiveTitleColor,
                fontWeight: coverData.titleBold === false ? 500 : 800,
                fontStyle: coverData.titleItalic ? 'italic' : 'normal',
                textDecoration: coverData.titleUnderline ? 'underline' : 'none',
                textUnderlineOffset: '4px',
              }}
            >
              {coverData.title || currentDoc?.extractedTitle || currentDoc?.name || 'Document Title'}
            </p>

            {coverData.subtitle && (
              <p
                data-cover-slot="subtitle"
                className="leading-[1.35] opacity-90 break-words w-full"
                style={{
                  fontSize: `${autoMetrics.subtitleFontSize}px`,
                  color: effectiveSubtitleColor,
                  fontWeight: coverData.subtitleBold ? 700 : 500,
                  fontStyle: coverData.subtitleItalic ? 'italic' : 'normal',
                  textDecoration: coverData.subtitleUnderline ? 'underline' : 'none',
                  textUnderlineOffset: '3px',
                }}
              >
                {coverData.subtitle}
              </p>
            )}

            <div
              data-cover-slot="accentBar"
              className={`w-[52px] h-[4px] rounded-full my-[2px] ${isCentered ? 'mx-auto' : ''}`}
              style={{ backgroundColor: coverData.accentColor }}
            />

            <SelectionFrameChrome
              isSelected={selectedKey === 'titleBlock' && !!onUpdateCoverData}
              onResizeDown={(e) => startResizeDrag(e, 'titleBlock', autoMetrics.titleFontSize)}
            />
          </div>

          {/* Draggable & Resizable Multiline / Bulleted Summary Description */}
          {coverData.summary && (
            <div
              {...getDragProps(
                'summary',
                {
                  fontSize: `${autoMetrics.summaryFontSize}px`,
                  lineHeight: summaryLineHeightVal,
                  color: effectiveTextColor,
                  fontWeight: coverData.summaryBold ? 700 : 400,
                  fontStyle: coverData.summaryItalic ? 'italic' : 'normal',
                  textDecoration: coverData.summaryUnderline ? 'underline' : 'none',
                  textUnderlineOffset: '2px',
                  width:
                    autoMetrics.summaryAreaWidthPct < 100
                      ? `${autoMetrics.summaryAreaWidthPct}%`
                      : '100%',
                  marginLeft: isCentered ? 'auto' : undefined,
                  marginRight: isCentered ? 'auto' : undefined,
                  marginTop: isDuplexHorizon ? autoMetrics.duplexSummaryTopMargin : 12,
                },
                `space-y-[3px] p-1 ${isCentered ? 'text-center' : ''}`
              )}
            >
              <div data-cover-slot="summary" className="space-y-[3px]">
                {summaryParsedLines.map((item, idx) => {
                  if (item.kind === 'blank') {
                    return <div key={idx} className="h-[6px]" />;
                  }
                  if (item.kind === 'bullet' || item.kind === 'numbered') {
                    return (
                      <div
                        key={idx}
                        className={`flex items-start gap-[6px] ${isCentered ? 'justify-center' : ''}`}
                        style={{ paddingLeft: isCentered ? 0 : item.indentLevel * 12 }}
                      >
                        <span className="font-bold shrink-0" style={{ color: coverData.accentColor }}>
                          {item.marker}
                        </span>
                        <span className="whitespace-pre-wrap break-words text-left">{item.text}</span>
                      </div>
                    );
                  }
                  return (
                    <p
                      key={idx}
                      className="whitespace-pre-wrap break-words"
                      style={{ paddingLeft: isCentered ? 0 : item.indentLevel * 12 }}
                    >
                      {item.text}
                    </p>
                  );
                })}
              </div>

              <SelectionFrameChrome
                isSelected={selectedKey === 'summary' && !!onUpdateCoverData}
                onResizeDown={(e) => startResizeDrag(e, 'summary', coverData.summaryAreaWidthPct ?? 100)}
              />
            </div>
          )}
        </div>

        {/* Bottom Footer arranged cleanly based on includeQr, signatureUrl & qrPosition */}
        {!includeQr ? (
          <div
            data-cover-slot="footerDivider"
            className={`pt-[16px] border-t border-slate-200/60 flex ${
              isCentered
                ? 'flex-col items-center text-center gap-[10px]'
                : 'items-end justify-between gap-[16px]'
            }`}
          >
            {metaBlock}
            {signatureNode}
          </div>
        ) : coverData.qrPosition === 'bottom-center' ? (
          <div
            data-cover-slot="footerDivider"
            className="pt-[16px] border-t border-slate-200/60 flex flex-col items-center gap-[8px] text-center"
          >
            {signatureNode && <div className="mb-1">{signatureNode}</div>}
            {qrBlock}
            {(coverData.preparedBy || coverData.date || verificationLine) && (
              <div
                {...getDragProps('metaBlock', { color: effectiveTextColor }, 'flex flex-col items-center gap-1 p-1')}
              >
                <div data-cover-slot="metaInlineCenter" className="flex flex-col items-center gap-1">
                  {(coverData.preparedBy || coverData.date) && (
                    <div
                      data-cover-slot="metaInlineRow"
                      className="flex items-center gap-[14px]"
                      style={{ fontSize: `${Math.max(9, resolvedMetaFont - 1)}px` }}
                    >
                      {coverData.preparedBy && <span>{coverData.preparedBy}</span>}
                      {coverData.preparedBy && coverData.date && <span aria-hidden="true">·</span>}
                      {coverData.date && <span>{coverData.date}</span>}
                    </div>
                  )}
                  {verificationLine && (
                    <div
                      data-cover-slot="metaInlineVerif"
                      className="text-[8.5px] font-mono font-bold"
                      style={{ color: coverData.accentColor }}
                    >
                      {verificationLine}
                    </div>
                  )}
                </div>
                <SelectionFrameChrome isSelected={selectedKey === 'metaBlock' && !!onUpdateCoverData} />
              </div>
            )}
          </div>
        ) : coverData.qrPosition === 'bottom-left' ? (
          <div
            data-cover-slot="footerDivider"
            className="pt-[16px] border-t border-slate-200/60 flex items-end justify-between gap-[16px]"
          >
            {qrBlock}
            <div className="flex flex-col items-end gap-[10px] text-right">
              {signatureNode}
              {metaBlock}
            </div>
          </div>
        ) : (
          <div
            data-cover-slot="footerDivider"
            className="pt-[16px] border-t border-slate-200/60 flex items-end justify-between gap-[16px]"
          >
            <div className="flex flex-col items-start gap-[10px]">
              {metaBlock}
              {signatureNode}
            </div>
            {qrBlock}
          </div>
        )}
      </div>

      {/* Applied custom stamps targeting Cover Page */}
      {renderAppliedStampsLayer(
        (coverData.appliedStamps || []).filter(
          (st) => st.pageScope === 'cover-only' || st.pageScope === 'all-including-cover'
        ),
        withId
      )}
    </div>
  );

  const renderDocumentPage = (pageIndex: number) => {
    const origIndex = pageIndex - 1;
    const previewImg = currentDoc?.renderedPagePreviews?.[origIndex];

    const attachedPageStamps = (coverData.appliedStamps || []).filter(
      (st) =>
        st.pageScope === 'all-attached' ||
        st.pageScope === 'all-including-cover' ||
        (st.pageScope === 'first-attached' && origIndex === 0)
    );

    const watermarkOverlay = coverData.watermarkText?.trim() ? (
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none flex items-center justify-center overflow-hidden"
      >
        <span
          className="font-black uppercase tracking-widest text-slate-600 select-none text-center px-6"
          style={{
            fontSize: 34,
            opacity: coverData.watermarkOpacity ?? 0.14,
            transform: 'rotate(-42deg)',
          }}
        >
          {coverData.watermarkText}
        </span>
      </div>
    ) : null;

    const docScalePercent = Math.max(50, Math.min(125, coverData.documentPageScale ?? 100));
    const docScale = docScalePercent / 100;

    if (previewImg) {
      return (
        <div
          className="bg-white rounded-xl shadow-2xl border border-zinc-300 dark:border-zinc-800 overflow-hidden relative flex items-center justify-center"
          style={{ width: PAPER_W, height: paperH }}
        >
          <div
            className="w-full h-full flex items-center justify-center transition-transform duration-150"
            style={{ transform: `scale(${docScale})`, transformOrigin: 'center center' }}
          >
            <img
              src={previewImg}
              alt={`Page ${pageIndex + 1}`}
              referrerPolicy="no-referrer"
              className="w-full h-full object-contain"
            />
          </div>
          {watermarkOverlay}
          {renderAppliedStampsLayer(attachedPageStamps, false)}
          {coverData.stampPageNumbers && (
            <div className="absolute bottom-3 right-4 px-2 py-0.5 rounded bg-black/75 text-white font-mono text-[11px] tabular-nums">
              Page {pageIndex + 1} of {totalExportPages}
            </div>
          )}
        </div>
      );
    }

    return (
      <div
        className="bg-white text-slate-900 rounded-xl shadow-2xl border border-zinc-300 dark:border-zinc-800 overflow-hidden relative"
        style={{ width: PAPER_W, height: paperH }}
      >
        <div
          className="w-full h-full p-[40px] flex flex-col justify-between transition-transform duration-150"
          style={{ transform: `scale(${docScale})`, transformOrigin: 'center center' }}
        >
          <div>
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 text-[12px] text-slate-500 font-mono">
              <span className="truncate max-w-[200px]">{currentDoc?.name || 'Document'}</span>
              <span className="tabular-nums">Page {pageIndex + 1}</span>
            </div>

            <div className="mt-8 space-y-4">
              <h3 className="text-[18px] font-bold text-slate-900">
                {origIndex === 0 ? 'Document Content' : `Section ${origIndex + 1}`}
              </h3>

              {currentDoc?.extractedText ? (
                <p className="text-[12px] text-slate-700 leading-relaxed whitespace-pre-wrap">{currentDoc.extractedText}</p>
              ) : (
                <p className="text-[12px] text-slate-500 italic">
                  Original content from {currentDoc?.name}.
                  {includeQr ? ' The QR code on Page 1 opens the complete document on Google Drive.' : ''}
                </p>
              )}

              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-1.5 mt-6 text-[12px] text-slate-600">
                <div>
                  File: <span className="font-semibold text-slate-800">{currentDoc?.name}</span>
                </div>
                <div>
                  Format: <span className="font-semibold uppercase text-slate-800">{currentDoc?.extension}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="border-t border-slate-200 pt-3 flex items-center justify-between text-[12px] text-slate-400 font-mono tabular-nums">
            <span>{coverData.organization || 'Document'}</span>
            {coverData.stampPageNumbers && (
              <span>
                Page {pageIndex + 1} of {totalExportPages}
              </span>
            )}
          </div>
        </div>
        {watermarkOverlay}
        {renderAppliedStampsLayer(attachedPageStamps, false)}
      </div>
    );
  };

  // Selected Object Quick Inspector Dock with contextual sliders
  const renderSelectedObjectInspector = () => {
    if (!onUpdateCoverData || !selectedKey || activePageIndex !== 0) {
      return null;
    }

    const isStamp = selectedKey.startsWith('stamp:');
    const stampId = isStamp ? selectedKey.slice(6) : null;
    const selectedStamp = stampId
      ? (coverData.appliedStamps || []).find((s) => s.id === stampId)
      : undefined;

    if (isStamp && !selectedStamp) return null;

    const label = selectedStamp
      ? `Stamp: ${selectedStamp.name}`
      : OBJECT_LABELS[selectedKey] || 'Object';

    const draggableOffsetKey: CoverDraggableKey | null =
      !isStamp && selectedKey !== 'bannerImage' ? (selectedKey as CoverDraggableKey) : null;
    const hasOffset =
      draggableOffsetKey &&
      coverData.elementOffsets?.[draggableOffsetKey] &&
      (coverData.elementOffsets[draggableOffsetKey]!.x !== 0 ||
        coverData.elementOffsets[draggableOffsetKey]!.y !== 0);

    return (
      <motion.div
        key={selectedKey}
        initial={{ opacity: 0, y: 8, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 8, scale: 0.98 }}
        transition={{ duration: 0.16, ease: 'easeOut' }}
        className="mt-2 p-2.5 rounded-xl bg-zinc-950/95 text-white border border-yellow-400/55 shadow-lg space-y-2 shrink-0"
      >
        <div className="flex items-center justify-between gap-2 text-[11px]">
          <span className="inline-flex items-center gap-1.5 font-bold text-yellow-300 truncate">
            <Sliders className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{label}</span>
          </span>
          <div className="flex items-center gap-1.5 shrink-0">
            {hasOffset && draggableOffsetKey && (
              <button
                type="button"
                onClick={() =>
                  onUpdateCoverData((prev) => {
                    const nextOffsets = { ...(prev.elementOffsets || {}) };
                    delete nextOffsets[draggableOffsetKey];
                    return { ...prev, elementOffsets: nextOffsets };
                  })
                }
                className="px-1.5 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700 text-[11px] font-semibold text-zinc-200 inline-flex items-center gap-1 cursor-pointer"
                title="Reset object position"
              >
                <RotateCcw className="w-2.5 h-2.5" />
                <span>Reset Pos</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setSelectedKey(null)}
              className="p-0.5 rounded text-zinc-400 hover:text-white hover:bg-white/10 cursor-pointer"
              aria-label="Close object controls"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Context-Aware Sliders per Selected Object */}
        {selectedKey === 'logo' && (
          <div className="space-y-2 text-[11px]">
            <div className="flex items-center gap-2.5">
              <span className="text-zinc-300 w-20 shrink-0">Logo Size</span>
              <input
                type="range"
                min={20}
                max={120}
                value={resolvedLogoHeight}
                onChange={(e) =>
                  onUpdateCoverData((prev) => ({ ...prev, logoScalePx: Number(e.target.value) }))
                }
                className="flex-1 accent-yellow-400 cursor-pointer"
              />
              <span className="font-mono text-yellow-300 w-10 text-right tabular-nums">
                {resolvedLogoHeight}px
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-zinc-400">Align</span>
              <div className="inline-flex rounded-lg bg-zinc-900 border border-zinc-800 p-0.5 gap-0.5">
                {[
                  { id: 'top-left' as const, icon: AlignLeft },
                  { id: 'top-center' as const, icon: AlignCenter },
                  { id: 'top-right' as const, icon: AlignRight },
                ].map((opt) => {
                  const Icon = opt.icon;
                  const active = (coverData.logoPosition || 'top-left') === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onUpdateCoverData((prev) => ({ ...prev, logoPosition: opt.id }))}
                      className={`p-1 rounded cursor-pointer ${
                        active ? 'bg-yellow-400 text-black' : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      <Icon className="w-3 h-3" />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {selectedKey === 'bannerImage' && (
          <div className="space-y-1.5 text-[11px]">
            <div className="flex items-center gap-2.5">
              <span className="text-zinc-300 w-24 shrink-0">Picture Height</span>
              <input
                type="range"
                min={90}
                max={340}
                value={geom.heroRect?.height ?? 168}
                onChange={(e) =>
                  onUpdateCoverData((prev) => ({ ...prev, bannerHeightPx: Number(e.target.value) }))
                }
                className="flex-1 accent-yellow-400 cursor-pointer"
              />
              <span className="font-mono text-yellow-300 w-11 text-right tabular-nums">
                {geom.heroRect?.height ?? 168}px
              </span>
            </div>
            <div className="flex items-center gap-2.5">
              <span className="text-zinc-300 w-24 shrink-0">Bg Opacity</span>
              <input
                type="range"
                min={10}
                max={100}
                value={Math.round((coverData.backgroundImageOpacity ?? 0.35) * 100)}
                onChange={(e) =>
                  onUpdateCoverData((prev) => ({
                    ...prev,
                    backgroundImageOpacity: Number(e.target.value) / 100,
                  }))
                }
                className="flex-1 accent-yellow-400 cursor-pointer"
              />
              <span className="font-mono text-yellow-300 w-11 text-right tabular-nums">
                {Math.round((coverData.backgroundImageOpacity ?? 0.35) * 100)}%
              </span>
            </div>
          </div>
        )}

        {selectedKey === 'titleBlock' && (
          <div className="space-y-1.5 text-[11px]">
            <div className="flex items-center gap-2">
              <span className="text-zinc-300 w-24 shrink-0">Title Size</span>
              <input
                type="range"
                min={16}
                max={54}
                value={coverData.titleFontSize ?? 30}
                onChange={(e) =>
                  onUpdateCoverData((prev) => ({ ...prev, titleFontSize: Number(e.target.value) }))
                }
                className="flex-1 accent-yellow-400 cursor-pointer"
              />
              <span className="font-mono text-yellow-300 w-10 text-right tabular-nums">
                {coverData.titleFontSize ?? 30}px
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-zinc-300 w-24 shrink-0">Subtitle Size</span>
              <input
                type="range"
                min={10}
                max={26}
                value={coverData.subtitleFontSize ?? 14}
                onChange={(e) =>
                  onUpdateCoverData((prev) => ({ ...prev, subtitleFontSize: Number(e.target.value) }))
                }
                className="flex-1 accent-yellow-400 cursor-pointer"
              />
              <span className="font-mono text-yellow-300 w-10 text-right tabular-nums">
                {coverData.subtitleFontSize ?? 14}px
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-zinc-300 w-24 shrink-0">Text Area Width</span>
              <input
                type="range"
                min={45}
                max={100}
                value={coverData.titleAreaWidthPct ?? 100}
                onChange={(e) =>
                  onUpdateCoverData((prev) => ({ ...prev, titleAreaWidthPct: Number(e.target.value) }))
                }
                className="flex-1 accent-yellow-400 cursor-pointer"
              />
              <span className="font-mono text-yellow-300 w-10 text-right tabular-nums">
                {coverData.titleAreaWidthPct ?? 100}%
              </span>
            </div>
            <div className="flex items-center justify-end gap-1 pt-0.5">
              <button
                type="button"
                onClick={() =>
                  onUpdateCoverData((prev) => ({ ...prev, titleBold: prev.titleBold === false }))
                }
                className={`p-1 rounded cursor-pointer ${
                  coverData.titleBold !== false ? 'bg-yellow-400 text-black' : 'bg-zinc-800 text-zinc-300'
                }`}
                title="Bold Title"
              >
                <Bold className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() =>
                  onUpdateCoverData((prev) => ({ ...prev, titleItalic: !prev.titleItalic }))
                }
                className={`p-1 rounded cursor-pointer ${
                  coverData.titleItalic ? 'bg-yellow-400 text-black' : 'bg-zinc-800 text-zinc-300'
                }`}
                title="Italic Title"
              >
                <Italic className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() =>
                  onUpdateCoverData((prev) => ({ ...prev, titleUnderline: !prev.titleUnderline }))
                }
                className={`p-1 rounded cursor-pointer ${
                  coverData.titleUnderline ? 'bg-yellow-400 text-black' : 'bg-zinc-800 text-zinc-300'
                }`}
                title="Underline Title"
              >
                <Underline className="w-3 h-3" />
              </button>
            </div>
          </div>
        )}

        {selectedKey === 'summary' && (
          <div className="space-y-1.5 text-[11px]">
            <div className="flex items-center gap-2">
              <span className="text-zinc-300 w-24 shrink-0">Text Size</span>
              <input
                type="range"
                min={8}
                max={22}
                value={coverData.summaryFontSize ?? 12}
                onChange={(e) =>
                  onUpdateCoverData((prev) => ({ ...prev, summaryFontSize: Number(e.target.value) }))
                }
                className="flex-1 accent-yellow-400 cursor-pointer"
              />
              <span className="font-mono text-yellow-300 w-10 text-right tabular-nums">
                {coverData.summaryFontSize ?? 12}px
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-zinc-300 w-24 shrink-0">Text Area Width</span>
              <input
                type="range"
                min={45}
                max={100}
                value={coverData.summaryAreaWidthPct ?? 100}
                onChange={(e) =>
                  onUpdateCoverData((prev) => ({ ...prev, summaryAreaWidthPct: Number(e.target.value) }))
                }
                className="flex-1 accent-yellow-400 cursor-pointer"
              />
              <span className="font-mono text-yellow-300 w-10 text-right tabular-nums">
                {coverData.summaryAreaWidthPct ?? 100}%
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-zinc-300 w-24 shrink-0">Line Spacing</span>
              <input
                type="range"
                min={1.15}
                max={2.0}
                step={0.05}
                value={summaryLineHeightVal}
                onChange={(e) =>
                  onUpdateCoverData((prev) => ({ ...prev, summaryLineHeight: Number(e.target.value) }))
                }
                className="flex-1 accent-yellow-400 cursor-pointer"
              />
              <span className="font-mono text-yellow-300 w-10 text-right tabular-nums">
                {summaryLineHeightVal.toFixed(2)}
              </span>
            </div>
          </div>
        )}

        {selectedKey === 'headerMeta' && (
          <div className="flex items-center gap-2.5 text-[11px]">
            <span className="text-zinc-300 w-24 shrink-0">Header Size</span>
            <input
              type="range"
              min={8}
              max={18}
              value={resolvedHeaderFont}
              onChange={(e) =>
                onUpdateCoverData((prev) => ({ ...prev, headerMetaFontSize: Number(e.target.value) }))
              }
              className="flex-1 accent-yellow-400 cursor-pointer"
            />
            <span className="font-mono text-yellow-300 w-10 text-right tabular-nums">
              {resolvedHeaderFont}px
            </span>
          </div>
        )}

        {selectedKey === 'metaBlock' && (
          <div className="space-y-1.5 text-[11px]">
            <div className="flex items-center gap-2">
              <span className="text-zinc-300 w-24 shrink-0">Text Size</span>
              <input
                type="range"
                min={9}
                max={18}
                value={resolvedMetaFont}
                onChange={(e) =>
                  onUpdateCoverData((prev) => ({ ...prev, metaFontSize: Number(e.target.value) }))
                }
                className="flex-1 accent-yellow-400 cursor-pointer"
              />
              <span className="font-mono text-yellow-300 w-10 text-right tabular-nums">
                {resolvedMetaFont}px
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-zinc-300 w-24 shrink-0">Text Area Width</span>
              <input
                type="range"
                min={40}
                max={100}
                value={coverData.metaAreaWidthPct ?? 100}
                onChange={(e) =>
                  onUpdateCoverData((prev) => ({ ...prev, metaAreaWidthPct: Number(e.target.value) }))
                }
                className="flex-1 accent-yellow-400 cursor-pointer"
              />
              <span className="font-mono text-yellow-300 w-10 text-right tabular-nums">
                {coverData.metaAreaWidthPct ?? 100}%
              </span>
            </div>
          </div>
        )}

        {selectedKey === 'qrBlock' && (
          <div className="space-y-1.5 text-[11px]">
            <div className="flex items-center gap-2">
              <span className="text-zinc-300 w-24 shrink-0">QR Size</span>
              <input
                type="range"
                min={64}
                max={168}
                value={resolvedQrSize}
                onChange={(e) =>
                  onUpdateCoverData((prev) => ({ ...prev, qrSizePx: Number(e.target.value) }))
                }
                className="flex-1 accent-yellow-400 cursor-pointer"
              />
              <span className="font-mono text-yellow-300 w-11 text-right tabular-nums">
                {resolvedQrSize}px
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-zinc-300 w-24 shrink-0">Caption Size</span>
              <input
                type="range"
                min={7}
                max={14}
                value={coverData.qrCtaFontSize ?? 9}
                onChange={(e) =>
                  onUpdateCoverData((prev) => ({ ...prev, qrCtaFontSize: Number(e.target.value) }))
                }
                className="flex-1 accent-yellow-400 cursor-pointer"
              />
              <span className="font-mono text-yellow-300 w-11 text-right tabular-nums">
                {coverData.qrCtaFontSize ?? 9}px
              </span>
            </div>
          </div>
        )}

        {selectedKey === 'signature' && (
          <div className="flex items-center gap-2.5 text-[11px]">
            <span className="text-zinc-300 w-24 shrink-0">Signature Size</span>
            <input
              type="range"
              min={20}
              max={96}
              value={resolvedSigHeight}
              onChange={(e) =>
                onUpdateCoverData((prev) => ({ ...prev, signatureScalePx: Number(e.target.value) }))
              }
              className="flex-1 accent-yellow-400 cursor-pointer"
            />
            <span className="font-mono text-yellow-300 w-10 text-right tabular-nums">
              {resolvedSigHeight}px
            </span>
          </div>
        )}

        {selectedStamp && (
          <div className="space-y-1.5 text-[11px]">
            <div className="flex items-center gap-2">
              <span className="text-zinc-300 w-20 shrink-0">Stamp Size</span>
              <input
                type="range"
                min={8}
                max={50}
                value={selectedStamp.scale || 18}
                onChange={(e) =>
                  onUpdateCoverData((prev) => ({
                    ...prev,
                    appliedStamps: (prev.appliedStamps || []).map((s) =>
                      s.id === selectedStamp.id ? { ...s, scale: Number(e.target.value) } : s
                    ),
                  }))
                }
                className="flex-1 accent-yellow-400 cursor-pointer"
              />
              <span className="font-mono text-yellow-300 w-10 text-right tabular-nums">
                {selectedStamp.scale || 18}%
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-zinc-300 w-20 shrink-0">Rotation</span>
              <input
                type="range"
                min={-45}
                max={45}
                value={selectedStamp.rotationDeg || 0}
                onChange={(e) =>
                  onUpdateCoverData((prev) => ({
                    ...prev,
                    appliedStamps: (prev.appliedStamps || []).map((s) =>
                      s.id === selectedStamp.id ? { ...s, rotationDeg: Number(e.target.value) } : s
                    ),
                  }))
                }
                className="flex-1 accent-yellow-400 cursor-pointer"
              />
              <span className="font-mono text-yellow-300 w-10 text-right tabular-nums">
                {selectedStamp.rotationDeg || 0}°
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-zinc-300 w-20 shrink-0">Opacity</span>
              <input
                type="range"
                min={10}
                max={100}
                value={Math.round((selectedStamp.opacity ?? 0.88) * 100)}
                onChange={(e) =>
                  onUpdateCoverData((prev) => ({
                    ...prev,
                    appliedStamps: (prev.appliedStamps || []).map((s) =>
                      s.id === selectedStamp.id
                        ? { ...s, opacity: Number(e.target.value) / 100 }
                        : s
                    ),
                  }))
                }
                className="flex-1 accent-yellow-400 cursor-pointer"
              />
              <span className="font-mono text-yellow-300 w-10 text-right tabular-nums">
                {Math.round((selectedStamp.opacity ?? 0.88) * 100)}%
              </span>
            </div>
          </div>
        )}
      </motion.div>
    );
  };

  const fullscreenDialogRef = useAccessibleModal(isFullscreen, () => setIsFullscreen(false));

  return (
    <div
      ref={(el) => {
        (previewContainerRef as React.MutableRefObject<HTMLDivElement | null>).current = el;
        (fullscreenDialogRef as React.MutableRefObject<HTMLDivElement | null>).current = el;
      }}
      role={isFullscreen ? 'dialog' : undefined}
      aria-modal={isFullscreen ? true : undefined}
      aria-label={isFullscreen ? 'Fullscreen cover preview' : undefined}
      className={
        isFullscreen
          ? 'fixed inset-0 z-50 bg-zinc-950/95 p-4 sm:p-8 backdrop-blur-md flex flex-col'
          : 'relative flex flex-col h-full min-h-0'
      }
    >
      <EdgeGrabRobot
        containerRef={previewContainerRef}
        scrollRef={stageScrollRef}
        edge={isFullscreen ? 'top' : 'right'}
        idleTip="Drag or click any item on the cover sheet!"
        quickActions={
          onFullPreview ? [{ label: 'PDF Preview', onClick: onFullPreview }] : []
        }
        onAction={onFullPreview}
        className={isFullscreen ? 'top-2' : 'hidden md:block'}
      />

      {/* Hidden Page 1 DOM Anchor when viewing Page 2+ so PDF export always stays 1:1 aligned */}
      {activePageIndex !== 0 && (
        <div
          aria-hidden="true"
          className="fixed left-[-9999px] top-0 pointer-events-none opacity-0"
          style={{ width: PAPER_W, height: paperH }}
        >
          {renderCoverPage(true)}
        </div>
      )}

      {/* Compact Top Controls Bar: Auto-Layout + < P1 > + Expand */}
      <div className="flex-shrink-0 flex items-center justify-between pb-1.5 px-0.5 gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="text-xs font-bold text-zinc-900 dark:text-white tracking-tight">
            Preview
          </span>
          {onUpdateCoverData && activePageIndex === 0 && (
            <button
              type="button"
              onClick={() =>
                onUpdateCoverData((prev) => {
                  const nextAuto = prev.autoLayout === false;
                  return {
                    ...prev,
                    autoLayout: nextAuto,
                    elementOffsets: nextAuto ? undefined : prev.elementOffsets,
                  };
                })
              }
              aria-pressed={autoMetrics.isAutoLayout}
              className={`px-2 py-0.5 text-[11px] font-bold rounded-md border inline-flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                autoMetrics.isAutoLayout
                  ? 'border-emerald-500/50 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                  : 'border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 hover:border-yellow-400'
              }`}
              title="Automatically balance text sizes and logo placement for the chosen theme and paper size to prevent overlap"
            >
              <Sparkles className="w-2.5 h-2.5 shrink-0" />
              <span>{autoMetrics.isAutoLayout ? 'Auto-Layout' : 'Manual'}</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {/* 1. Compact < P1 > Page Stepper */}
          <div className="inline-flex items-center bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg p-0.5 text-zinc-700 dark:text-zinc-300">
            <button
              type="button"
              onClick={() => setActivePageIndex((prev) => Math.max(0, prev - 1))}
              disabled={activePageIndex === 0}
              className="p-0.5 rounded hover:text-zinc-950 dark:hover:text-white disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
              title="Previous page"
              aria-label="Previous page"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <span className="px-1.5 font-mono font-bold text-amber-700 dark:text-yellow-300 text-[11px] whitespace-nowrap tabular-nums leading-none">
              {activePageIndex === 0
                ? 'P1'
                : `${activePageIndex + 1}/${totalPreviewPages}`}
            </span>
            <button
              type="button"
              onClick={() =>
                setActivePageIndex((prev) => Math.min(totalPreviewPages - 1, prev + 1))
              }
              disabled={activePageIndex >= totalPreviewPages - 1}
              className="p-0.5 rounded hover:text-zinc-950 dark:hover:text-white disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
              title="Next page"
              aria-label="Next page"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* 2. Compact Preview / Expand Toggle */}
          <button
            type="button"
            onClick={() => setIsFullscreen(!isFullscreen)}
            className={`px-2 py-1 text-[11px] font-bold rounded-lg border transition-colors cursor-pointer inline-flex items-center gap-1 whitespace-nowrap ${
              isFullscreen
                ? 'bg-yellow-400 text-black border-yellow-400 shadow-xs'
                : 'bg-zinc-100 dark:bg-zinc-900 text-zinc-800 dark:text-zinc-200 border-zinc-200 dark:border-zinc-800 hover:border-yellow-400'
            }`}
            title={isFullscreen ? 'Collapse Preview' : 'Expand Preview'}
            aria-label={isFullscreen ? 'Collapse preview' : 'Expand preview'}
          >
            {isFullscreen ? (
              <>
                <Minimize2 className="w-3 h-3" />
                <span>Close</span>
              </>
            ) : (
              <>
                <Maximize2 className="w-3 h-3" />
                <span>Expand</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Fitted Preview Stage with Floating Non-Intrusive Drag Helper */}
      <div
        ref={stageScrollRef}
        className={`relative min-h-0 flex items-center justify-center ${
          isFullscreen ? 'flex-1' : 'h-[62vh] md:h-auto md:flex-1'
        }`}
      >
        <AnimatePresence>
          {onUpdateCoverData &&
            activePageIndex === 0 &&
            !selectedKey &&
            (draggingKey || showDragTipPopup) && (
              <motion.div
                initial={{ opacity: 0, y: -6, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -6, scale: 0.97 }}
                transition={{ duration: 0.2, ease: 'easeOut' }}
                className="pointer-events-auto absolute top-1.5 left-1/2 -translate-x-1/2 z-30 max-w-[92%] px-2.5 py-1 rounded-lg bg-zinc-900/90 dark:bg-zinc-950/92 text-white border border-yellow-400/45 text-[11px] font-medium flex items-center gap-1.5 shadow-md backdrop-blur-sm"
              >
                <Move className="w-3 h-3 text-yellow-400 shrink-0" />
                <span className="truncate">
                  {draggingKey
                    ? 'Release to place anywhere'
                    : 'Drag objects or click any item to resize'}
                </span>
                {!draggingKey && (
                  <button
                    type="button"
                    onClick={() => setShowDragTipPopup(false)}
                    className="p-0.5 rounded text-zinc-400 hover:text-white cursor-pointer shrink-0"
                    aria-label="Dismiss drag hint"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </motion.div>
            )}
        </AnimatePresence>

        <FitPage width={PAPER_W} height={paperH} mode="contain" onScaleChange={setCanvasScale}>
          {activePageIndex === 0 ? renderCoverPage(true) : renderDocumentPage(activePageIndex)}
        </FitPage>
      </div>

      {/* Interactive Sliders Dock when an Object is Clicked / Selected */}
      <AnimatePresence>{renderSelectedObjectInspector()}</AnimatePresence>
    </div>
  );
};
