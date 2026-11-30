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
