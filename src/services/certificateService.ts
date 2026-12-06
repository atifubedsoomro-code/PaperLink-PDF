import { PDFDocument } from 'pdf-lib';
import JSZip from 'jszip';
import QRCode from 'qrcode';

export type CertificateOrientation = 'landscape' | 'portrait';
export type CertificatePaperSize = 'a4' | 'letter';
export type CertificateBorderStyle =
  | 'double-ornate'
  | 'classic-gold'
  | 'ribbon-left'
  | 'ribbon-top'
  | 'swiss-minimal'
  | 'art-deco'
  | 'corner-flourish'
  | 'tech-circuit'
  | 'split-panel'
  | 'royal-frame'
  | 'botanical-arch'
  | 'gradient-band'
  | 'seal-crest'
  | 'editorial-rule';

export interface CertificateTemplate {
  id: string;
  name: string;
  category: 'Classic' | 'Corporate' | 'Academic' | 'Modern' | 'Creative';
  description: string;
  bgColor: string;
  secondaryBg?: string;
  primaryColor: string;
  accentColor: string;
  textColor: string;
  mutedColor: string;
  borderStyle: CertificateBorderStyle;
  titleFont: string;
  nameFont: string;
  bodyFont: string;
  darkMode?: boolean;
  sealStyle: 'gold' | 'ribbon' | 'minimal' | 'crest' | 'badge';
}

export interface CertificateFontOption {
  id: string;
  label: string;
  titleFont: string;
  nameFont: string;
  bodyFont: string;
}

export const CERTIFICATE_FONT_OPTIONS: CertificateFontOption[] = [
  {
    id: 'classic-serif',
    label: 'Classic Serif (Georgia + Script)',
    titleFont: 'Georgia, "Times New Roman", serif',
    nameFont: 'italic Georgia, "Palatino Linotype", serif',
    bodyFont: '"Inter", system-ui, sans-serif',
  },
  {
    id: 'editorial-playfair',
    label: 'Editorial Luxury (Palatino + Clean)',
    titleFont: '"Playfair Display", "Palatino Linotype", Georgia, serif',
    nameFont: 'italic "Playfair Display", Georgia, serif',
    bodyFont: '"Inter", "Segoe UI", sans-serif',
  },
  {
    id: 'modern-geometric',
    label: 'Modern Executive (Montserrat)',
    titleFont: '"Montserrat", "Inter", system-ui, sans-serif',
    nameFont: '"Montserrat", "Inter", system-ui, sans-serif',
    bodyFont: '"Inter", system-ui, sans-serif',
  },
  {
    id: 'academic-merriweather',
    label: 'Academic Honors (Merriweather)',
    titleFont: '"Merriweather", Georgia, serif',
    nameFont: 'italic "Merriweather", Georgia, serif',
    bodyFont: '"Merriweather", Georgia, serif',
  },
  {
    id: 'tech-space',
    label: 'Tech & Innovation (Space Grotesk)',
    titleFont: '"Space Grotesk", "Inter", system-ui, sans-serif',
    nameFont: '"Space Grotesk", "Inter", system-ui, sans-serif',
    bodyFont: '"Inter", ui-monospace, monospace',
  },
  {
    id: 'diploma-script',
    label: 'Calligraphic Diploma (Brush Script)',
    titleFont: '"Times New Roman", Georgia, serif',
    nameFont: 'italic "Brush Script MT", "Snell Roundhand", "Segoe Script", Georgia, serif',
    bodyFont: 'Georgia, serif',
  },
  {
    id: 'swiss-grotesk',
    label: 'Swiss Minimalist (Helvetica)',
    titleFont: '"Helvetica Neue", Arial, sans-serif',
    nameFont: '"Helvetica Neue", Arial, sans-serif',
    bodyFont: '"Helvetica Neue", Arial, sans-serif',
  },
];

