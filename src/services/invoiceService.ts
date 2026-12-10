import QRCode from 'qrcode';

export type InvoicePaymentStatus = 'paid' | 'partial' | 'pending';
export type InvoiceDiscountType = 'flat' | 'percent';
export type InvoiceThemeId =
  | 'cobalt'
  | 'slate'
  | 'emerald'
  | 'indigo'
  | 'mono';

export interface InvoiceTheme {
  id: InvoiceThemeId;
  name: string;
  primary: string;
  accent: string;
  softBg: string;
}

export const INVOICE_THEMES: InvoiceTheme[] = [
  { id: 'cobalt', name: 'Classic Blue', primary: '#1D4ED8', accent: '#2563EB', softBg: '#EFF6FF' },
  { id: 'slate', name: 'Executive Slate', primary: '#0F172A', accent: '#334155', softBg: '#F1F5F9' },
  { id: 'emerald', name: 'Emerald', primary: '#047857', accent: '#10B981', softBg: '#ECFDF5' },
  { id: 'indigo', name: 'Royal Indigo', primary: '#4338CA', accent: '#6366F1', softBg: '#EEF2FF' },
  { id: 'mono', name: 'Minimal Black', primary: '#18181B', accent: '#52525B', softBg: '#F4F4F5' },
];

export interface InvoiceCurrency {
  code: string;
  symbol: string;
  label: string;
}

export const INVOICE_CURRENCIES: InvoiceCurrency[] = [
  { code: 'USD', symbol: '$', label: 'USD ($)' },
  { code: 'PKR', symbol: 'Rs ', label: 'PKR (Rs)' },
  { code: 'EUR', symbol: '€', label: 'EUR (€)' },
  { code: 'GBP', symbol: '£', label: 'GBP (£)' },
  { code: 'AED', symbol: 'AED ', label: 'AED' },
  { code: 'SAR', symbol: 'SAR ', label: 'SAR' },
  { code: 'INR', symbol: '₹', label: 'INR (₹)' },
  { code: 'CAD', symbol: 'C$', label: 'CAD (C$)' },
  { code: 'AUD', symbol: 'A$', label: 'AUD (A$)' },
];

export const PAYMENT_METHODS = [
  'Bank Transfer',
  'Cash',
  'Credit / Debit Card',
  'Mobile Wallet',
  'Online Transfer',
  'Cheque',
];

export interface InvoiceLineItem {
  id: string;
  description: string;
  quantity: number;
  unitPrice: number;
}

export interface InvoiceData {
  themeId: InvoiceThemeId;
  invoiceNumber: string;
  receiptNumber: string;
  issueDate: string;
  dueDate: string;
  paymentDate: string;
  currency: string;
  paymentStatus: InvoicePaymentStatus;
  paymentMethod: string;
  transactionRef: string;

  // Sender / Business (auto-filled from profile if available)
  businessName: string;
  senderName: string;
  senderRole: string;
  senderEmail: string;
  senderPhone: string;
  senderAddress: string;
  senderTaxId: string;
  logoUrl?: string;
  signatureUrl?: string;

  // Client / Bill To
  clientName: string;
  clientCompany: string;
  clientEmail: string;
  clientPhone: string;
  clientAddress: string;

  // Items & Pricing
  items: InvoiceLineItem[];
  taxPercent: number;
  discountType: InvoiceDiscountType;
  discountValue: number;
  amountPaid: number;

  // Footer
  paymentInstructions: string;
  notes: string;
  paymentQrLink: string;
}

export interface InvoiceSavedPreset {
  id: string;
  name: string;
  createdAt: number;
  isBuiltIn?: boolean;
  data: Partial<InvoiceData>;
}

export interface InvoiceTotals {
  subtotal: number;
  discountAmount: number;
  taxableAmount: number;
  taxAmount: number;
  grandTotal: number;
  amountPaid: number;
  balanceDue: number;
}

/**
 * Clean configuration presets (theme, currency, default tax/payment mode)
 * with NO fabricated mock items, amounts, or bank account numbers.
 */
export const BUILTIN_INVOICE_PRESETS: InvoiceSavedPreset[] = [
  {
    id: 'builtin-standard',
    name: 'Standard Blue',
    createdAt: 0,
    isBuiltIn: true,
    data: {
      themeId: 'cobalt',
      currency: 'USD',
      taxPercent: 0,
      paymentMethod: 'Bank Transfer',
      paymentStatus: 'paid',
    },
  },
  {
    id: 'builtin-retail-pos',
    name: 'Retail / Cash POS',
    createdAt: 0,
    isBuiltIn: true,
    data: {
      themeId: 'slate',
      currency: 'PKR',
      taxPercent: 0,
      paymentMethod: 'Cash',
      paymentStatus: 'paid',
    },
  },
  {
    id: 'builtin-taxed-service',
    name: 'Service + Tax',
    createdAt: 0,
    isBuiltIn: true,
    data: {
      themeId: 'indigo',
      currency: 'USD',
      taxPercent: 5,
      paymentMethod: 'Bank Transfer',
      paymentStatus: 'paid',
    },
  },
  {
    id: 'builtin-corporate',
    name: 'Corporate Net-15',
    createdAt: 0,
    isBuiltIn: true,
    data: {
      themeId: 'slate',
      currency: 'USD',
      taxPercent: 0,
      paymentMethod: 'Bank Transfer',
      paymentStatus: 'pending',
    },
  },
  {
    id: 'builtin-minimal',
    name: 'Minimal Mono',
    createdAt: 0,
    isBuiltIn: true,
    data: {
      themeId: 'mono',
      currency: 'USD',
      taxPercent: 0,
      paymentMethod: 'Cash',
      paymentStatus: 'paid',
    },
  },
];

