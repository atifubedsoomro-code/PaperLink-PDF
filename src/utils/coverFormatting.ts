import { CoverData, CoverLayoutStyle, CoverTheme, FontStyle } from '../types';

export interface ParsedSummaryLine {
  kind: 'blank' | 'bullet' | 'numbered' | 'paragraph';
  indentLevel: number;
  marker?: string;
  text: string;
}

export function getCoverFontCssFamily(font: FontStyle): string {
  switch (font) {
    case 'playfair':
      return '"Playfair Display", Georgia, serif';
    case 'merriweather':
      return '"Merriweather", Georgia, serif';
    case 'mono':
      return '"JetBrains Mono", monospace';
    case 'montserrat':
      return '"Montserrat", "Plus Jakarta Sans", sans-serif';
    case 'oswald':
      return '"Oswald", sans-serif';
    case 'space':
    case 'inter':
    default:
      return '"Plus Jakarta Sans", "DM Sans", sans-serif';
  }
}

export function parseSummaryLines(raw: string): ParsedSummaryLine[] {
  if (!raw) return [];
  const rawLines = raw.replace(/\r\n/g, '\n').split('\n');
  return rawLines.map((line) => {
    if (line.trim() === '') {
      return { kind: 'blank', indentLevel: 0, text: '' };
    }
    const leadingSpacesMatch = line.match(/^(\s*)/);
    const leadingSpaces = leadingSpacesMatch ? leadingSpacesMatch[1].length : 0;
    const indentLevel = Math.min(4, Math.floor(leadingSpaces / 2));

    const bulletMatch = line.match(/^\s*([-*•◦▪])\s+(.*)$/);
    if (bulletMatch) {
      return {
        kind: 'bullet',
        indentLevel,
        marker: '•',
        text: bulletMatch[2],
      };
    }

    const numMatch = line.match(/^\s*(\d+[.)])\s+(.*)$/);
    if (numMatch) {
      return {
        kind: 'numbered',
        indentLevel,
        marker: numMatch[1],
        text: numMatch[2],
      };
    }

    return {
      kind: 'paragraph',
      indentLevel,
      text: line.replace(/^\s+/, (ws) => '\u00A0'.repeat(Math.min(8, ws.length))),
    };
  });
}

export type NormalizedCoverLayout =
  | 'monolith-split'
  | 'magazine-masthead'
  | 'bauhaus-blocks'
  | 'executive-dossier'
  | 'nordic-gallery'
  | 'obsidian-nocturne'
  | 'diagonal-wedge'
  | 'academic-monograph'
  | 'crimson-ribbon'
  | 'cad-blueprint'
  | 'spine-archive'
  | 'framed-hero-card'
  | 'neo-brutalist'
  | 'duplex-horizon'
  | 'saas-pill-modern'
  | 'royal-charter'
  | 'column-ledger'
  | 'botanical-curves'
  | 'cyber-terminal'
  | 'terracotta-arch'
  | 'centered-classic'
  | 'ink-minimal-noir';

/** Maps legacy layoutStyle identifiers gracefully to our 22 signature cover architectures */
export function normalizeLayoutStyle(layoutStyle: CoverLayoutStyle): NormalizedCoverLayout {
  switch (layoutStyle) {
    case 'monolith-split':
    case 'split-cover':
      return 'monolith-split';
    case 'magazine-masthead':
    case 'split-vertical':
      return 'magazine-masthead';
    case 'bauhaus-blocks':
      return 'bauhaus-blocks';
    case 'executive-dossier':
    case 'banner-top':
    case 'executive-memo':
      return 'executive-dossier';
    case 'nordic-gallery':
    case 'minimal-frame':
      return 'nordic-gallery';
    case 'obsidian-nocturne':
      return 'obsidian-nocturne';
    case 'diagonal-wedge':
    case 'diagonal-accent':
      return 'diagonal-wedge';
    case 'academic-monograph':
    case 'bordered-formal':
      return 'academic-monograph';
    case 'crimson-ribbon':
    case 'ribbon-crest':
      return 'crimson-ribbon';
    case 'cad-blueprint':
    case 'geometric-grid':
      return 'cad-blueprint';
    case 'spine-archive':
    case 'plain-left-bar':
      return 'spine-archive';
    case 'framed-hero-card':
    case 'full-bleed-hero':
    case 'full-overlay':
      return 'framed-hero-card';
    case 'neo-brutalist':
    case 'card-centered':
      return 'neo-brutalist';
    case 'duplex-horizon':
      return 'duplex-horizon';
    case 'saas-pill-modern':
    case 'bottom-accent':
      return 'saas-pill-modern';
    case 'royal-charter':
    case 'certificate-frame':
      return 'royal-charter';
    case 'column-ledger':
      return 'column-ledger';
    case 'botanical-curves':
      return 'botanical-curves';
    case 'cyber-terminal':
      return 'cyber-terminal';
    case 'terracotta-arch':
      return 'terracotta-arch';
    case 'centered-classic':
    case 'plain-centered':
    case 'plain-rule':
      return 'centered-classic';
    case 'ink-minimal-noir':
    case 'plain':
    default:
      return 'ink-minimal-noir';
  }
}