export const CERTIFICATE_TEMPLATES: CertificateTemplate[] = [
  {
    id: 'classic-gold-diploma',
    name: 'Classic Gold Diploma',
    category: 'Classic',
    description: 'Ivory parchment with double gold border and embossed medallion.',
    bgColor: '#fdfbf6',
    primaryColor: '#1e293b',
    accentColor: '#c59b27',
    textColor: '#1f2937',
    mutedColor: '#6b7280',
    borderStyle: 'classic-gold',
    titleFont: 'Georgia, "Times New Roman", serif',
    nameFont: 'italic Georgia, "Palatino Linotype", serif',
    bodyFont: 'Georgia, serif',
    sealStyle: 'gold',
  },
  {
    id: 'royal-navy-crest',
    name: 'Royal Navy Crest',
    category: 'Academic',
    description: 'Deep navy frame with champagne gold corner ornaments.',
    bgColor: '#f8fafc',
    primaryColor: '#0f2557',
    accentColor: '#d4af37',
    textColor: '#0f172a',
    mutedColor: '#475569',
    borderStyle: 'royal-frame',
    titleFont: '"Playfair Display", Georgia, serif',
    nameFont: 'italic "Playfair Display", Georgia, serif',
    bodyFont: '"Inter", sans-serif',
    sealStyle: 'crest',
  },
  {
    id: 'emerald-laureate',
    name: 'Emerald Laureate',
    category: 'Academic',
    description: 'Forest emerald sash with laurel gold accents.',
    bgColor: '#f7fcf9',
    primaryColor: '#064e3b',
    accentColor: '#b45309',
    textColor: '#052e16',
    mutedColor: '#4b5563',
    borderStyle: 'double-ornate',
    titleFont: '"Merriweather", Georgia, serif',
    nameFont: 'italic Georgia, serif',
    bodyFont: '"Inter", sans-serif',
    sealStyle: 'gold',
  },
  {
    id: 'swiss-minimalist',
    name: 'Swiss Minimalist',
    category: 'Modern',
    description: 'Clean typographic grid with sharp crimson vertical accent.',
    bgColor: '#ffffff',
    primaryColor: '#111827',
    accentColor: '#dc2626',
    textColor: '#111827',
    mutedColor: '#6b7280',
    borderStyle: 'swiss-minimal',
    titleFont: '"Helvetica Neue", Arial, sans-serif',
    nameFont: '"Helvetica Neue", Arial, sans-serif',
    bodyFont: '"Helvetica Neue", Arial, sans-serif',
    sealStyle: 'minimal',
  },
  {
    id: 'executive-slate',
    name: 'Executive Slate',
    category: 'Corporate',
    description: 'Charcoal left ribbon panel with cobalt executive typography.',
    bgColor: '#ffffff',
    secondaryBg: '#0f172a',
    primaryColor: '#0f172a',
    accentColor: '#2563eb',
    textColor: '#1e293b',
    mutedColor: '#64748b',
    borderStyle: 'ribbon-left',
    titleFont: '"Montserrat", "Inter", sans-serif',
    nameFont: '"Montserrat", "Inter", sans-serif',
    bodyFont: '"Inter", sans-serif',
    sealStyle: 'badge',
  },
  {
    id: 'burgundy-senate',
    name: 'Burgundy Senate',
    category: 'Classic',
    description: 'University crimson ornate framing with antique brass seal.',
    bgColor: '#fdf8f6',
    primaryColor: '#7f1d1d',
    accentColor: '#b45309',
    textColor: '#292524',
    mutedColor: '#57534e',
    borderStyle: 'corner-flourish',
    titleFont: 'Georgia, serif',
    nameFont: 'italic "Brush Script MT", Georgia, serif',
    bodyFont: 'Georgia, serif',
    sealStyle: 'ribbon',
  },
  {
    id: 'midnight-obsidian-gold',
    name: 'Midnight Obsidian Gold',
    category: 'Modern',
    description: 'Luxury dark obsidian canvas with gleaming metallic gold lines.',
    bgColor: '#0b0f19',
    primaryColor: '#f8fafc',
    accentColor: '#eab308',
    textColor: '#f1f5f9',
    mutedColor: '#94a3b8',
    borderStyle: 'art-deco',
    titleFont: '"Playfair Display", Georgia, serif',
    nameFont: 'italic "Playfair Display", Georgia, serif',
    bodyFont: '"Inter", sans-serif',
    darkMode: true,
    sealStyle: 'gold',
  },
  {
    id: 'tech-cyber-neon',
    name: 'Tech Cyber Neon',
    category: 'Creative',
    description: 'Dark slate developer award with cyan circuit framing.',
    bgColor: '#090d16',
    primaryColor: '#e2e8f0',
    accentColor: '#06b6d4',
    textColor: '#f8fafc',
    mutedColor: '#94a3b8',
    borderStyle: 'tech-circuit',
    titleFont: '"Space Grotesk", "Inter", sans-serif',
    nameFont: '"Space Grotesk", "Inter", sans-serif',
    bodyFont: '"Inter", monospace',
    darkMode: true,
    sealStyle: 'badge',
  },
  {
    id: 'corporate-azure',
    name: 'Corporate Azure',
    category: 'Corporate',
    description: 'Crisp blue header ribbon ideal for enterprise training.',
    bgColor: '#f8fbff',
    secondaryBg: '#1d4ed8',
    primaryColor: '#1e3a8a',
    accentColor: '#0ea5e9',
    textColor: '#0f172a',
    mutedColor: '#475569',
    borderStyle: 'ribbon-top',
    titleFont: '"Montserrat", sans-serif',
    nameFont: '"Montserrat", sans-serif',
    bodyFont: '"Inter", sans-serif',
    sealStyle: 'badge',
  },
  {
    id: 'rose-gold-atelier',
    name: 'Rose Gold Atelier',
    category: 'Creative',
    description: 'Soft blush ivory with fine rose-gold geometric corners.',
    bgColor: '#fff9f9',
    primaryColor: '#4a1d2c',
    accentColor: '#be7c7c',
    textColor: '#3b1d27',
    mutedColor: '#7c5c66',
    borderStyle: 'corner-flourish',
    titleFont: '"Playfair Display", Georgia, serif',
    nameFont: 'italic "Brush Script MT", Georgia, serif',
    bodyFont: '"Inter", sans-serif',
    sealStyle: 'minimal',
  },
  {
    id: 'botanical-sage',
    name: 'Botanical Sage',
    category: 'Creative',
    description: 'Organic sage arch frame for wellness, arts, & workshops.',
    bgColor: '#f6f8f5',
    primaryColor: '#2d4a36',
    accentColor: '#73956f',
    textColor: '#1f3225',
    mutedColor: '#5c7062',
    borderStyle: 'botanical-arch',
    titleFont: '"Merriweather", Georgia, serif',
    nameFont: 'italic Georgia, serif',
    bodyFont: '"Inter", sans-serif',
    sealStyle: 'minimal',
  },
  {
    id: 'art-deco-gatsby',
    name: 'Art Deco Gatsby',
    category: 'Classic',
    description: 'Deep emerald-black jazz-age stepped gold frame.',
    bgColor: '#0d1b1e',
    primaryColor: '#fef3c7',
    accentColor: '#d97706',
    textColor: '#f5f5f4',
    mutedColor: '#a8a29e',
    borderStyle: 'art-deco',
    titleFont: '"Montserrat", sans-serif',
    nameFont: 'italic Georgia, serif',
    bodyFont: '"Inter", sans-serif',
    darkMode: true,
    sealStyle: 'crest',
  },
  {
    id: 'sapphire-summit',
    name: 'Sapphire Summit',
    category: 'Corporate',
    description: 'Split sidebar layout with crisp sapphire geometry.',
    bgColor: '#ffffff',
    secondaryBg: '#1e3a8a',
    primaryColor: '#1e3a8a',
    accentColor: '#f59e0b',
    textColor: '#0f172a',
    mutedColor: '#64748b',
    borderStyle: 'split-panel',
    titleFont: '"Montserrat", sans-serif',
    nameFont: '"Playfair Display", Georgia, serif',
    bodyFont: '"Inter", sans-serif',
    sealStyle: 'ribbon',
  },
  {
    id: 'parchment-heritage',
    name: 'Parchment Heritage',
    category: 'Classic',
    description: 'Warm aged-vellum background with dignified sepia rules.',
    bgColor: '#f5ecd9',
    primaryColor: '#3f2e1d',
    accentColor: '#8c6239',
    textColor: '#2c1e12',
    mutedColor: '#6b533b',
    borderStyle: 'double-ornate',
    titleFont: '"Times New Roman", Georgia, serif',
    nameFont: 'italic "Brush Script MT", Georgia, serif',
    bodyFont: '"Times New Roman", serif',
    sealStyle: 'crest',
  },
  {
    id: 'crimson-honor-roll',
    name: 'Crimson Honor Roll',
    category: 'Academic',
    description: 'Classic honor-society ribbon top with gold seal.',
    bgColor: '#ffffff',
    secondaryBg: '#991b1b',
    primaryColor: '#7f1d1d',
    accentColor: '#eab308',
    textColor: '#18181b',
    mutedColor: '#52525b',
    borderStyle: 'ribbon-top',
    titleFont: 'Georgia, serif',
    nameFont: 'italic Georgia, serif',
    bodyFont: '"Inter", sans-serif',
    sealStyle: 'gold',
  },
  {
    id: 'teal-workshop-modern',
    name: 'Teal Workshop Modern',
    category: 'Modern',
    description: 'Vibrant teal gradient band for bootcamps & hackathons.',
    bgColor: '#f8fafc',
    secondaryBg: '#0f766e',
    primaryColor: '#115e59',
    accentColor: '#14b8a6',
    textColor: '#0f172a',
    mutedColor: '#475569',
    borderStyle: 'gradient-band',
    titleFont: '"Space Grotesk", sans-serif',
    nameFont: '"Space Grotesk", sans-serif',
    bodyFont: '"Inter", sans-serif',
    sealStyle: 'badge',
  },
  {
    id: 'platinum-leadership',
    name: 'Platinum Leadership',
    category: 'Corporate',
    description: 'Cool silver editorial rules with refined slate type.',
    bgColor: '#f4f4f5',
    primaryColor: '#18181b',
    accentColor: '#71717a',
    textColor: '#18181b',
    mutedColor: '#52525b',
    borderStyle: 'editorial-rule',
    titleFont: '"Playfair Display", Georgia, serif',
    nameFont: '"Montserrat", sans-serif',
    bodyFont: '"Inter", sans-serif',
    sealStyle: 'minimal',
  },
  {
    id: 'solar-innovation',
    name: 'Solar Innovation',
    category: 'Creative',
    description: 'Warm amber-to-coral gradient stripe for startup awards.',
    bgColor: '#fffdf7',
    secondaryBg: '#ea580c',
    primaryColor: '#9a3412',
    accentColor: '#f59e0b',
    textColor: '#1c1917',
    mutedColor: '#57534e',
    borderStyle: 'gradient-band',
    titleFont: '"Montserrat", sans-serif',
    nameFont: '"Montserrat", sans-serif',
    bodyFont: '"Inter", sans-serif',
    sealStyle: 'badge',
  },
  {
    id: 'indigo-fellowship',
    name: 'Indigo Fellowship',
    category: 'Academic',
    description: 'Deep indigo royal crest frame for research fellowships.',
    bgColor: '#f9f9ff',
    primaryColor: '#312e81',
    accentColor: '#6366f1',
    textColor: '#1e1b4b',
    mutedColor: '#4338ca',
    borderStyle: 'seal-crest',
    titleFont: '"Merriweather", Georgia, serif',
    nameFont: 'italic "Playfair Display", Georgia, serif',
    bodyFont: '"Inter", sans-serif',
    sealStyle: 'crest',
  },
  {
    id: 'nordic-monochrome',
    name: 'Nordic Monochrome',
    category: 'Modern',
    description: 'Ultra-clean black & white architectural layout.',
    bgColor: '#fafafa',
    primaryColor: '#09090b',
    accentColor: '#27272a',
    textColor: '#09090b',
    mutedColor: '#52525b',
    borderStyle: 'editorial-rule',
    titleFont: '"Helvetica Neue", Arial, sans-serif',
    nameFont: 'italic Georgia, serif',
    bodyFont: '"Helvetica Neue", Arial, sans-serif',
    sealStyle: 'minimal',
  },
];