const CUSTOM_PRESETS_KEY = 'paperlink_invoice_custom_presets_v1';

export function loadCustomInvoicePresets(): InvoiceSavedPreset[] {
  try {
    const raw = localStorage.getItem(CUSTOM_PRESETS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCustomInvoicePresets(list: InvoiceSavedPreset[]): void {
  try {
    localStorage.setItem(CUSTOM_PRESETS_KEY, JSON.stringify(list.slice(0, 20)));
  } catch {
    // ignore quota errors
  }
}

export function getCurrencySymbol(code: string): string {
  return INVOICE_CURRENCIES.find((c) => c.code === code)?.symbol || `${code} `;
}

export function formatMoney(amount: number, currencyCode: string): string {
  const sym = getCurrencySymbol(currencyCode);
  const safe = Number.isFinite(amount) ? amount : 0;
  const formatted = safe.toLocaleString('en-US', {
    minimumFractionDigits: currencyCode === 'PKR' ? 0 : 2,
    maximumFractionDigits: 2,
  });
  return `${sym}${formatted}`;
}

export function calculateInvoiceTotals(data: InvoiceData): InvoiceTotals {
  const subtotal = data.items.reduce((sum, item) => {
    const qty = Math.max(0, Number(item.quantity) || 0);
    const price = Math.max(0, Number(item.unitPrice) || 0);
    return sum + qty * price;
  }, 0);

  const rawDiscount = Math.max(0, Number(data.discountValue) || 0);
  const discountAmount =
    data.discountType === 'percent'
      ? Math.min(subtotal, (subtotal * Math.min(100, rawDiscount)) / 100)
      : Math.min(subtotal, rawDiscount);

  const taxableAmount = Math.max(0, subtotal - discountAmount);
  const taxPct = Math.max(0, Math.min(100, Number(data.taxPercent) || 0));
  const taxAmount = (taxableAmount * taxPct) / 100;
  const grandTotal = taxableAmount + taxAmount;

  let amountPaid = 0;
  if (data.paymentStatus === 'paid') {
    amountPaid = grandTotal;
  } else if (data.paymentStatus === 'partial') {
    amountPaid = Math.max(0, Math.min(grandTotal, Number(data.amountPaid) || 0));
  } else {
    amountPaid = 0;
  }

  const balanceDue = Math.max(0, grandTotal - amountPaid);

  return {
    subtotal,
    discountAmount,
    taxableAmount,
    taxAmount,
    grandTotal,
    amountPaid,
    balanceDue,
  };
}

export function buildShortShareMessage(data: InvoiceData): string {
  const totals = calculateInvoiceTotals(data);
  const from = data.businessName.trim() || data.senderName.trim() || 'Us';
  const to = data.clientName.trim() || data.clientCompany.trim() || 'Customer';
  const statusLabel =
    data.paymentStatus === 'paid'
      ? 'Paid'
      : data.paymentStatus === 'partial'
      ? `Partial (Balance ${formatMoney(totals.balanceDue, data.currency)})`
      : `Due (${formatMoney(totals.balanceDue, data.currency)})`;

  const lines = [
    `Hi ${to},`,
    ``,
    `Attached is Invoice ${data.invoiceNumber} & Receipt ${data.receiptNumber} from ${from}.`,
    `• Total: ${formatMoney(totals.grandTotal, data.currency)}`,
    `• Paid: ${formatMoney(totals.amountPaid, data.currency)}`,
    ...(totals.balanceDue > 0
      ? [`• Balance Due: ${formatMoney(totals.balanceDue, data.currency)}`]
      : []),
    `• Status: ${statusLabel}`,
    `• Date: ${data.issueDate}`,
    ``,
    `Thank you!`,
    `— ${from}`,
  ];
  return lines.join('\n');
}

export function getTodayIso(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getPlusDaysIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function createDefaultInvoiceNumber(): string {
  const y = new Date().getFullYear();
  const seq = String(Math.floor(100 + Math.random() * 899));
  return `INV-${y}-${seq}`;
}

export function receiptNumberFromInvoice(invNo: string): string {
  const trimmed = (invNo || '').trim();
  if (!trimmed) return `RCP-${new Date().getFullYear()}-001`;
  if (/^INV/i.test(trimmed)) return trimmed.replace(/^INV/i, 'RCP');
  return `RCP-${trimmed}`;
}

// ---------------------------------------------------------------------------
// Canvas Helpers
// ---------------------------------------------------------------------------
const PAGE_W = 1240;
const PAGE_H = 1754;
const RECEIPT_W = 576; // Authentic 80mm thermal printer width (~183 DPI)
const FONT_SANS = '"Inter", "Plus Jakarta Sans", system-ui, -apple-system, "Segoe UI", sans-serif';
const FONT_MONO = '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';

function loadImageSafe(src?: string): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 4
): string[] {
  const paragraphs = (text || '').split(/\r?\n/);
  const lines: string[] = [];
  for (const para of paragraphs) {
    const words = para.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      if (lines.length < maxLines) lines.push('');
      continue;
    }
    let current = words[0];
    for (let i = 1; i < words.length; i++) {
      const candidate = `${current} ${words[i]}`;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        lines.push(current);
        if (lines.length >= maxLines) return lines;
        current = words[i];
      }
    }
    lines.push(current);
    if (lines.length >= maxLines) return lines;
  }
  return lines.slice(0, maxLines);
}

function formatDisplayDate(iso: string): string {
  if (!iso) return '—';
  const parts = iso.split('-');
  if (parts.length !== 3) return iso;
  const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric' });
}

function getTheme(id: InvoiceThemeId): InvoiceTheme {
  return INVOICE_THEMES.find((t) => t.id === id) || INVOICE_THEMES[0];
}

// ---------------------------------------------------------------------------
// 1. A4 Professional Invoice Renderer (1240 x 1754)
// ---------------------------------------------------------------------------
export async function renderInvoiceCanvas(data: InvoiceData): Promise<HTMLCanvasElement> {
  const canvas = document.createElement('canvas');
  canvas.width = PAGE_W;
  canvas.height = PAGE_H;
  const ctx = canvas.getContext('2d')!;
  const theme = getTheme(data.themeId);
  const totals = calculateInvoiceTotals(data);
  const activeItems = data.items.filter(
    (it) => it.description.trim() || (Number(it.unitPrice) || 0) > 0
  );
  const rowsToDraw = activeItems.length > 0 ? activeItems : data.items.slice(0, 1);

  const [logoImg, sigImg] = await Promise.all([
    loadImageSafe(data.logoUrl),
    loadImageSafe(data.signatureUrl),
  ]);
  let qrImg: HTMLImageElement | null = null;
  if (data.paymentQrLink?.trim()) {
    try {
      const qrUrl = await QRCode.toDataURL(data.paymentQrLink.trim(), {
        width: 180,
        margin: 1,
        color: { dark: '#0F172A', light: '#FFFFFF' },
      });
      qrImg = await loadImageSafe(qrUrl);
    } catch {
      qrImg = null;
    }
  }

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, PAGE_W, PAGE_H);

  ctx.fillStyle = theme.primary;
  ctx.fillRect(0, 0, PAGE_W, 18);

  const margin = 76;
  const contentW = PAGE_W - margin * 2;

  let y = 70;
  let textStartX = margin;

  if (logoImg) {
    const boxH = 88;
    const ratio = logoImg.width / Math.max(1, logoImg.height);
    const drawW = Math.min(180, boxH * ratio);
    const drawH = drawW / Math.max(0.1, ratio);
    ctx.drawImage(logoImg, margin, y + (boxH - drawH) / 2, drawW, drawH);
    textStartX = margin + drawW + 24;
  }

  ctx.fillStyle = '#0F172A';
  ctx.font = `800 32px ${FONT_SANS}`;
  const brandTitle = data.businessName.trim() || data.senderName.trim() || 'Invoice';
  ctx.fillText(brandTitle.slice(0, 38), textStartX, y + 32);

  ctx.fillStyle = '#475569';
  ctx.font = `500 17px ${FONT_SANS}`;
  let leftY = y + 60;
  if (data.businessName.trim() && data.senderName.trim()) {
    const byLine = data.senderRole.trim()
      ? `${data.senderName.trim()} · ${data.senderRole.trim()}`
      : data.senderName.trim();
    ctx.fillText(byLine, textStartX, leftY);
    leftY += 23;
  }
  const senderLines = [
    data.senderEmail.trim(),
    data.senderPhone.trim(),
    data.senderAddress.trim(),
    data.senderTaxId.trim() ? `Tax / Reg ID: ${data.senderTaxId.trim()}` : '',
  ].filter(Boolean);
  for (const line of senderLines.slice(0, 4)) {
    const wrapped = wrapText(ctx, line, 460, 1);
    ctx.fillText(wrapped[0] || '', textStartX, leftY);
    leftY += 22;
  }

  ctx.textAlign = 'right';
  ctx.fillStyle = theme.primary;
  ctx.font = `900 50px ${FONT_SANS}`;
  ctx.fillText('INVOICE', PAGE_W - margin, y + 42);

  ctx.fillStyle = '#334155';
  ctx.font = `700 19px ${FONT_MONO}`;
  ctx.fillText(data.invoiceNumber || 'INV-001', PAGE_W - margin, y + 74);

  const statusMap = {
    paid: { text: 'PAID', bg: '#DCFCE7', fg: '#166534', border: '#86EFAC' },
    partial: { text: 'PARTIAL', bg: '#DBEAFE', fg: '#1E40AF', border: '#93C5FD' },
    pending: { text: 'DUE', bg: '#FEE2E2', fg: '#991B1B', border: '#FCA5A5' },
  }[data.paymentStatus];
  ctx.font = `800 14px ${FONT_SANS}`;
  const pillW = ctx.measureText(statusMap.text).width + 32;
  const pillX = PAGE_W - margin - pillW;
  const pillY = y + 92;
  drawRoundedRect(ctx, pillX, pillY, pillW, 30, 15);
  ctx.fillStyle = statusMap.bg;
  ctx.fill();
  ctx.strokeStyle = statusMap.border;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = statusMap.fg;
  ctx.textAlign = 'center';
  ctx.fillText(statusMap.text, pillX + pillW / 2, pillY + 20);
  ctx.textAlign = 'left';

  y = Math.max(leftY + 24, 245);
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(margin, y);
  ctx.lineTo(PAGE_W - margin, y);
  ctx.stroke();

  y += 30;
  const billW = 590;
  const metaX = margin + billW + 30;
  const metaW = contentW - billW - 30;

  drawRoundedRect(ctx, margin, y, billW, 168, 16);
  ctx.fillStyle = '#F8FAFC';
  ctx.fill();
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = theme.primary;
  ctx.font = `800 13px ${FONT_MONO}`;
  ctx.fillText('BILL TO', margin + 26, y + 32);

  ctx.fillStyle = '#0F172A';
  ctx.font = `800 23px ${FONT_SANS}`;
  ctx.fillText((data.clientName.trim() || 'Customer').slice(0, 36), margin + 26, y + 64);

  ctx.fillStyle = '#475569';
  ctx.font = `500 16px ${FONT_SANS}`;
  let cy = y + 90;
  const clientLines = [
    data.clientCompany.trim(),
    data.clientEmail.trim(),
    data.clientPhone.trim(),
    data.clientAddress.trim(),
  ].filter(Boolean);
  for (const cl of clientLines.slice(0, 3)) {
    const w = wrapText(ctx, cl, billW - 52, 1);
    ctx.fillText(w[0] || '', margin + 26, cy);
    cy += 23;
  }

  drawRoundedRect(ctx, metaX, y, metaW, 168, 16);
  ctx.fillStyle = theme.softBg;
  ctx.fill();
  ctx.strokeStyle = `${theme.primary}33`;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const metaRows: [string, string][] = [
    ['ISSUE DATE', formatDisplayDate(data.issueDate)],
    ['DUE DATE', formatDisplayDate(data.dueDate)],
    ['METHOD', data.paymentMethod || '—'],
    ['RECEIPT #', data.receiptNumber || '—'],
  ];
  let my = y + 36;
  for (const [label, val] of metaRows) {
    ctx.fillStyle = '#64748B';
    ctx.font = `700 12px ${FONT_MONO}`;
    ctx.textAlign = 'left';
    ctx.fillText(label, metaX + 24, my);
    ctx.fillStyle = '#0F172A';
    ctx.font = `700 15px ${FONT_SANS}`;
    ctx.textAlign = 'right';
    ctx.fillText(val.slice(0, 26), metaX + metaW - 24, my);
    my += 34;
  }
  ctx.textAlign = 'left';

  y += 206;
  const colDescX = margin + 22;
  const colQtyX = margin + contentW - 360;
  const colPriceX = margin + contentW - 200;
  const colTotalX = PAGE_W - margin - 22;

  drawRoundedRect(ctx, margin, y, contentW, 48, 12);
  ctx.fillStyle = theme.primary;
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 13px ${FONT_MONO}`;
  ctx.textAlign = 'left';
  ctx.fillText('#   ITEM / DESCRIPTION', colDescX, y + 30);
  ctx.textAlign = 'right';
  ctx.fillText('QTY', colQtyX, y + 30);
  ctx.fillText('UNIT PRICE', colPriceX, y + 30);
  ctx.fillText('AMOUNT', colTotalX, y + 30);
  ctx.textAlign = 'left';

  y += 56;
  const maxVisibleRows = Math.min(rowsToDraw.length, 10);
  for (let i = 0; i < maxVisibleRows; i++) {
    const item = rowsToDraw[i];
    ctx.font = `600 17px ${FONT_SANS}`;
    const descLines = wrapText(ctx, item.description || `Item ${i + 1}`, 560, 2);
    const rowH = descLines.length > 1 ? 66 : 52;

    if (i % 2 === 1) {
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(margin, y, contentW, rowH);
    }

    ctx.fillStyle = '#94A3B8';
    ctx.font = `700 14px ${FONT_MONO}`;
    ctx.textAlign = 'left';
    ctx.fillText(String(i + 1).padStart(2, '0'), colDescX, y + 31);

    ctx.fillStyle = '#0F172A';
    ctx.font = `600 17px ${FONT_SANS}`;
    descLines.forEach((ln, li) => {
      ctx.fillText(ln, colDescX + 40, y + 31 + li * 22);
    });

    const qty = Math.max(0, Number(item.quantity) || 0);
    const unit = Math.max(0, Number(item.unitPrice) || 0);
    const lineAmt = qty * unit;

    ctx.fillStyle = '#334155';
    ctx.font = `600 16px ${FONT_MONO}`;
    ctx.textAlign = 'right';
    ctx.fillText(String(qty), colQtyX, y + 31);
    ctx.fillText(formatMoney(unit, data.currency), colPriceX, y + 31);
    ctx.fillStyle = '#0F172A';
    ctx.font = `700 16px ${FONT_MONO}`;
    ctx.fillText(formatMoney(lineAmt, data.currency), colTotalX, y + 31);

    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(margin, y + rowH);
    ctx.lineTo(PAGE_W - margin, y + rowH);
    ctx.stroke();

    y += rowH;
  }

  if (rowsToDraw.length > maxVisibleRows) {
    ctx.fillStyle = '#64748B';
    ctx.font = `italic 14px ${FONT_SANS}`;
    ctx.textAlign = 'left';
    ctx.fillText(
      `+ ${rowsToDraw.length - maxVisibleRows} additional item(s) included in total`,
      colDescX,
      y + 26
    );
    y += 38;
  }

  y += 32;
  const summaryW = 430;
  const summaryX = PAGE_W - margin - summaryW;
  const leftNotesW = contentW - summaryW - 44;

  let noteY = y;
  if (data.paymentInstructions.trim()) {
    ctx.fillStyle = theme.primary;
    ctx.font = `800 13px ${FONT_MONO}`;
    ctx.textAlign = 'left';
    ctx.fillText('PAYMENT DETAILS', margin, noteY + 14);
    noteY += 28;
    ctx.fillStyle = '#334155';
    ctx.font = `500 15px ${FONT_SANS}`;
    const pLines = wrapText(ctx, data.paymentInstructions, leftNotesW, 5);
    for (const pl of pLines) {
      ctx.fillText(pl, margin, noteY + 10);
      noteY += 22;
    }
    noteY += 18;
  }

  if (data.notes.trim()) {
    ctx.fillStyle = '#64748B';
    ctx.font = `800 13px ${FONT_MONO}`;
    ctx.textAlign = 'left';
    ctx.fillText('NOTES & TERMS', margin, noteY + 14);
    noteY += 28;
    ctx.fillStyle = '#475569';
    ctx.font = `500 15px ${FONT_SANS}`;
    const nLines = wrapText(ctx, data.notes, leftNotesW, 4);
    for (const nl of nLines) {
      ctx.fillText(nl, margin, noteY + 10);
      noteY += 22;
    }
  }

  if (qrImg) {
    const qy = Math.max(noteY + 20, y + 170);
    if (qy + 135 < PAGE_H - 180) {
      drawRoundedRect(ctx, margin, qy, 124, 124, 10);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.drawImage(qrImg, margin + 8, qy + 8, 108, 108);
      ctx.fillStyle = '#64748B';
      ctx.font = `600 12px ${FONT_MONO}`;
      ctx.fillText('SCAN TO PAY', margin + 138, qy + 56);
      ctx.fillStyle = '#0F172A';
      ctx.font = `500 13px ${FONT_SANS}`;
      const qrHint = wrapText(ctx, data.paymentQrLink.trim(), 380, 2);
      qrHint.forEach((ln, idx) => ctx.fillText(ln, margin + 138, qy + 78 + idx * 18));
    }
  }

  let sy = y + 8;
  const drawTotalRow = (label: string, value: string, bold = false, color = '#334155') => {
    ctx.textAlign = 'left';
    ctx.fillStyle = bold ? '#0F172A' : '#64748B';
    ctx.font = `${bold ? '700' : '600'} 16px ${FONT_SANS}`;
    ctx.fillText(label, summaryX + 20, sy + 18);
    ctx.textAlign = 'right';
    ctx.fillStyle = color;
    ctx.font = `${bold ? '800' : '600'} 17px ${FONT_MONO}`;
    ctx.fillText(value, summaryX + summaryW - 20, sy + 18);
    sy += 34;
  };

  drawTotalRow('Subtotal', formatMoney(totals.subtotal, data.currency));
  if (totals.discountAmount > 0) {
    const dLabel =
      data.discountType === 'percent' ? `Discount (${data.discountValue}%)` : 'Discount';
    drawTotalRow(dLabel, `- ${formatMoney(totals.discountAmount, data.currency)}`, false, '#059669');
  }
  if (totals.taxAmount > 0) {
    drawTotalRow(`Tax (${data.taxPercent}%)`, formatMoney(totals.taxAmount, data.currency));
  }

  sy += 8;
  drawRoundedRect(ctx, summaryX, sy, summaryW, 58, 12);
  ctx.fillStyle = theme.primary;
  ctx.fill();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 18px ${FONT_SANS}`;
  ctx.fillText('TOTAL AMOUNT', summaryX + 20, sy + 36);
  ctx.textAlign = 'right';
  ctx.font = `900 24px ${FONT_MONO}`;
  ctx.fillText(formatMoney(totals.grandTotal, data.currency), summaryX + summaryW - 20, sy + 37);
  sy += 74;

  drawTotalRow('Amount Paid', formatMoney(totals.amountPaid, data.currency), true, '#047857');
  drawTotalRow(
    'Balance Due',
    formatMoney(totals.balanceDue, data.currency),
    true,
    totals.balanceDue > 0 ? '#B91C1C' : '#047857'
  );
  ctx.textAlign = 'left';

  const footerTop = PAGE_H - 210;
  if (sigImg) {
    const maxSigW = 220;
    const maxSigH = 74;
    const ratio = sigImg.width / Math.max(1, sigImg.height);
    const sw = Math.min(maxSigW, maxSigH * ratio);
    const sh = sw / Math.max(0.1, ratio);
    ctx.drawImage(sigImg, PAGE_W - margin - 240 + (240 - sw) / 2, footerTop - sh + 52, sw, sh);
  }
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(PAGE_W - margin - 240, footerTop + 60);
  ctx.lineTo(PAGE_W - margin, footerTop + 60);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#0F172A';
  ctx.font = `700 15px ${FONT_SANS}`;
  ctx.fillText(
    data.senderName.trim() || data.businessName.trim() || 'Authorized Signatory',
    PAGE_W - margin - 120,
    footerTop + 84
  );
  ctx.fillStyle = '#64748B';
  ctx.font = `500 13px ${FONT_SANS}`;
  ctx.fillText(data.senderRole.trim() || 'Authorized Signature', PAGE_W - margin - 120, footerTop + 104);
  ctx.textAlign = 'left';

  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(margin, PAGE_H - 74);
  ctx.lineTo(PAGE_W - margin, PAGE_H - 74);
  ctx.stroke();

  ctx.fillStyle = '#64748B';
  ctx.font = `500 13px ${FONT_SANS}`;
  ctx.fillText(`${brandTitle}  ·  Invoice ${data.invoiceNumber}`, margin, PAGE_H - 42);
  ctx.textAlign = 'right';
  ctx.fillText(`Issued ${formatDisplayDate(data.issueDate)}`, PAGE_W - margin, PAGE_H - 42);
  ctx.textAlign = 'left';

  return canvas;
}