export function isCenteredCoverLayout(layoutStyle: CoverLayoutStyle): boolean {
  const norm = normalizeLayoutStyle(layoutStyle);
  return (
    norm === 'centered-classic' ||
    norm === 'academic-monograph' ||
    norm === 'royal-charter' ||
    norm === 'magazine-masthead' ||
    norm === 'botanical-curves' ||
    norm === 'terracotta-arch'
  );
}

export function hasBannerHeaderLayout(
  layoutStyle: CoverLayoutStyle,
  hasBackgroundImage: boolean
): boolean {
  if (hasBackgroundImage) return false;
  const norm = normalizeLayoutStyle(layoutStyle);
  return (
    norm === 'executive-dossier' ||
    norm === 'framed-hero-card' ||
    norm === 'duplex-horizon'
  );
}

export interface CoverTemplateGeometry {
  normalized: NormalizedCoverLayout;
  padLeft: number;
  padRight: number;
  padTop: number;
  padBottom: number;
  isCentered: boolean;
  /** Top banner/photo geometry in 500px preview space (if applicable) */
  heroRect?: {
    x: number;
    y: number;
    width: number;
    height: number;
    radius: number;
    overlayText?: boolean;
  };
  /** Whether top title text sits on a dark/primary-filled upper canvas */
  upperTextInverted: boolean;
  /** Offset shift for left-sidebar / left-column / ribbon headers */
  showInlineHeaderMeta: boolean;
}