export interface CertificateData {
  templateId: string;
  fontOptionId: string;
  orientation: CertificateOrientation;
  paperSize: CertificatePaperSize;
  primaryColorOverride?: string;
  accentColorOverride?: string;
  organization: string;
  certificateTitle: string;
  subtitle: string;
  presentedToLabel: string;
  recipientName: string;
  description: string;
  courseOrAward: string;
  dateText: string;
  certificateId: string;
  gradeOrHours?: string;
  signer1Name: string;
  signer1Title: string;
  signer1Image?: string;
  signer2Name: string;
  signer2Title: string;
  signer2Image?: string;
  logoUrl?: string;
  sealText: string;
  includeQr: boolean;
  qrBaseUrl: string;
}

export interface BulkRecipientRow {
  recipientName: string;
  courseOrAward?: string;
  dateText?: string;
  certificateId?: string;
  gradeOrHours?: string;
}

export function getCertificateDimensions(
  paperSize: CertificatePaperSize,
  orientation: CertificateOrientation,
  scale = 1
): { width: number; height: number; pdfWidth: number; pdfHeight: number } {
  // Base points at 72 DPI
  const baseW = paperSize === 'a4' ? 841.89 : 792;
  const baseH = paperSize === 'a4' ? 595.28 : 612;
  const pdfWidth = orientation === 'landscape' ? baseW : baseH;
  const pdfHeight = orientation === 'landscape' ? baseH : baseW;
  // Render canvas at crisp resolution (2.1x PDF points ≈ 150-220 DPI)
  const factor = 2.0 * scale;
  return {
    width: Math.round(pdfWidth * factor),
    height: Math.round(pdfHeight * factor),
    pdfWidth,
    pdfHeight,
  };
}