// ---------------------------------------------------------------------------
// 2. Authentic 80mm Black & White Thermal POS Receipt Renderer (576px wide)
//    Strictly #000000 on #FFFFFF for the SAME Customer
// ---------------------------------------------------------------------------
export async function renderReceiptCanvas(data: InvoiceData): Promise<HTMLCanvasElement> {
  const totals = calculateInvoiceTotals(data);
  const activeItems = data.items.filter(
    (it) => it.description.trim() || (Number(it.unitPrice) || 0) > 0
  );
  const rowsToDraw = activeItems.length > 0 ? activeItems : data.items.slice(0, 1);

  const [logoImg, sigImg] = await Promise.all([
    loadImageSafe(data.logoUrl),
    loadImageSafe(data.signatureUrl),
  ]);

  let qrImg: HTMLImageElement | null = null;
  if (data.paymentQrLink?.trim()) {
    try {
      const qrUrl = await QRCode.toDataURL(data.paymentQrLink.trim(), {
        width: 140,
        margin: 1,
        color: { dark: '#000000', light: '#FFFFFF' },
      });
      qrImg = await loadImageSafe(qrUrl);
    } catch {
      qrImg = null;
    }
  }

  // First pass: measure exact thermal roll height dynamically
  const padX = 28;
  const innerW = RECEIPT_W - padX * 2;
  const dummy = document.createElement('canvas').getContext('2d')!;

  let estimatedH = 38;
  if (logoImg) estimatedH += 78;
  estimatedH += 34; // Business Name
  if (data.senderAddress.trim()) estimatedH += 22;
  if (data.senderPhone.trim() || data.senderEmail.trim()) estimatedH += 22;
  if (data.senderTaxId.trim()) estimatedH += 22;
  estimatedH += 72; // Banner + dashed divider

  // Customer & Receipt Meta
  estimatedH += 26 * 4;
  if (data.clientCompany.trim()) estimatedH += 24;
  if (data.clientPhone.trim()) estimatedH += 24;
  if (data.clientAddress.trim()) estimatedH += 24;
  if (data.transactionRef.trim()) estimatedH += 24;
  estimatedH += 34; // Dashed divider + item header

  // Items
  dummy.font = `700 15px ${FONT_MONO}`;
  for (const it of rowsToDraw) {
    const lines = wrapText(dummy, it.description || 'Item', 280, 3);
    estimatedH += 28 + Math.max(0, lines.length - 1) * 19 + 22;
  }

  // Totals
  estimatedH += 44; // Dashed line + Subtotal
  if (totals.discountAmount > 0) estimatedH += 26;
  if (totals.taxAmount > 0) estimatedH += 26;
  estimatedH += 94; // Bold Total + Paid + Balance
  estimatedH += 80; // B&W Stamp box
  if (sigImg) estimatedH += 82;
  if (qrImg) estimatedH += 146;
  if (data.notes.trim()) estimatedH += 66;
  estimatedH += 110; // Barcode strip + Thank you footer + tear edge

  const totalH = Math.max(820, estimatedH);
  const canvas = document.createElement('canvas');
  canvas.width = RECEIPT_W;
  canvas.height = totalH;
  const ctx = canvas.getContext('2d')!;

  // Pure white paper & pure black ink
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, RECEIPT_W, totalH);
  ctx.fillStyle = '#000000';
  ctx.strokeStyle = '#000000';

  const drawDashedLine = (lineY: number, thick = false) => {
    ctx.save();
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = thick ? 2 : 1.5;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.moveTo(padX, lineY);
    ctx.lineTo(RECEIPT_W - padX, lineY);
    ctx.stroke();
    ctx.restore();
  };

  let y = 34;

  // Optional B&W grayscale logo centered
  if (logoImg) {
    const ratio = logoImg.width / Math.max(1, logoImg.height);
    const drawH = 60;
    const drawW = Math.min(160, drawH * ratio);
    ctx.save();
    ctx.filter = 'grayscale(100%) contrast(135%)';
    ctx.drawImage(logoImg, (RECEIPT_W - drawW) / 2, y, drawW, drawH);
    ctx.restore();
    y += 74;
  }

  // Centered Business Header
  const brandTitle = (data.businessName.trim() || data.senderName.trim() || 'STORE RECEIPT').toUpperCase();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#000000';
  ctx.font = `900 22px ${FONT_MONO}`;
  ctx.fillText(brandTitle.slice(0, 32), RECEIPT_W / 2, y + 20);
  y += 30;

  ctx.font = `500 13px ${FONT_MONO}`;
  if (data.senderAddress.trim()) {
    ctx.fillText(data.senderAddress.trim().slice(0, 44), RECEIPT_W / 2, y + 12);
    y += 20;
  }
  const contactLine = [data.senderPhone.trim(), data.senderEmail.trim()].filter(Boolean).join(' | ');
  if (contactLine) {
    ctx.fillText(contactLine.slice(0, 46), RECEIPT_W / 2, y + 12);
    y += 20;
  }
  if (data.senderTaxId.trim()) {
    ctx.fillText(`TAX ID: ${data.senderTaxId.trim()}`, RECEIPT_W / 2, y + 12);
    y += 20;
  }

  y += 10;
  // Crisp Inverted B&W Banner: 80mm Official Receipt
  ctx.fillStyle = '#000000';
  ctx.fillRect(padX, y, innerW, 38);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `900 16px ${FONT_MONO}`;
  ctx.fillText('OFFICIAL PAYMENT RECEIPT', RECEIPT_W / 2, y + 25);
  ctx.fillStyle = '#000000';
  ctx.textAlign = 'left';

  y += 58;
  const drawPair = (label: string, val: string) => {
    ctx.font = `600 13px ${FONT_MONO}`;
    ctx.textAlign = 'left';
    ctx.fillText(label, padX, y);
    ctx.font = `800 13px ${FONT_MONO}`;
    ctx.textAlign = 'right';
    ctx.fillText((val || '—').slice(0, 28), RECEIPT_W - padX, y);
    ctx.textAlign = 'left';
    y += 23;
  };

  drawPair('RECEIPT #:', data.receiptNumber || 'RCP-001');
  drawPair('INVOICE #:', data.invoiceNumber || 'INV-001');
  drawPair('DATE:', formatDisplayDate(data.paymentDate || data.issueDate));
  drawPair('CUSTOMER:', data.clientName.trim() || 'Walk-in Customer');
  if (data.clientCompany.trim()) drawPair('COMPANY:', data.clientCompany.trim());
  if (data.clientPhone.trim()) drawPair('PHONE:', data.clientPhone.trim());
  if (data.clientAddress.trim()) drawPair('ADDRESS:', data.clientAddress.trim());
  drawPair('PAY METHOD:', data.paymentMethod || 'Cash');
  if (data.transactionRef.trim()) drawPair('TXN REF:', data.transactionRef.trim());

  y += 4;
  drawDashedLine(y, true);
  y += 22;

  // Item Table Header
  ctx.font = `800 13px ${FONT_MONO}`;
  ctx.textAlign = 'left';
  ctx.fillText('ITEM', padX, y);
  ctx.textAlign = 'right';
  ctx.fillText('TOTAL', RECEIPT_W - padX, y);
  ctx.textAlign = 'left';
  y += 10;
  drawDashedLine(y);
  y += 22;

  // Item Rows
  for (let i = 0; i < rowsToDraw.length; i++) {
    const it = rowsToDraw[i];
    const qty = Math.max(0, Number(it.quantity) || 0);
    const rate = Math.max(0, Number(it.unitPrice) || 0);
    const amt = qty * rate;

    ctx.font = `700 14px ${FONT_MONO}`;
    const descLines = wrapText(ctx, it.description || `Item ${i + 1}`, 320, 3);
    for (const dl of descLines) {
      ctx.fillText(dl, padX, y);
      y += 19;
    }

    ctx.font = `500 13px ${FONT_MONO}`;
    ctx.textAlign = 'left';
    ctx.fillText(`  ${qty} x ${formatMoney(rate, data.currency)}`, padX, y);
    ctx.font = `800 14px ${FONT_MONO}`;
    ctx.textAlign = 'right';
    ctx.fillText(formatMoney(amt, data.currency), RECEIPT_W - padX, y);
    ctx.textAlign = 'left';
    y += 25;
  }

  drawDashedLine(y, true);
  y += 24;

  // Totals Section
  const drawTotal = (label: string, val: string, isGrand = false) => {
    ctx.font = `${isGrand ? '900 19px' : '600 14px'} ${FONT_MONO}`;
    ctx.textAlign = 'left';
    ctx.fillText(label, padX, y);
    ctx.font = `${isGrand ? '900 20px' : '700 14px'} ${FONT_MONO}`;
    ctx.textAlign = 'right';
    ctx.fillText(val, RECEIPT_W - padX, y);
    ctx.textAlign = 'left';
    y += isGrand ? 30 : 24;
  };

  drawTotal('SUBTOTAL', formatMoney(totals.subtotal, data.currency));
  if (totals.discountAmount > 0) {
    drawTotal('DISCOUNT', `- ${formatMoney(totals.discountAmount, data.currency)}`);
  }
  if (totals.taxAmount > 0) {
    drawTotal(`TAX (${data.taxPercent}%)`, formatMoney(totals.taxAmount, data.currency));
  }

  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(padX, y - 6);
  ctx.lineTo(RECEIPT_W - padX, y - 6);
  ctx.stroke();
  y += 18;

  drawTotal('TOTAL', formatMoney(totals.grandTotal, data.currency), true);
  drawTotal('AMOUNT PAID', formatMoney(totals.amountPaid, data.currency));
  drawTotal('BALANCE DUE', formatMoney(totals.balanceDue, data.currency));

  y += 10;
  // Monochrome Status Stamp Box
  const statusText =
    data.paymentStatus === 'paid'
      ? '** PAID IN FULL **'
      : data.paymentStatus === 'partial'
      ? '** PARTIAL PAYMENT **'
      : '** PAYMENT DUE **';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(padX + 52, y, innerW - 104, 42);
  ctx.textAlign = 'center';
  ctx.font = `900 16px ${FONT_MONO}`;
  ctx.fillText(statusText, RECEIPT_W / 2, y + 27);
  ctx.textAlign = 'left';
  y += 62;

  if (sigImg) {
    const ratio = sigImg.width / Math.max(1, sigImg.height);
    const sw = Math.min(160, 48 * ratio);
    const sh = sw / Math.max(0.1, ratio);
    ctx.save();
    ctx.filter = 'grayscale(100%) contrast(150%)';
    ctx.drawImage(sigImg, (RECEIPT_W - sw) / 2, y, sw, sh);
    ctx.restore();
    y += sh + 6;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(RECEIPT_W / 2 - 90, y);
    ctx.lineTo(RECEIPT_W / 2 + 90, y);
    ctx.stroke();
    y += 18;
    ctx.textAlign = 'center';
    ctx.font = `600 11px ${FONT_MONO}`;
    ctx.fillText(
      (data.senderName.trim() || 'Authorized Signature').slice(0, 30),
      RECEIPT_W / 2,
      y
    );
    ctx.textAlign = 'left';
    y += 22;
  }

  if (qrImg) {
    ctx.drawImage(qrImg, (RECEIPT_W - 110) / 2, y, 110, 110);
    y += 126;
  }

  if (data.notes.trim()) {
    drawDashedLine(y);
    y += 20;
    ctx.textAlign = 'center';
    ctx.font = `500 12px ${FONT_MONO}`;
    const nLines = wrapText(ctx, data.notes, innerW, 3);
    for (const nl of nLines) {
      ctx.fillText(nl, RECEIPT_W / 2, y);
      y += 18;
    }
    ctx.textAlign = 'left';
    y += 8;
  }

  drawDashedLine(y, true);
  y += 24;

  // Authentic POS receipt barcode bars at bottom
  const seedStr = `${data.receiptNumber}${data.invoiceNumber}`;
  let bx = padX + 44;
  const barEnd = RECEIPT_W - padX - 44;
  let idx = 0;
  while (bx < barEnd) {
    const ch = seedStr.charCodeAt(idx % Math.max(1, seedStr.length)) || 65;
    const bw = ((ch + idx * 3) % 3) + 1.5;
    const gap = ((ch + idx) % 3) + 2;
    if (bx + bw <= barEnd) {
      ctx.fillRect(bx, y, bw, 32);
    }
    bx += bw + gap;
    idx++;
  }
  y += 50;

  ctx.textAlign = 'center';
  ctx.font = `800 13px ${FONT_MONO}`;
  ctx.fillText('THANK YOU FOR YOUR BUSINESS!', RECEIPT_W / 2, y);
  ctx.font = `500 11px ${FONT_MONO}`;
  ctx.fillText(
    `${data.receiptNumber} · ${formatDisplayDate(data.paymentDate || data.issueDate)}`,
    RECEIPT_W / 2,
    y + 18
  );

  // Crisp serrated thermal cut bottom border
  const finalH = y + 40;
  if (finalH < totalH) {
    const cropped = document.createElement('canvas');
    cropped.width = RECEIPT_W;
    cropped.height = finalH;
    const cctx = cropped.getContext('2d')!;
    cctx.fillStyle = '#FFFFFF';
    cctx.fillRect(0, 0, RECEIPT_W, finalH);
    cctx.drawImage(canvas, 0, 0);
    return cropped;
  }

  return canvas;
}