export function getTemplateGeometry(
  layoutStyle: CoverLayoutStyle,
  paperH: number,
  coverData: Pick<CoverData, 'bannerHeightPx' | 'imageUrl' | 'backgroundImageUrl'>
): CoverTemplateGeometry {
  const norm = normalizeLayoutStyle(layoutStyle);
  const customBannerH = coverData.bannerHeightPx;
  const hasPhoto = Boolean(coverData.imageUrl) && !coverData.backgroundImageUrl;

  switch (norm) {
    case 'monolith-split':
      return {
        normalized: norm,
        padLeft: 176,
        padRight: 36,
        padTop: 48,
        padBottom: 38,
        isCentered: false,
        upperTextInverted: false,
        showInlineHeaderMeta: true,
      };
    case 'magazine-masthead':
      return {
        normalized: norm,
        padLeft: 44,
        padRight: 44,
        padTop: 94,
        padBottom: 38,
        isCentered: true,
        upperTextInverted: false,
        showInlineHeaderMeta: false,
      };
    case 'bauhaus-blocks':
      return {
        normalized: norm,
        padLeft: 62,
        padRight: 40,
        padTop: 126,
        padBottom: 38,
        isCentered: false,
        upperTextInverted: false,
        showInlineHeaderMeta: true,
      };
    case 'executive-dossier': {
      const h = customBannerH ?? 168;
      return {
        normalized: norm,
        padLeft: 42,
        padRight: 42,
        padTop: h + 32,
        padBottom: 38,
        isCentered: false,
        heroRect: { x: 0, y: 0, width: 500, height: h, radius: 0, overlayText: true },
        upperTextInverted: false,
        showInlineHeaderMeta: false,
      };
    }
    case 'nordic-gallery':
      return {
        normalized: norm,
        padLeft: 56,
        padRight: 52,
        padTop: 58,
        padBottom: 46,
        isCentered: false,
        upperTextInverted: false,
        showInlineHeaderMeta: true,
      };
    case 'obsidian-nocturne':
      return {
        normalized: norm,
        padLeft: 48,
        padRight: 48,
        padTop: 52,
        padBottom: 44,
        isCentered: false,
        heroRect: hasPhoto
          ? { x: 48, y: 52, width: 404, height: customBannerH ?? 116, radius: 6, overlayText: false }
          : undefined,
        upperTextInverted: false,
        showInlineHeaderMeta: true,
      };
    case 'diagonal-wedge':
      return {
        normalized: norm,
        padLeft: 42,
        padRight: 42,
        padTop: 72,
        padBottom: 42,
        isCentered: false,
        upperTextInverted: false,
        showInlineHeaderMeta: true,
      };
    case 'academic-monograph':
      return {
        normalized: norm,
        padLeft: 54,
        padRight: 54,
        padTop: 88,
        padBottom: 48,
        isCentered: true,
        upperTextInverted: false,
        showInlineHeaderMeta: true,
      };
    case 'crimson-ribbon':
      return {
        normalized: norm,
        padLeft: 102,
        padRight: 42,
        padTop: 52,
        padBottom: 42,
        isCentered: false,
        upperTextInverted: false,
        showInlineHeaderMeta: true,
      };
    case 'cad-blueprint':
      return {
        normalized: norm,
        padLeft: 44,
        padRight: 44,
        padTop: 102,
        padBottom: 44,
        isCentered: false,
        upperTextInverted: false,
        showInlineHeaderMeta: false,
      };
    case 'spine-archive':
      return {
        normalized: norm,
        padLeft: 78,
        padRight: 40,
        padTop: 46,
        padBottom: 40,
        isCentered: false,
        upperTextInverted: false,
        showInlineHeaderMeta: true,
      };
    case 'framed-hero-card': {
      const h = customBannerH ?? 176;
      return {
        normalized: norm,
        padLeft: 42,
        padRight: 42,
        padTop: h + 64,
        padBottom: 38,
        isCentered: false,
        heroRect: { x: 42, y: 38, width: 416, height: h, radius: 12, overlayText: true },
        upperTextInverted: false,
        showInlineHeaderMeta: false,
      };
    }
    case 'neo-brutalist':
      return {
        normalized: norm,
        padLeft: 50,
        padRight: 54,
        padTop: 54,
        padBottom: 48,
        isCentered: false,
        upperTextInverted: false,
        showInlineHeaderMeta: true,
      };
    case 'duplex-horizon': {
      const h = customBannerH ?? Math.round(paperH * 0.42);
      return {
        normalized: norm,
        padLeft: 44,
        padRight: 44,
        padTop: 42,
        padBottom: 38,
        isCentered: false,
        heroRect: { x: 0, y: 0, width: 500, height: h, radius: 0, overlayText: false },
        upperTextInverted: true,
        showInlineHeaderMeta: true,
      };
    }
    case 'saas-pill-modern':
      return {
        normalized: norm,
        padLeft: 44,
        padRight: 44,
        padTop: 48,
        padBottom: 40,
        isCentered: false,
        upperTextInverted: false,
        showInlineHeaderMeta: true,
      };
    case 'royal-charter':
      return {
        normalized: norm,
        padLeft: 58,
        padRight: 58,
        padTop: 94,
        padBottom: 52,
        isCentered: true,
        upperTextInverted: false,
        showInlineHeaderMeta: true,
      };
    case 'column-ledger':
      return {
        normalized: norm,
        padLeft: 44,
        padRight: 44,
        padTop: 76,
        padBottom: 40,
        isCentered: false,
        upperTextInverted: false,
        showInlineHeaderMeta: true,
      };
    case 'botanical-curves':
      return {
        normalized: norm,
        padLeft: 52,
        padRight: 52,
        padTop: 64,
        padBottom: 46,
        isCentered: true,
        upperTextInverted: false,
        showInlineHeaderMeta: true,
      };
    case 'cyber-terminal':
      return {
        normalized: norm,
        padLeft: 46,
        padRight: 46,
        padTop: 68,
        padBottom: 44,
        isCentered: false,
        upperTextInverted: false,
        showInlineHeaderMeta: true,
      };
    case 'terracotta-arch': {
      const h = customBannerH ?? 140;
      return {
        normalized: norm,
        padLeft: 54,
        padRight: 54,
        padTop: hasPhoto ? h + 56 : 92,
        padBottom: 44,
        isCentered: true,
        heroRect: hasPhoto
          ? { x: 145, y: 36, width: 210, height: h, radius: 105, overlayText: false }
          : undefined,
        upperTextInverted: false,
        showInlineHeaderMeta: true,
      };
    }
    case 'centered-classic':
      return {
        normalized: norm,
        padLeft: 52,
        padRight: 52,
        padTop: 56,
        padBottom: 44,
        isCentered: true,
        upperTextInverted: false,
        showInlineHeaderMeta: true,
      };
    case 'ink-minimal-noir':
    default:
      return {
        normalized: norm,
        padLeft: 46,
        padRight: 46,
        padTop: 58,
        padBottom: 42,
        isCentered: false,
        upperTextInverted: false,
        showInlineHeaderMeta: true,
      };
  }
}