async function loadImageSafe(src?: string): Promise<HTMLImageElement | null> {
  if (!src) return null;
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 4
): string[] {
  const words = text.replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = words[0];
  for (let i = 1; i < words.length; i++) {
    const test = `${current} ${words[i]}`;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      lines.push(current);
      current = words[i];
      if (lines.length >= maxLines - 1) break;
    }
  }
  lines.push(current);
  return lines.slice(0, maxLines);
}

function drawSeal(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  accent: string,
  primary: string,
  label: string,
  style: CertificateTemplate['sealStyle']
) {
  ctx.save();
  if (style === 'ribbon' || style === 'gold') {
    // Hanging ribbons
    ctx.fillStyle = primary;
    ctx.beginPath();
    ctx.moveTo(cx - radius * 0.48, cy + radius * 0.45);
    ctx.lineTo(cx - radius * 0.72, cy + radius * 1.48);
    ctx.lineTo(cx - radius * 0.35, cy + radius * 1.25);
    ctx.lineTo(cx - radius * 0.08, cy + radius * 1.52);
    ctx.lineTo(cx - radius * 0.02, cy + radius * 0.55);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(cx + radius * 0.48, cy + radius * 0.45);
    ctx.lineTo(cx + radius * 0.72, cy + radius * 1.48);
    ctx.lineTo(cx + radius * 0.35, cy + radius * 1.25);
    ctx.lineTo(cx + radius * 0.08, cy + radius * 1.52);
    ctx.lineTo(cx + radius * 0.02, cy + radius * 0.55);
    ctx.closePath();
    ctx.fill();
  }

  // Scalloped outer ring for gold/crest/ribbon
  const spikes = style === 'minimal' || style === 'badge' ? 0 : 28;
  ctx.beginPath();
  if (spikes > 0) {
    for (let i = 0; i <= spikes * 2; i++) {
      const r = i % 2 === 0 ? radius : radius * 0.89;
      const angle = (i * Math.PI) / spikes;
      const x = cx + Math.cos(angle) * r;
      const y = cy + Math.sin(angle) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = accent;
    ctx.fill();
  } else {
    ctx.arc(cx, cy, radius * 0.94, 0, Math.PI * 2);
    ctx.fillStyle = style === 'badge' ? primary : 'transparent';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = accent;
    ctx.stroke();
  }

  // Inner circle
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.74, 0, Math.PI * 2);
  ctx.strokeStyle = style === 'minimal' ? primary : '#ffffff';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Text
  ctx.fillStyle = style === 'minimal' ? primary : '#ffffff';
  ctx.font = `700 ${Math.max(11, Math.round(radius * 0.22))}px "Inter", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const words = (label || 'OFFICIAL SEAL').toUpperCase().split(/\s+/).slice(0, 2);
  if (words.length === 1) {
    ctx.fillText(words[0], cx, cy);
  } else {
    ctx.fillText(words[0], cx, cy - radius * 0.14);
    ctx.fillText(words[1], cx, cy + radius * 0.14);
  }
  ctx.restore();
}

export async function renderCertificateToCanvas(
  canvas: HTMLCanvasElement,
  data: CertificateData,
  scale = 1
): Promise<void> {
  const tpl =
    CERTIFICATE_TEMPLATES.find((t) => t.id === data.templateId) || CERTIFICATE_TEMPLATES[0];
  const fontOpt = CERTIFICATE_FONT_OPTIONS.find((f) => f.id === data.fontOptionId);
  const titleFont = fontOpt?.titleFont || tpl.titleFont;
  const nameFont = fontOpt?.nameFont || tpl.nameFont;
  const bodyFont = fontOpt?.bodyFont || tpl.bodyFont;

  const primary = data.primaryColorOverride || tpl.primaryColor;
  const accent = data.accentColorOverride || tpl.accentColor;

  const dims = getCertificateDimensions(data.paperSize, data.orientation, scale);
  canvas.width = dims.width;
  canvas.height = dims.height;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const W = dims.width;
  const H = dims.height;
  const isPortrait = H > W;
  const pad = Math.round(Math.min(W, H) * 0.055);

  // Background
  ctx.fillStyle = tpl.bgColor;
  ctx.fillRect(0, 0, W, H);

  // Subtle decorative background watermark circles
  ctx.save();
  ctx.globalAlpha = tpl.darkMode ? 0.045 : 0.035;
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  for (let r = 1; r <= 3; r++) {
    ctx.beginPath();
    ctx.arc(W / 2, H / 2, Math.min(W, H) * (0.18 + r * 0.11), 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // Compute content bounds (ribbon-left / split-panel shifts center slightly right)
  let contentLeft = pad + 44;
  let contentRight = W - pad - 44;
  let contentTop = pad + 36;
  const contentBottom = H - pad - 36;

  // Draw Border / Theme Geometry
  ctx.save();
  switch (tpl.borderStyle) {
    case 'ribbon-left':
    case 'split-panel': {
      const sideW = Math.round(W * (tpl.borderStyle === 'split-panel' ? 0.22 : 0.13));
      ctx.fillStyle = tpl.secondaryBg || primary;
      ctx.fillRect(0, 0, sideW, H);
      ctx.fillStyle = accent;
      ctx.fillRect(sideW, 0, 10, H);
      // Outer subtle border on right
      ctx.strokeStyle = accent;
      ctx.globalAlpha = 0.35;
      ctx.lineWidth = 2;
      ctx.strokeRect(sideW + 28, 28, W - sideW - 56, H - 56);
      contentLeft = sideW + 64;
      contentRight = W - 64;
      break;
    }
    case 'ribbon-top': {
      const topH = Math.round(H * 0.14);
      ctx.fillStyle = tpl.secondaryBg || primary;
      ctx.fillRect(0, 0, W, topH);
      ctx.fillStyle = accent;
      ctx.fillRect(0, topH, W, 10);
      ctx.strokeStyle = primary;
      ctx.globalAlpha = 0.25;
      ctx.lineWidth = 2;
      ctx.strokeRect(pad * 0.7, topH + 28, W - pad * 1.4, H - topH - 28 - pad * 0.7);
      contentTop = topH + 54;
      break;
    }
    case 'gradient-band': {
      const grad = ctx.createLinearGradient(0, 0, W, 0);
      grad.addColorStop(0, tpl.secondaryBg || primary);
      grad.addColorStop(1, accent);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, 28);
      ctx.fillRect(0, H - 28, W, 28);
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2;
      ctx.strokeRect(pad * 0.75, 52, W - pad * 1.5, H - 104);
      break;
    }
    case 'swiss-minimal': {
      ctx.fillStyle = accent;
      ctx.fillRect(pad, pad, 14, H - pad * 2);
      ctx.strokeStyle = primary;
      ctx.lineWidth = 2;
      ctx.strokeRect(pad, pad, W - pad * 2, H - pad * 2);
      contentLeft = pad + 72;
      break;
    }
    case 'art-deco': {
      ctx.strokeStyle = accent;
      ctx.lineWidth = 5;
      ctx.strokeRect(pad, pad, W - pad * 2, H - pad * 2);
      ctx.lineWidth = 1.5;
      ctx.strokeRect(pad + 14, pad + 14, W - (pad + 14) * 2, H - (pad + 14) * 2);
      // Stepped corners
      const s = 48;
      const corners = [
        [pad, pad, 1, 1],
        [W - pad, pad, -1, 1],
        [pad, H - pad, 1, -1],
        [W - pad, H - pad, -1, -1],
      ];
      ctx.lineWidth = 3;
      for (const [x, y, dx, dy] of corners) {
        ctx.beginPath();
        ctx.moveTo(x + dx * s, y);
        ctx.lineTo(x + dx * s, y + dy * (s * 0.5));
        ctx.lineTo(x + dx * (s * 0.5), y + dy * (s * 0.5));
        ctx.lineTo(x + dx * (s * 0.5), y + dy * s);
        ctx.lineTo(x, y + dy * s);
        ctx.stroke();
      }
      break;
    }
    case 'tech-circuit': {
      ctx.strokeStyle = accent;
      ctx.lineWidth = 3;
      ctx.strokeRect(pad, pad, W - pad * 2, H - pad * 2);
      ctx.globalAlpha = 0.5;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([12, 8]);
      ctx.strokeRect(pad + 14, pad + 14, W - (pad + 14) * 2, H - (pad + 14) * 2);
      ctx.setLineDash([]);
      // Glowing corner nodes
      ctx.globalAlpha = 1;
      ctx.fillStyle = accent;
      for (const [cx, cy] of [
        [pad, pad],
        [W - pad, pad],
        [pad, H - pad],
        [W - pad, H - pad],
      ]) {
        ctx.beginPath();
        ctx.arc(cx, cy, 8, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'botanical-arch': {
      ctx.strokeStyle = primary;
      ctx.lineWidth = 3;
      ctx.strokeRect(pad, pad, W - pad * 2, H - pad * 2);
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(pad + 16, pad + 16, W - (pad + 16) * 2, H - (pad + 16) * 2, 42);
      ctx.stroke();
      break;
    }
    case 'editorial-rule': {
      ctx.strokeStyle = primary;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(pad, pad);
      ctx.lineTo(W - pad, pad);
      ctx.moveTo(pad, H - pad);
      ctx.lineTo(W - pad, H - pad);
      ctx.stroke();
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(pad, pad + 12);
      ctx.lineTo(W - pad, pad + 12);
      ctx.moveTo(pad, H - pad - 12);
      ctx.lineTo(W - pad, H - pad - 12);
      ctx.stroke();
      break;
    }
    case 'royal-frame':
    case 'seal-crest':
    case 'corner-flourish':
    case 'double-ornate':
    case 'classic-gold':
    default: {
      ctx.strokeStyle = primary;
      ctx.lineWidth = 10;
      ctx.strokeRect(pad, pad, W - pad * 2, H - pad * 2);
      ctx.strokeStyle = accent;
      ctx.lineWidth = 3;
      ctx.strokeRect(pad + 16, pad + 16, W - (pad + 16) * 2, H - (pad + 16) * 2);
      ctx.lineWidth = 1;
      ctx.strokeRect(pad + 24, pad + 24, W - (pad + 24) * 2, H - (pad + 24) * 2);
      // Corner diamonds
      ctx.fillStyle = accent;
      const d = 14;
      for (const [cx, cy] of [
        [pad + 16, pad + 16],
        [W - pad - 16, pad + 16],
        [pad + 16, H - pad - 16],
        [W - pad - 16, H - pad - 16],
      ]) {
        ctx.beginPath();
        ctx.moveTo(cx, cy - d);
        ctx.lineTo(cx + d, cy);
        ctx.lineTo(cx, cy + d);
        ctx.lineTo(cx - d, cy);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }
  }
  ctx.restore();

  const centerX = (contentLeft + contentRight) / 2;
  const maxTextW = contentRight - contentLeft - 40;
  let cursorY = contentTop + (isPortrait ? 44 : 26);

  // Optional Logo
  const logoImg = await loadImageSafe(data.logoUrl);
  if (logoImg) {
    const maxLogoH = isPortrait ? 90 : 72;
    const ratio = logoImg.width / Math.max(1, logoImg.height);
    const logoH = maxLogoH;
    const logoW = Math.min(240, logoH * ratio);
    ctx.drawImage(logoImg, centerX - logoW / 2, cursorY, logoW, logoH);
    cursorY += logoH + 22;
  } else {
    cursorY += 12;
  }

  // Organization Name
  if (data.organization.trim()) {
    ctx.fillStyle = tpl.borderStyle === 'ribbon-top' ? '#ffffff' : accent;
    ctx.font = `700 ${Math.round(H * 0.022)}px ${bodyFont}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const orgY = tpl.borderStyle === 'ribbon-top' ? Math.round(H * 0.07) : cursorY;
    ctx.fillText(data.organization.trim().toUpperCase(), centerX, orgY, maxTextW);
    if (tpl.borderStyle !== 'ribbon-top') cursorY += Math.round(H * 0.048);
  }

  // Certificate Title
  ctx.fillStyle = primary;
  const titleSize = Math.round(Math.min(W, H) * (isPortrait ? 0.068 : 0.078));
  ctx.font = `700 ${titleSize}px ${titleFont}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText((data.certificateTitle || 'CERTIFICATE').toUpperCase(), centerX, cursorY + titleSize * 0.35, maxTextW);
  cursorY += titleSize + 12;

  // Subtitle
  if (data.subtitle.trim()) {
    ctx.fillStyle = accent;
    const subSize = Math.round(Math.min(W, H) * 0.029);
    ctx.font = `700 ${subSize}px ${bodyFont}`;
    ctx.fillText(data.subtitle.trim().toUpperCase(), centerX, cursorY + subSize * 0.3, maxTextW);
    cursorY += subSize + 24;
  }

  // Ornamental divider
  ctx.save();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  const ruleW = Math.min(340, maxTextW * 0.34);
  ctx.beginPath();
  ctx.moveTo(centerX - ruleW / 2, cursorY);
  ctx.lineTo(centerX - 18, cursorY);
  ctx.moveTo(centerX + 18, cursorY);
  ctx.lineTo(centerX + ruleW / 2, cursorY);
  ctx.stroke();
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(centerX, cursorY, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  cursorY += Math.round(H * 0.052);

  // "This certificate is proudly presented to"
  ctx.fillStyle = tpl.mutedColor;
  const labelSize = Math.round(Math.min(W, H) * 0.025);
  ctx.font = `500 ${labelSize}px ${bodyFont}`;
  ctx.fillText(
    data.presentedToLabel || 'THIS CERTIFICATE IS PROUDLY PRESENTED TO',
    centerX,
    cursorY,
    maxTextW
  );
  cursorY += Math.round(H * 0.088);

  // Recipient Name (Hero typography)
  ctx.fillStyle = tpl.textColor;
  const nameSize = Math.round(Math.min(W, H) * (isPortrait ? 0.075 : 0.086));
  ctx.font = `${nameFont.includes('italic') ? '' : '700 '}${nameSize}px ${nameFont}`;
  ctx.fillText(data.recipientName || 'Recipient Name', centerX, cursorY, maxTextW);

  // Subtle underline under name
  const measuredNameW = Math.min(maxTextW * 0.85, Math.max(320, ctx.measureText(data.recipientName || 'Recipient Name').width + 64));
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(centerX - measuredNameW / 2, cursorY + nameSize * 0.56);
  ctx.lineTo(centerX + measuredNameW / 2, cursorY + nameSize * 0.56);
  ctx.stroke();
  cursorY += nameSize * 0.56 + Math.round(H * 0.055);

  // Description + Course/Award
  const bodySize = Math.round(Math.min(W, H) * 0.026);
  ctx.fillStyle = tpl.mutedColor;
  ctx.font = `400 ${bodySize}px ${bodyFont}`;
  const descLines = wrapLines(ctx, data.description || '', maxTextW * 0.84, 3);
  for (const line of descLines) {
    ctx.fillText(line, centerX, cursorY, maxTextW * 0.88);
    cursorY += bodySize * 1.48;
  }

  if (data.courseOrAward.trim()) {
    cursorY += 6;
    ctx.fillStyle = primary;
    const courseSize = Math.round(Math.min(W, H) * 0.036);
    ctx.font = `700 ${courseSize}px ${titleFont}`;
    ctx.fillText(data.courseOrAward.trim(), centerX, cursorY + courseSize * 0.3, maxTextW * 0.9);
    cursorY += courseSize + 14;
  }

  if (data.gradeOrHours?.trim()) {
    ctx.fillStyle = accent;
    ctx.font = `700 ${Math.round(Math.min(W, H) * 0.022)}px ${bodyFont}`;
    ctx.fillText(data.gradeOrHours.trim(), centerX, cursorY + 8, maxTextW);
  }

  // Bottom Row: Signer 1 | Seal | Signer 2
  const sigY = contentBottom - Math.round(H * 0.115);
  const sigLineW = Math.min(280, (contentRight - contentLeft) * 0.25);
  const leftSigX = contentLeft + (contentRight - contentLeft) * 0.2;
  const rightSigX = contentLeft + (contentRight - contentLeft) * 0.8;

  const [sig1Img, sig2Img] = await Promise.all([
    loadImageSafe(data.signer1Image),
    loadImageSafe(data.signer2Image),
  ]);

  const drawSignatureSlot = (
    cx: number,
    name: string,
    title: string,
    img: HTMLImageElement | null
  ) => {
    if (!name.trim() && !title.trim() && !img) return;
    if (img) {
      const sh = 56;
      const sw = Math.min(sigLineW - 10, sh * (img.width / Math.max(1, img.height)));
      ctx.drawImage(img, cx - sw / 2, sigY - sh - 8, sw, sh);
    } else if (name.trim()) {
      ctx.fillStyle = primary;
      ctx.font = `italic ${Math.round(Math.min(W, H) * 0.038)}px "Brush Script MT", "Segoe Script", Georgia, serif`;
      ctx.fillText(name.trim(), cx, sigY - 26, sigLineW);
    }
    ctx.strokeStyle = tpl.mutedColor;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(cx - sigLineW / 2, sigY);
    ctx.lineTo(cx + sigLineW / 2, sigY);
    ctx.stroke();

    ctx.fillStyle = tpl.textColor;
    ctx.font = `700 ${Math.round(Math.min(W, H) * 0.021)}px ${bodyFont}`;
    ctx.fillText(name.trim(), cx, sigY + 22, sigLineW + 20);

    ctx.fillStyle = tpl.mutedColor;
    ctx.font = `500 ${Math.round(Math.min(W, H) * 0.017)}px ${bodyFont}`;
    ctx.fillText(title.trim(), cx, sigY + 44, sigLineW + 20);
  };

  drawSignatureSlot(leftSigX, data.signer1Name, data.signer1Title, sig1Img);
  drawSignatureSlot(rightSigX, data.signer2Name, data.signer2Title, sig2Img);

  // Center Seal
  const sealR = Math.round(Math.min(W, H) * 0.068);
  drawSeal(
    ctx,
    centerX,
    sigY - 12,
    sealR,
    accent,
    primary,
    data.sealText || 'VERIFIED AWARD',
    tpl.sealStyle
  );

  // Footer metadata: Date & Certificate ID
  const metaY = contentBottom - 8;
  ctx.fillStyle = tpl.mutedColor;
  ctx.font = `600 ${Math.round(Math.min(W, H) * 0.0165)}px ${bodyFont}`;
  ctx.textAlign = 'left';
  if (data.dateText.trim()) {
    ctx.fillText(`Issued: ${data.dateText.trim()}`, contentLeft, metaY);
  }
  ctx.textAlign = 'right';
  if (data.certificateId.trim()) {
    ctx.fillText(`ID: ${data.certificateId.trim()}`, contentRight - (data.includeQr ? 112 : 0), metaY);
  }

  // Optional Verification QR Code
  if (data.includeQr) {
    try {
      const verifyTarget = data.qrBaseUrl.trim()
        ? `${data.qrBaseUrl.trim().replace(/\/$/, '')}?id=${encodeURIComponent(data.certificateId || 'CERT')}&name=${encodeURIComponent(data.recipientName || '')}`
        : `Certificate ID: ${data.certificateId || 'CERT'} | Recipient: ${data.recipientName || 'Recipient'} | Issuer: ${data.organization || 'PaperLink'}`;
      const qrDataUrl = await QRCode.toDataURL(verifyTarget, {
        width: 180,
        margin: 1,
        color: { dark: '#0f172a', light: '#ffffff' },
      });
      const qrImg = await loadImageSafe(qrDataUrl);
      if (qrImg) {
        const qSize = Math.round(Math.min(W, H) * 0.092);
        const qx = contentRight - qSize;
        const qy = contentBottom - qSize - 2;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(qx - 4, qy - 4, qSize + 8, qSize + 8);
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(qx - 4, qy - 4, qSize + 8, qSize + 8);
        ctx.drawImage(qrImg, qx, qy, qSize, qSize);
      }
    } catch {
      // Skip QR on encode failure
    }
  }
}

export async function exportSingleCertificatePng(data: CertificateData): Promise<Blob> {
  const canvas = document.createElement('canvas');
  await renderCertificateToCanvas(canvas, data, 1.25);
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Failed to generate PNG.'))),
      'image/png',
      1
    );
  });
}

export async function exportSingleCertificatePdf(data: CertificateData): Promise<Uint8Array> {
  const canvas = document.createElement('canvas');
  await renderCertificateToCanvas(canvas, data, 1.25);
  const pngDataUrl = canvas.toDataURL('image/png', 1);
  const pngBytes = Uint8Array.from(atob(pngDataUrl.split(',')[1]), (c) => c.charCodeAt(0));

  const pdfDoc = await PDFDocument.create();
  const dims = getCertificateDimensions(data.paperSize, data.orientation, 1);
  const page = pdfDoc.addPage([dims.pdfWidth, dims.pdfHeight]);
  const embedded = await pdfDoc.embedPng(pngBytes);
  page.drawImage(embedded, { x: 0, y: 0, width: dims.pdfWidth, height: dims.pdfHeight });
  return pdfDoc.save();
}

export async function exportBulkCertificatesMergedPdf(
  baseData: CertificateData,
  recipients: BulkRecipientRow[],
  onProgress?: (current: number, total: number) => void,
  shouldCancel?: () => boolean
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const dims = getCertificateDimensions(baseData.paperSize, baseData.orientation, 1);
  const canvas = document.createElement('canvas');

  for (let i = 0; i < recipients.length; i++) {
    if (shouldCancel?.()) throw new Error('Bulk export canceled.');
    const r = recipients[i];
    const rowData: CertificateData = {
      ...baseData,
      recipientName: r.recipientName,
      courseOrAward: r.courseOrAward || baseData.courseOrAward,
      dateText: r.dateText || baseData.dateText,
      certificateId: r.certificateId || `${baseData.certificateId || 'CERT'}-${String(i + 1).padStart(3, '0')}`,
      gradeOrHours: r.gradeOrHours ?? baseData.gradeOrHours,
    };
    await renderCertificateToCanvas(canvas, rowData, 1.0);
    const jpgDataUrl = canvas.toDataURL('image/jpeg', 0.94);
    const jpgBytes = Uint8Array.from(atob(jpgDataUrl.split(',')[1]), (c) => c.charCodeAt(0));
    const embedded = await pdfDoc.embedJpg(jpgBytes);
    const page = pdfDoc.addPage([dims.pdfWidth, dims.pdfHeight]);
    page.drawImage(embedded, { x: 0, y: 0, width: dims.pdfWidth, height: dims.pdfHeight });
    onProgress?.(i + 1, recipients.length);
  }

  return pdfDoc.save();
}

export async function exportBulkCertificatesZip(
  baseData: CertificateData,
  recipients: BulkRecipientRow[],
  format: 'pdf' | 'png',
  onProgress?: (current: number, total: number) => void,
  shouldCancel?: () => boolean
): Promise<Blob> {
  const zip = new JSZip();
  const canvas = document.createElement('canvas');
  const dims = getCertificateDimensions(baseData.paperSize, baseData.orientation, 1);

  for (let i = 0; i < recipients.length; i++) {
    if (shouldCancel?.()) throw new Error('Bulk export canceled.');
    const r = recipients[i];
    const certId = r.certificateId || `${baseData.certificateId || 'CERT'}-${String(i + 1).padStart(3, '0')}`;
    const safeName = r.recipientName.replace(/[^a-zA-Z0-9_\- ]+/g, '').trim().replace(/\s+/g, '_') || `Recipient_${i + 1}`;
    const rowData: CertificateData = {
      ...baseData,
      recipientName: r.recipientName,
      courseOrAward: r.courseOrAward || baseData.courseOrAward,
      dateText: r.dateText || baseData.dateText,
      certificateId: certId,
      gradeOrHours: r.gradeOrHours ?? baseData.gradeOrHours,
    };

    await renderCertificateToCanvas(canvas, rowData, 1.0);
    if (format === 'png') {
      const pngDataUrl = canvas.toDataURL('image/png', 1);
      zip.file(`${String(i + 1).padStart(3, '0')}_${safeName}.png`, pngDataUrl.split(',')[1], {
        base64: true,
      });
    } else {
      const jpgDataUrl = canvas.toDataURL('image/jpeg', 0.94);
      const jpgBytes = Uint8Array.from(atob(jpgDataUrl.split(',')[1]), (c) => c.charCodeAt(0));
      const pdf = await PDFDocument.create();
      const page = pdf.addPage([dims.pdfWidth, dims.pdfHeight]);
      const img = await pdf.embedJpg(jpgBytes);
      page.drawImage(img, { x: 0, y: 0, width: dims.pdfWidth, height: dims.pdfHeight });
      const pdfBytes = await pdf.save();
      zip.file(`${String(i + 1).padStart(3, '0')}_${safeName}.pdf`, pdfBytes);
    }

    onProgress?.(i + 1, recipients.length);
  }

  return zip.generateAsync({ type: 'blob' });
}