export function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Could not export image.'));
      },
      'image/png',
      1
    );
  });
}

export async function renderCombinedPngBlob(
  invoiceCanvas: HTMLCanvasElement,
  receiptCanvas: HTMLCanvasElement
): Promise<Blob> {
  const gap = 48;
  const targetH = Math.max(invoiceCanvas.height, receiptCanvas.height);
  const out = document.createElement('canvas');
  out.width = invoiceCanvas.width + receiptCanvas.width + gap * 3;
  out.height = targetH + gap * 2;
  const ctx = out.getContext('2d')!;
  ctx.fillStyle = '#E2E8F0';
  ctx.fillRect(0, 0, out.width, out.height);
  ctx.drawImage(invoiceCanvas, gap, gap);
  ctx.drawImage(receiptCanvas, gap * 2 + invoiceCanvas.width, gap);
  return canvasToPngBlob(out);
}

/**
 * Exports one or more canvases to PDF.
 * A4 canvases (1240x1754) export at A4 (595.28 x 841.89 pt).
 * Narrow 80mm thermal receipt canvases (576px wide) export at true 80mm thermal PDF width (226.77 pt).
 */
export async function canvasesToPdfBlob(canvases: HTMLCanvasElement[]): Promise<Blob> {
  const { PDFDocument } = await import('pdf-lib');
  const pdfDoc = await PDFDocument.create();
  const A4_W = 595.28;
  const THERMAL_80MM_W = 226.77; // 80mm in PostScript points

  for (const canvas of canvases) {
    const jpegUrl = canvas.toDataURL('image/jpeg', 0.94);
    const base64 = jpegUrl.split(',')[1];
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    const embedded = await pdfDoc.embedJpg(bytes);

    const isThermal = canvas.width <= 700;
    const pageW = isThermal ? THERMAL_80MM_W : A4_W;
    const pageH = (canvas.height / Math.max(1, canvas.width)) * pageW;
    const page = pdfDoc.addPage([pageW, pageH]);
    page.drawImage(embedded, { x: 0, y: 0, width: pageW, height: pageH });
  }

  const pdfBytes = await pdfDoc.save();
  return new Blob([pdfBytes.buffer as ArrayBuffer], { type: 'application/pdf' });
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function triggerSafeExternalLink(href: string, newTab = true): void {
  const a = document.createElement('a');
  a.href = href;
  if (newTab) {
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
  }
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

export function sanitizeFilePart(raw: string, fallback: string): string {
  const cleaned = (raw || '').trim().replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '');
  return cleaned || fallback;
}