export function resolveEffectiveColors(coverData: CoverData, theme: CoverTheme) {
  const isDarkModeTheme = !!theme.isDark;
  const norm = normalizeLayoutStyle(theme.layoutStyle);
  const isDuplex = norm === 'duplex-horizon';

  return {
    isDarkModeTheme,
    isDuplexHorizon: isDuplex,
    effectiveTitleColor:
      coverData.titleColor ||
      (isDarkModeTheme || isDuplex ? '#ffffff' : coverData.primaryColor),
    effectiveSubtitleColor:
      coverData.subtitleColor ||
      (isDuplex ? '#d1fae5' : coverData.accentColor),
    effectiveTextColor:
      coverData.textColor || (isDarkModeTheme ? '#cbd5e1' : '#334155'),
    effectiveBorderColor: coverData.borderColor || coverData.primaryColor,
    effectiveBorderWidth: Math.max(1, Math.min(6, coverData.borderWidth ?? 2)),
  };
}

export interface ResolvedAutoLayoutMetrics {
  isAutoLayout: boolean;
  allowOffsets: boolean;
  geom: CoverTemplateGeometry;
  bannerHeightPx?: number;
  logoPosition: 'top-left' | 'top-center' | 'top-right' | 'qr-center';
  logoScalePx: number;
  titleFontSize: number;
  subtitleFontSize: number;
  summaryFontSize: number;
  summaryLineHeight: number;
  titleAreaWidthPct: number;
  summaryAreaWidthPct: number;
  metaFontSize: number;
  metaAreaWidthPct: number;
  headerMetaFontSize: number;
  qrSizePx: number;
  qrCtaFontSize: number;
  signatureScalePx: number;
  duplexSummaryTopMargin: number;
}

/**
 * Resolves cover typography, widths, logo placement, banner heights, and QR/footer sizing.
 * When Auto-Layout is active (coverData.autoLayout !== false), dynamically prevents overlaps
 * across every template layout, US Letter / A4 paper height, logo, hero photo, and text density.
 */
export function resolveAutoLayoutCoverMetrics(
  coverData: CoverData,
  theme: CoverTheme,
  paperH: number
): ResolvedAutoLayoutMetrics {
  const isAutoLayout = coverData.autoLayout !== false;
  const rawLogoPx =
    coverData.logoScalePx ??
    (coverData.logoSize === 'large' ? 56 : coverData.logoSize === 'small' ? 32 : 40);
  const rawQrSize = coverData.qrSizePx ?? 108;
  const rawSigPx = coverData.signatureScalePx ?? 36;
  const rawTitlePx = coverData.titleFontSize ?? 30;
  const rawSubPx = coverData.subtitleFontSize ?? 14;
  const rawSumPx = coverData.summaryFontSize ?? 12;
  const rawSumLH = coverData.summaryLineHeight ?? 1.45;
  const rawTitleWidthPct = coverData.titleAreaWidthPct ?? 100;
  const rawSumWidthPct = coverData.summaryAreaWidthPct ?? 100;
  const rawMetaPx = coverData.metaFontSize ?? 12;
  const rawMetaWidthPct = coverData.metaAreaWidthPct ?? 100;
  const rawHeaderPx = coverData.headerMetaFontSize ?? 11;
  const rawQrCtaPx = coverData.qrCtaFontSize ?? 9;

  if (!isAutoLayout) {
    const geom = getTemplateGeometry(theme.layoutStyle, paperH, coverData);
    return {
      isAutoLayout: false,
      allowOffsets: true,
      geom,
      bannerHeightPx: coverData.bannerHeightPx,
      logoPosition: coverData.logoPosition || 'top-left',
      logoScalePx: rawLogoPx,
      titleFontSize: rawTitlePx,
      subtitleFontSize: rawSubPx,
      summaryFontSize: rawSumPx,
      summaryLineHeight: rawSumLH,
      titleAreaWidthPct: rawTitleWidthPct,
      summaryAreaWidthPct: rawSumWidthPct,
      metaFontSize: rawMetaPx,
      metaAreaWidthPct: rawMetaWidthPct,
      headerMetaFontSize: rawHeaderPx,
      qrSizePx: rawQrSize,
      qrCtaFontSize: rawQrCtaPx,
      signatureScalePx: rawSigPx,
      duplexSummaryTopMargin: 36,
    };
  }

  const norm = normalizeLayoutStyle(theme.layoutStyle);
  const isLetter = paperH < 670;

  let bannerHeightPx = coverData.bannerHeightPx;
  if (norm === 'executive-dossier') {
    bannerHeightPx = isLetter ? 142 : 164;
  } else if (norm === 'framed-hero-card') {
    bannerHeightPx = isLetter ? 148 : 172;
  } else if (norm === 'duplex-horizon') {
    bannerHeightPx = Math.round(paperH * 0.4);
  } else if (norm === 'obsidian-nocturne') {
    bannerHeightPx = isLetter ? 102 : 114;
  } else if (norm === 'terracotta-arch') {
    bannerHeightPx = isLetter ? 122 : 138;
  }

  const geom = getTemplateGeometry(theme.layoutStyle, paperH, {
    bannerHeightPx,
    imageUrl: coverData.imageUrl,
    backgroundImageUrl: coverData.backgroundImageUrl,
  });

  const contentW = Math.max(180, 500 - geom.padLeft - geom.padRight);
  const includeQr = coverData.includeQr !== false;
  const qrPos = coverData.qrPosition || 'bottom-right';
  const hasLogo = Boolean(coverData.logoUrl) && coverData.logoPosition !== 'qr-center';

  // Theme-aware logo placement and proportional height
  let logoPosition: ResolvedAutoLayoutMetrics['logoPosition'] =
    coverData.logoPosition || 'top-left';
  if (hasLogo && geom.isCentered) {
    logoPosition = 'top-center';
  }
  const maxAutoLogoH =
    norm === 'monolith-split' || norm === 'duplex-horizon' || norm === 'crimson-ribbon'
      ? 36
      : isLetter
      ? 42
      : 48;
  let logoScalePx = Math.min(rawLogoPx, maxAutoLogoH);

  // Theme-aware column width framing
  const titleAreaWidthPct =
    norm === 'monolith-split'
      ? 100
      : geom.isCentered
      ? Math.min(rawTitleWidthPct, 92)
      : rawTitleWidthPct;
  const summaryAreaWidthPct =
    norm === 'monolith-split'
      ? 100
      : geom.isCentered
      ? Math.min(rawSumWidthPct, 90)
      : rawSumWidthPct;

  // Footer collision prevention
  let qrSizePx = rawQrSize;
  if (includeQr) {
    if (qrPos !== 'bottom-center') {
      qrSizePx = Math.min(rawQrSize, Math.max(76, Math.floor(contentW * 0.27)));
    } else {
      qrSizePx = Math.min(rawQrSize, isLetter ? 88 : 98);
    }
  }
  let signatureScalePx = Math.min(rawSigPx, isLetter ? 28 : 34);
  const metaFontSize = Math.min(rawMetaPx, contentW < 320 ? 10.5 : isLetter ? 11.5 : 12);
  const metaAreaWidthPct = includeQr && qrPos !== 'bottom-center' ? 100 : rawMetaWidthPct;
  const headerMetaFontSize = Math.min(rawHeaderPx, contentW < 320 ? 10 : 11);
  const qrCtaFontSize = Math.min(rawQrCtaPx, 9);

  let titleFontSize =
    coverData.titleFontSize !== undefined
      ? Math.min(rawTitlePx, contentW < 320 ? 27 : 36)
      : contentW < 320
      ? 25
      : isLetter
      ? 27
      : 30;
  let subtitleFontSize = Math.min(rawSubPx, contentW < 320 ? 13 : 15);
  let summaryFontSize = Math.min(rawSumPx, contentW < 320 ? 11.5 : 13);
  let summaryLineHeight = Math.min(rawSumLH, 1.5);
  let duplexSummaryTopMargin = 34;

  const titleText = (coverData.title || '').trim() || 'Document Title';
  const subText = (coverData.subtitle || '').trim();
  const parsedSummary = parseSummaryLines(coverData.summary || '');
  const hasHeaderMeta =
    geom.showInlineHeaderMeta && Boolean(coverData.documentId || coverData.organization);

  const estimateWrappedLines = (txt: string, boxW: number, fontSize: number, coeff = 0.56) => {
    if (!txt) return 0;
    const charsPerLine = Math.max(10, Math.floor(boxW / Math.max(5, fontSize * coeff)));
    return txt
      .split('\n')
      .reduce((acc, part) => acc + Math.max(1, Math.ceil(part.trim().length / charsPerLine)), 0);
  };

  for (let step = 0; step < 7; step++) {
    const titleBoxW = Math.max(120, contentW * (titleAreaWidthPct / 100));
    const sumBoxW = Math.max(120, contentW * (summaryAreaWidthPct / 100));

    const logoH = hasLogo ? logoScalePx + 18 : 0;
    const headerMetaH = hasHeaderMeta ? headerMetaFontSize * 1.35 + 24 : 0;
    const titleLines = estimateWrappedLines(titleText, titleBoxW, titleFontSize, 0.57);
    const titleH = titleLines * titleFontSize * 1.2 + 12;
    const subLines = subText ? estimateWrappedLines(subText, titleBoxW, subtitleFontSize, 0.53) : 0;
    const subH = subLines > 0 ? subLines * subtitleFontSize * 1.35 + 10 : 0;
    const accentH = 8;

    let summaryRowsH = 0;
    if (parsedSummary.length > 0) {
      for (const row of parsedSummary) {
        if (row.kind === 'blank') {
          summaryRowsH += 9;
        } else {
          const indentPx = geom.isCentered ? 0 : row.indentLevel * 12;
          const markerReserve = row.marker ? 16 : 0;
          const lines = estimateWrappedLines(
            row.text,
            Math.max(80, sumBoxW - indentPx - markerReserve),
            summaryFontSize,
            0.52
          );
          summaryRowsH += lines * summaryFontSize * summaryLineHeight + 3;
        }
      }
      summaryRowsH += 14;
    }

    const estFooterH = !includeQr
      ? Math.max(
          42,
          (coverData.preparedBy ? 30 : 0) +
            (coverData.date ? 26 : 0) +
            (coverData.signatureUrl ? signatureScalePx + 24 : 0)
        ) + 18
      : qrPos === 'bottom-center'
      ? (coverData.signatureUrl ? signatureScalePx + 24 : 0) +
        qrSizePx +
        62 +
        (coverData.preparedBy || coverData.date ? 28 : 0)
      : Math.max(
          qrSizePx + 58,
          (coverData.preparedBy ? 34 : 0) +
            (coverData.date ? 30 : 0) +
            (coverData.signatureUrl ? signatureScalePx + 28 : 0)
        ) + 18;

    if (norm === 'duplex-horizon') {
      const upperBudget = (bannerHeightPx ?? Math.round(paperH * 0.4)) - geom.padTop - 16;
      const upperUsed = logoH + headerMetaH + titleH + subH + accentH;
      const lowerBudget = paperH - (bannerHeightPx ?? Math.round(paperH * 0.4)) - geom.padBottom - estFooterH - 22;
      const lowerUsed = summaryRowsH + 22;

      if (upperUsed <= upperBudget && lowerUsed <= lowerBudget) break;
      if (upperUsed > upperBudget) {
        titleFontSize = Math.max(18, titleFontSize - 2);
        subtitleFontSize = Math.max(10.5, subtitleFontSize - 0.8);
        logoScalePx = Math.max(26, logoScalePx - 4);
      }
      if (lowerUsed > lowerBudget) {
        summaryFontSize = Math.max(9.5, summaryFontSize - 0.7);
        summaryLineHeight = Math.max(1.24, Number((summaryLineHeight - 0.05).toFixed(2)));
        duplexSummaryTopMargin = Math.max(24, duplexSummaryTopMargin - 4);
        qrSizePx = Math.max(76, qrSizePx - 6);
        signatureScalePx = Math.max(22, signatureScalePx - 2);
      }
    } else {
      const midBudget = paperH - geom.padTop - geom.padBottom - estFooterH - 18;
      const midUsed = logoH + headerMetaH + titleH + subH + accentH + summaryRowsH;
      if (midUsed <= midBudget) break;

      titleFontSize = Math.max(18, titleFontSize - 2);
      subtitleFontSize = Math.max(10.5, subtitleFontSize - 0.8);
      summaryFontSize = Math.max(9.5, summaryFontSize - 0.6);
      summaryLineHeight = Math.max(1.24, Number((summaryLineHeight - 0.04).toFixed(2)));
      logoScalePx = Math.max(26, logoScalePx - 3);
      qrSizePx = Math.max(76, qrSizePx - 5);
      signatureScalePx = Math.max(22, signatureScalePx - 2);
    }
  }

  return {
    isAutoLayout: true,
    allowOffsets: false,
    geom,
    bannerHeightPx,
    logoPosition,
    logoScalePx,
    titleFontSize,
    subtitleFontSize,
    summaryFontSize,
    summaryLineHeight,
    titleAreaWidthPct,
    summaryAreaWidthPct,
    metaFontSize,
    metaAreaWidthPct,
    headerMetaFontSize,
    qrSizePx,
    qrCtaFontSize,
    signatureScalePx,
    duplexSummaryTopMargin,
  };
}

export function computeCoverRenderSignature(coverData: CoverData, theme: CoverTheme): string {
  const logoH =
    coverData.logoScalePx ??
    (coverData.logoSize === 'large' ? 56 : coverData.logoSize === 'small' ? 32 : 40);
  const qrSize = coverData.qrSizePx ?? 108;
  const sigH = coverData.signatureScalePx ?? 36;

  return [
    coverData.themeId,
    theme.layoutStyle,
    coverData.paperSize,
    coverData.autoLayout !== false ? 'auto1' : 'auto0',
    coverData.font,
    coverData.primaryColor,
    coverData.accentColor,
    coverData.titleColor || '',
    coverData.subtitleColor || '',
    coverData.textColor || '',
    coverData.backgroundImageUrl || '',
    coverData.backgroundImageOpacity ?? 0.35,
    coverData.borderStyle || 'none',
    coverData.borderColor || '',
    coverData.borderWidth ?? '',
    coverData.title,
    coverData.subtitle,
    coverData.summary,
    coverData.organization,
    coverData.documentId,
    coverData.preparedBy,
    coverData.date,
    coverData.qrCallToAction || '',
    coverData.version || '',
    coverData.showSyncTimestamp ? '1' : '0',
    coverData.expiryNote || '',
    coverData.logoUrl ? coverData.logoPosition || 'top-left' : 'nologo',
    coverData.signatureUrl ? 'sig' : 'nosig',
    coverData.signatureLabel || '',
    coverData.qrPosition,
    coverData.includeQr !== false ? '1' : '0',
    coverData.titleBold === false ? '0' : '1',
    coverData.titleItalic ? '1' : '0',
    coverData.titleUnderline ? '1' : '0',
    coverData.subtitleBold ? '1' : '0',
    coverData.subtitleItalic ? '1' : '0',
    coverData.subtitleUnderline ? '1' : '0',
    coverData.summaryBold ? '1' : '0',
    coverData.summaryItalic ? '1' : '0',
    coverData.summaryUnderline ? '1' : '0',
    logoH,
    coverData.bannerHeightPx ?? '',
    coverData.titleFontSize ?? '',
    coverData.subtitleFontSize ?? '',
    coverData.summaryFontSize ?? '',
    coverData.titleAreaWidthPct ?? '',
    coverData.summaryAreaWidthPct ?? '',
    coverData.summaryLineHeight ?? '',
    coverData.metaFontSize ?? '',
    coverData.metaAreaWidthPct ?? '',
    coverData.headerMetaFontSize ?? '',
    qrSize,
    coverData.qrCtaFontSize ?? '',
    sigH,
    JSON.stringify(coverData.elementOffsets || {}),
  ].join('|');
}
