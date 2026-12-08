import { PDFDocument } from 'pdf-lib';
import QRCode from 'qrcode';

export type InvoicePaymentStatus = 'paid' | 'partial' | 'pending';
export type InvoiceDiscountType = 'flat' | 'percent';
export type InvoiceThemeId =
  | 'cobalt'
  | 'slate'
  | 'emerald'
  | 'gold'
  | 'indigo'
  | 'mono';

export interface InvoiceTheme {
  id: InvoiceThemeId;
  name: string;
  primary: string;
  accent: string;
  softBg: string;
  ink: string;
}

export const INVOICE_THEMES: InvoiceTheme[] = [
  { id: 'cobalt', name: 'Classic Cobalt', primary: '#1D4ED8', accent: '#2563EB', softBg: '#EFF6FF', ink: '#0F172A' },
  { id: 'slate', name: 'Executive Slate', primary: '#0F172A', accent: '#334155', softBg: '#F1F5F9', ink: '#0F172A' },
  { id: 'emerald', name: 'Emerald Ledger', primary: '#047857', accent: '#10B981', softBg: '#ECFDF5', ink: '#064E3B' },
  { id: 'indigo', name: 'Royal Indigo', primary: '#4338CA', accent: '#6366F1', softBg: '#EEF2FF', ink: '#1E1B4B' },
  { id: 'gold', name: 'Warm Gold', primary: '#92400E', accent: '#D97706', softBg: '#FFFBEB', ink: '#1C1917' },
  { id: 'mono', name: 'Minimal Mono', primary: '#18181B', accent: '#52525B', softBg: '#F4F4F5', ink: '#18181B' },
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
  'EasyPaisa / JazzCash',
  'PayPal / Wise',
  'Cheque',
  'Online Link',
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

  // Sender / Business (auto-filled from profile)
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

export const BUILTIN_INVOICE_PRESETS: InvoiceSavedPreset[] = [
  {
    id: 'builtin-freelance',
    name: 'Freelance & Design',
    createdAt: 0,
    isBuiltIn: true,
    data: {
      themeId: 'cobalt',
      currency: 'USD',
      taxPercent: 0,
      paymentMethod: 'Bank Transfer',
      items: [
        { id: 'f1', description: 'Brand Identity & Logo Design Package', quantity: 1, unitPrice: 450 },
        { id: 'f2', description: 'UI/UX Landing Page Design (Figma)', quantity: 1, unitPrice: 350 },
        { id: 'f3', description: 'Source Files & Exported Asset Kit', quantity: 1, unitPrice: 100 },
      ],
      paymentInstructions: 'Bank: Meezan / Wise / Wire\nAccount Title: Your Name\nIBAN / Routing: Add your account number here',
      notes: 'Thank you for your business! Please retain the attached receipt for your records.',
    },
  },
  {
    id: 'builtin-software',
    name: 'IT & Software Dev',
    createdAt: 0,
    isBuiltIn: true,
    data: {
      themeId: 'indigo',
      currency: 'USD',
      taxPercent: 5,
      paymentMethod: 'Bank Transfer',
      items: [
        { id: 's1', description: 'Full-Stack Web Application Development (Milestone 1)', quantity: 20, unitPrice: 45 },
        { id: 's2', description: 'Cloud Hosting & Domain Configuration', quantity: 1, unitPrice: 120 },
        { id: 's3', description: 'QA Testing & Deployment Support', quantity: 4, unitPrice: 40 },
      ],
      paymentInstructions: 'Payment accepted via Bank Wire, Wise, or PayPal.\nReference invoice number when transferring.',
      notes: 'Includes 14 days of post-launch bug-fix warranty.',
    },
  },
  {
    id: 'builtin-retail',
    name: 'Retail / Store Sale',
    createdAt: 0,
    isBuiltIn: true,
    data: {
      themeId: 'emerald',
      currency: 'PKR',
      taxPercent: 0,
      paymentMethod: 'Cash',
      items: [
        { id: 'r1', description: 'Standard Product Item A', quantity: 2, unitPrice: 2500 },
        { id: 'r2', description: 'Accessory Pack B', quantity: 1, unitPrice: 1200 },
        { id: 'r3', description: 'Home Delivery / Packaging', quantity: 1, unitPrice: 300 },
      ],
      paymentInstructions: 'Cash / EasyPaisa / JazzCash / Bank Transfer accepted.',
      notes: 'Goods once sold can be exchanged within 7 days with this receipt.',
    },
  },
  {
    id: 'builtin-consulting',
    name: 'Consulting / Agency',
    createdAt: 0,
    isBuiltIn: true,
    data: {
      themeId: 'slate',
      currency: 'USD',
      taxPercent: 10,
      paymentMethod: 'Bank Transfer',
      items: [
        { id: 'c1', description: 'Monthly Strategy & Growth Retainer', quantity: 1, unitPrice: 1200 },
        { id: 'c2', description: 'Performance Audit & Executive Report', quantity: 1, unitPrice: 400 },
      ],
      paymentInstructions: 'Net 15 via Bank Transfer or Corporate Card.',
      notes: 'Thank you for partnering with us. Reach out anytime for follow-up support.',
    },
  },
  {
    id: 'builtin-tuition',
    name: 'Education / Tuition',
    createdAt: 0,
    isBuiltIn: true,
    data: {
      themeId: 'gold',
      currency: 'PKR',
      taxPercent: 0,
      paymentMethod: 'EasyPaisa / JazzCash',
      items: [
        { id: 'e1', description: 'Monthly Tuition / Course Fee', quantity: 1, unitPrice: 15000 },
        { id: 'e2', description: 'Study Notes & Practice Material', quantity: 1, unitPrice: 1500 },
      ],
      paymentInstructions: 'Payable by the 10th of each month via Bank / EasyPaisa / JazzCash.',
      notes: 'Keep this official fee receipt for academic registration verification.',
    },
  },
  {
    id: 'builtin-minimal',
    name: 'Blank / Minimal',
    createdAt: 0,
    isBuiltIn: true,
    data: {
      themeId: 'mono',
      currency: 'USD',
      taxPercent: 0,
      paymentMethod: 'Bank Transfer',
      items: [{ id: 'm1', description: 'Service / Product Description', quantity: 1, unitPrice: 100 }],
      paymentInstructions: '',
      notes: 'Thank you for your business.',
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
  const from = data.businessName || data.senderName || 'Our Team';
  const to = data.clientName || data.clientCompany || 'Valued Client';
  const statusLabel =
    data.paymentStatus === 'paid'
      ? 'PAID IN FULL'
      : data.paymentStatus === 'partial'
      ? `PARTIALLY PAID (Balance: ${formatMoney(totals.balanceDue, data.currency)})`
      : `PAYMENT PENDING (Due: ${data.dueDate || 'On receipt'})`;

  const lines = [
    `Hello ${to},`,
    ``,
    `Please find attached your Invoice (${data.invoiceNumber}) & Receipt (${data.receiptNumber}) from ${from}.`,
    `• Total Amount: ${formatMoney(totals.grandTotal, data.currency)}`,
    `• Amount Paid: ${formatMoney(totals.amountPaid, data.currency)}`,
    ...(totals.balanceDue > 0
      ? [`• Balance Due: ${formatMoney(totals.balanceDue, data.currency)}`]
      : []),
    `• Status: ${statusLabel}`,
    `• Date: ${data.issueDate}`,
    ...(data.paymentMethod ? [`• Method: ${data.paymentMethod}`] : []),
    ``,
    `Thank you for your business!`,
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
// High-DPI A4 Canvas Renderer (1240 x 1754 px — crisp at 150+ DPI)
// ---------------------------------------------------------------------------
const PAGE_W = 1240;
const PAGE_H = 1754;
const FONT_SANS = '"Inter", "Plus Jakarta Sans", system-ui, -apple-system, "Segoe UI", sans-serif';
const FONT_MONO = '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace';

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

export async function renderInvoiceCanvas(data: InvoiceData): Promise<HTMLCanvasElement> {
  const canvas = document.createElement('canvas');
  canvas.width = PAGE_W;
  canvas.height = PAGE_H;
  const ctx = canvas.getContext('2d')!;
  const theme = getTheme(data.themeId);
  const totals = calculateInvoiceTotals(data);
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

  // White paper background
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, PAGE_W, PAGE_H);

  // Top accent bar
  ctx.fillStyle = theme.primary;
  ctx.fillRect(0, 0, PAGE_W, 18);

  const margin = 76;
  const contentW = PAGE_W - margin * 2;

  // Header band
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

  // Business name & sender details (left)
  ctx.fillStyle = '#0F172A';
  ctx.font = `800 32px ${FONT_SANS}`;
  const brandTitle = data.businessName.trim() || data.senderName.trim() || 'Your Business Name';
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

  // Document title & status badge (right)
  ctx.textAlign = 'right';
  ctx.fillStyle = theme.primary;
  ctx.font = `900 50px ${FONT_SANS}`;
  ctx.fillText('INVOICE', PAGE_W - margin, y + 42);

  ctx.fillStyle = '#334155';
  ctx.font = `700 19px ${FONT_MONO}`;
  ctx.fillText(data.invoiceNumber || 'INV-2026-001', PAGE_W - margin, y + 74);

  // Status pill
  const statusMap = {
    paid: { text: 'PAID', bg: '#DCFCE7', fg: '#166534', border: '#86EFAC' },
    partial: { text: 'PARTIALLY PAID', bg: '#FEF3C7', fg: '#92400E', border: '#FCD34D' },
    pending: { text: 'PAYMENT DUE', bg: '#FEE2E2', fg: '#991B1B', border: '#FCA5A5' },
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

  // Divider
  y = Math.max(leftY + 24, 245);
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(margin, y);
  ctx.lineTo(PAGE_W - margin, y);
  ctx.stroke();

  // Bill To + Invoice Metadata card strip
  y += 30;
  const billW = 590;
  const metaX = margin + billW + 30;
  const metaW = contentW - billW - 30;

  // Bill To card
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
  ctx.fillText((data.clientName.trim() || 'Client Name').slice(0, 36), margin + 26, y + 64);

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

  // Invoice meta card
  drawRoundedRect(ctx, metaX, y, metaW, 168, 16);
  ctx.fillStyle = theme.softBg;
  ctx.fill();
  ctx.strokeStyle = `${theme.primary}33`;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const metaRows: [string, string][] = [
    ['ISSUE DATE', formatDisplayDate(data.issueDate)],
    ['DUE DATE', formatDisplayDate(data.dueDate)],
    ['PAYMENT METHOD', data.paymentMethod || 'Bank Transfer'],
    ['RECEIPT REF', data.receiptNumber || '—'],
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

  // Items Table
  y += 206;
  const colDescX = margin + 22;
  const colQtyX = margin + contentW - 360;
  const colPriceX = margin + contentW - 200;
  const colTotalX = PAGE_W - margin - 22;

  // Header bar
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
  const maxVisibleRows = Math.min(data.items.length, 10);
  for (let i = 0; i < maxVisibleRows; i++) {
    const item = data.items[i];
    ctx.font = `600 17px ${FONT_SANS}`;
    const descLines = wrapText(ctx, item.description || 'Untitled item', 560, 2);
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

  if (data.items.length > maxVisibleRows) {
    ctx.fillStyle = '#64748B';
    ctx.font = `italic 14px ${FONT_SANS}`;
    ctx.textAlign = 'left';
    ctx.fillText(`+ ${data.items.length - maxVisibleRows} additional line item(s) included in subtotal`, colDescX, y + 26);
    y += 38;
  }

  // Summary Block (Right) + Payment Instructions (Left)
  y += 32;
  const summaryW = 430;
  const summaryX = PAGE_W - margin - summaryW;
  const leftNotesW = contentW - summaryW - 44;

  // Left: Payment Instructions & Notes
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
      ctx.fillText('SCAN TO PAY / VERIFY', margin + 138, qy + 56);
      ctx.fillStyle = '#0F172A';
      ctx.font = `500 13px ${FONT_SANS}`;
      const qrHint = wrapText(ctx, data.paymentQrLink.trim(), 380, 2);
      qrHint.forEach((ln, idx) => ctx.fillText(ln, margin + 138, qy + 78 + idx * 18));
    }
  }

  // Right: Totals Card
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

  // Signature block near bottom right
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

  // Bottom bar
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(margin, PAGE_H - 74);
  ctx.lineTo(PAGE_W - margin, PAGE_H - 74);
  ctx.stroke();

  ctx.fillStyle = '#64748B';
  ctx.font = `500 13px ${FONT_SANS}`;
  ctx.fillText(
    `${brandTitle}  ·  Invoice ${data.invoiceNumber}`,
    margin,
    PAGE_H - 42
  );
  ctx.textAlign = 'right';
  ctx.fillText(`Issued ${formatDisplayDate(data.issueDate)}`, PAGE_W - margin, PAGE_H - 42);
  ctx.textAlign = 'left';

  return canvas;
}

export async function renderReceiptCanvas(data: InvoiceData): Promise<HTMLCanvasElement> {
  const canvas = document.createElement('canvas');
  canvas.width = PAGE_W;
  canvas.height = PAGE_H;
  const ctx = canvas.getContext('2d')!;
  const theme = getTheme(data.themeId);
  const totals = calculateInvoiceTotals(data);
  const [logoImg, sigImg] = await Promise.all([
    loadImageSafe(data.logoUrl),
    loadImageSafe(data.signatureUrl),
  ]);

  // Subtle paper background with framed official receipt card
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(0, 0, PAGE_W, PAGE_H);

  const pad = 54;
  const cardW = PAGE_W - pad * 2;
  const cardH = PAGE_H - pad * 2;

  drawRoundedRect(ctx, pad, pad, cardW, cardH, 24);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Top banner inside card
  ctx.save();
  drawRoundedRect(ctx, pad, pad, cardW, 210, 24);
  ctx.clip();
  ctx.fillStyle = theme.primary;
  ctx.fillRect(pad, pad, cardW, 210);
  // Crisp bottom square edges
  ctx.fillRect(pad, pad + 160, cardW, 50);
  ctx.restore();

  const innerX = pad + 56;
  const innerRight = pad + cardW - 56;
  const innerW = innerRight - innerX;

  let textX = innerX;
  if (logoImg) {
    const boxSize = 86;
    drawRoundedRect(ctx, innerX, pad + 58, boxSize, boxSize, 16);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    const ratio = logoImg.width / Math.max(1, logoImg.height);
    const dw = Math.min(72, 72 * ratio);
    const dh = dw / Math.max(0.1, ratio);
    ctx.drawImage(logoImg, innerX + (boxSize - dw) / 2, pad + 58 + (boxSize - dh) / 2, dw, dh);
    textX = innerX + boxSize + 24;
  }

  const brandTitle = data.businessName.trim() || data.senderName.trim() || 'Your Business Name';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 32px ${FONT_SANS}`;
  ctx.fillText(brandTitle.slice(0, 34), textX, pad + 96);

  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = `500 16px ${FONT_SANS}`;
  const subContact = [data.senderPhone.trim(), data.senderEmail.trim()].filter(Boolean).join('  ·  ');
  if (subContact) ctx.fillText(subContact.slice(0, 56), textX, pad + 128);
  if (data.senderAddress.trim()) {
    ctx.fillText(data.senderAddress.trim().slice(0, 58), textX, pad + 154);
  }

  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.font = `800 14px ${FONT_MONO}`;
  ctx.fillText('OFFICIAL PAYMENT', innerRight, pad + 78);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `900 44px ${FONT_SANS}`;
  ctx.fillText('RECEIPT', innerRight, pad + 126);
  ctx.font = `700 18px ${FONT_MONO}`;
  ctx.fillText(data.receiptNumber || receiptNumberFromInvoice(data.invoiceNumber), innerRight, pad + 158);
  ctx.textAlign = 'left';

  // Big Amount Received Hero Strip
  let y = pad + 252;
  drawRoundedRect(ctx, innerX, y, innerW, 138, 18);
  ctx.fillStyle = data.paymentStatus === 'paid' ? '#ECFDF5' : data.paymentStatus === 'partial' ? '#FFFBEB' : '#FEF2F2';
  ctx.fill();
  ctx.strokeStyle = data.paymentStatus === 'paid' ? '#6EE7B7' : data.paymentStatus === 'partial' ? '#FCD34D' : '#FCA5A5';
  ctx.lineWidth = 2;
  ctx.stroke();

  const heroTitle =
    data.paymentStatus === 'paid'
      ? 'AMOUNT RECEIVED — PAID IN FULL'
      : data.paymentStatus === 'partial'
      ? 'PARTIAL PAYMENT RECEIVED'
      : 'AWAITING PAYMENT';
  const heroColor =
    data.paymentStatus === 'paid' ? '#047857' : data.paymentStatus === 'partial' ? '#B45309' : '#B91C1C';

  ctx.fillStyle = heroColor;
  ctx.font = `800 15px ${FONT_MONO}`;
  ctx.fillText(heroTitle, innerX + 34, y + 44);

  ctx.fillStyle = '#0F172A';
  ctx.font = `900 48px ${FONT_MONO}`;
  ctx.fillText(formatMoney(totals.amountPaid, data.currency), innerX + 34, y + 104);

  // Circular stamp badge on right of hero strip
  const stampCx = innerRight - 108;
  const stampCy = y + 69;
  ctx.save();
  ctx.translate(stampCx, stampCy);
  ctx.rotate(-0.18);
  ctx.beginPath();
  ctx.arc(0, 0, 48, 0, Math.PI * 2);
  ctx.strokeStyle = heroColor;
  ctx.lineWidth = 3.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 40, 0, Math.PI * 2);
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = heroColor;
  ctx.font = `900 16px ${FONT_MONO}`;
  ctx.fillText(
    data.paymentStatus === 'paid' ? 'PAID' : data.paymentStatus === 'partial' ? 'PARTIAL' : 'PENDING',
    0,
    5
  );
  ctx.restore();
  ctx.textAlign = 'left';

  // Received From & Payment Metadata Grid
  y += 176;
  const halfW = (innerW - 28) / 2;

  const drawInfoBox = (bx: number, title: string, rows: [string, string][]) => {
    drawRoundedRect(ctx, bx, y, halfW, 198, 16);
    ctx.fillStyle = '#F8FAFC';
    ctx.fill();
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = theme.primary;
    ctx.font = `800 13px ${FONT_MONO}`;
    ctx.fillText(title, bx + 24, y + 34);

    let ry = y + 66;
    for (const [k, v] of rows) {
      ctx.fillStyle = '#64748B';
      ctx.font = `600 13px ${FONT_SANS}`;
      ctx.textAlign = 'left';
      ctx.fillText(k, bx + 24, ry);
      ctx.fillStyle = '#0F172A';
      ctx.font = `700 15px ${FONT_SANS}`;
      ctx.textAlign = 'right';
      ctx.fillText((v || '—').slice(0, 28), bx + halfW - 24, ry);
      ry += 32;
    }
    ctx.textAlign = 'left';
  };

  drawInfoBox(innerX, 'RECEIVED FROM', [
    ['Name', data.clientName.trim() || 'Client'],
    ['Company', data.clientCompany.trim() || '—'],
    ['Email', data.clientEmail.trim() || '—'],
    ['Phone', data.clientPhone.trim() || '—'],
  ]);

  drawInfoBox(innerX + halfW + 28, 'PAYMENT DETAILS', [
    ['Invoice #', data.invoiceNumber || '—'],
    ['Payment Date', formatDisplayDate(data.paymentDate || data.issueDate)],
    ['Method', data.paymentMethod || 'Bank Transfer'],
    ['Reference', data.transactionRef.trim() || '—'],
  ]);

  // Compact Itemized Breakdown
  y += 238;
  ctx.fillStyle = '#0F172A';
  ctx.font = `800 15px ${FONT_MONO}`;
  ctx.fillText('PAYMENT FOR (SUMMARY)', innerX, y);
  y += 18;

  drawRoundedRect(ctx, innerX, y, innerW, 42, 10);
  ctx.fillStyle = theme.softBg;
  ctx.fill();
  ctx.fillStyle = theme.primary;
  ctx.font = `800 12px ${FONT_MONO}`;
  ctx.fillText('DESCRIPTION', innerX + 20, y + 26);
  ctx.textAlign = 'right';
  ctx.fillText('QTY × RATE', innerRight - 180, y + 26);
  ctx.fillText('TOTAL', innerRight - 20, y + 26);
  ctx.textAlign = 'left';

  y += 48;
  const maxRows = Math.min(data.items.length, 8);
  for (let i = 0; i < maxRows; i++) {
    const it = data.items[i];
    const qty = Math.max(0, Number(it.quantity) || 0);
    const rate = Math.max(0, Number(it.unitPrice) || 0);
    ctx.fillStyle = '#0F172A';
    ctx.font = `600 16px ${FONT_SANS}`;
    const desc = wrapText(ctx, it.description || 'Item', 540, 1)[0] || '';
    ctx.fillText(desc, innerX + 20, y + 30);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#64748B';
    ctx.font = `500 14px ${FONT_MONO}`;
    ctx.fillText(`${qty} × ${formatMoney(rate, data.currency)}`, innerRight - 180, y + 30);
    ctx.fillStyle = '#0F172A';
    ctx.font = `700 16px ${FONT_MONO}`;
    ctx.fillText(formatMoney(qty * rate, data.currency), innerRight - 20, y + 30);
    ctx.textAlign = 'left';

    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(innerX, y + 46);
    ctx.lineTo(innerRight, y + 46);
    ctx.stroke();
    y += 46;
  }

  if (data.items.length > maxRows) {
    ctx.fillStyle = '#64748B';
    ctx.font = `italic 14px ${FONT_SANS}`;
    ctx.fillText(`+ ${data.items.length - maxRows} more item(s)`, innerX + 20, y + 26);
    y += 34;
  }

  // Receipt Totals Strip
  y += 28;
  drawRoundedRect(ctx, innerX, y, innerW, 130, 16);
  ctx.fillStyle = '#F8FAFC';
  ctx.fill();
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const third = innerW / 3;
  const cols: { label: string; value: string; color: string }[] = [
    { label: 'INVOICE TOTAL', value: formatMoney(totals.grandTotal, data.currency), color: '#0F172A' },
    { label: 'AMOUNT PAID', value: formatMoney(totals.amountPaid, data.currency), color: '#047857' },
    {
      label: 'BALANCE REMAINING',
      value: formatMoney(totals.balanceDue, data.currency),
      color: totals.balanceDue > 0 ? '#B91C1C' : '#047857',
    },
  ];
  cols.forEach((col, i) => {
    const cx = innerX + i * third + third / 2;
    if (i > 0) {
      ctx.strokeStyle = '#E2E8F0';
      ctx.beginPath();
      ctx.moveTo(innerX + i * third, y + 24);
      ctx.lineTo(innerX + i * third, y + 106);
      ctx.stroke();
    }
    ctx.textAlign = 'center';
    ctx.fillStyle = '#64748B';
    ctx.font = `800 12px ${FONT_MONO}`;
    ctx.fillText(col.label, cx, y + 46);
    ctx.fillStyle = col.color;
    ctx.font = `900 28px ${FONT_MONO}`;
    ctx.fillText(col.value, cx, y + 90);
  });
  ctx.textAlign = 'left';

  if (totals.taxAmount > 0 || totals.discountAmount > 0) {
    ctx.fillStyle = '#64748B';
    ctx.font = `500 13px ${FONT_SANS}`;
    const meta = [
      `Subtotal: ${formatMoney(totals.subtotal, data.currency)}`,
      totals.discountAmount > 0 ? `Discount: -${formatMoney(totals.discountAmount, data.currency)}` : '',
      totals.taxAmount > 0 ? `Tax (${data.taxPercent}%): ${formatMoney(totals.taxAmount, data.currency)}` : '',
    ]
      .filter(Boolean)
      .join('   ·   ');
    ctx.fillText(meta, innerX + 8, y + 154);
  }

  // Footer: Thank you note + Signature
  const sigY = PAGE_H - pad - 185;
  ctx.fillStyle = '#334155';
  ctx.font = `600 17px ${FONT_SANS}`;
  ctx.fillText('Acknowledgement', innerX, sigY + 14);
  ctx.fillStyle = '#64748B';
  ctx.font = `500 15px ${FONT_SANS}`;
  const ackText =
    data.notes.trim() ||
    'This receipt confirms the recorded payment against the referenced invoice. Thank you for your business!';
  wrapText(ctx, ackText, 560, 3).forEach((ln, idx) => {
    ctx.fillText(ln, innerX, sigY + 42 + idx * 22);
  });

  if (sigImg) {
    const ratio = sigImg.width / Math.max(1, sigImg.height);
    const sw = Math.min(210, 68 * ratio);
    const sh = sw / Math.max(0.1, ratio);
    ctx.drawImage(sigImg, innerRight - 240 + (240 - sw) / 2, sigY + 48 - sh, sw, sh);
  }
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(innerRight - 240, sigY + 56);
  ctx.lineTo(innerRight, sigY + 56);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#0F172A';
  ctx.font = `700 15px ${FONT_SANS}`;
  ctx.fillText(
    data.senderName.trim() || data.businessName.trim() || 'Authorized Signatory',
    innerRight - 120,
    sigY + 80
  );
  ctx.fillStyle = '#64748B';
  ctx.font = `500 13px ${FONT_SANS}`;
  ctx.fillText('Received By', innerRight - 120, sigY + 100);
  ctx.textAlign = 'left';

  // Bottom verification line
  ctx.strokeStyle = '#E2E8F0';
  ctx.beginPath();
  ctx.moveTo(innerX, PAGE_H - pad - 54);
  ctx.lineTo(innerRight, PAGE_H - pad - 54);
  ctx.stroke();
  ctx.fillStyle = '#94A3B8';
  ctx.font = `600 12px ${FONT_MONO}`;
  ctx.fillText(
    `RECEIPT ${data.receiptNumber}  ·  LINKED TO ${data.invoiceNumber}`,
    innerX,
    PAGE_H - pad - 24
  );
  ctx.textAlign = 'right';
  ctx.fillText(formatDisplayDate(data.paymentDate || data.issueDate), innerRight, PAGE_H - pad - 24);
  ctx.textAlign = 'left';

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
  const gap = 40;
  const out = document.createElement('canvas');
  out.width = PAGE_W * 2 + gap * 3;
  out.height = PAGE_H + gap * 2;
  const ctx = out.getContext('2d')!;
  ctx.fillStyle = '#E2E8F0';
  ctx.fillRect(0, 0, out.width, out.height);
  ctx.drawImage(invoiceCanvas, gap, gap);
  ctx.drawImage(receiptCanvas, gap * 2 + PAGE_W, gap);
  return canvasToPngBlob(out);
}

export async function canvasesToPdfBlob(canvases: HTMLCanvasElement[]): Promise<Blob> {
  const pdfDoc = await PDFDocument.create();
  const A4_W = 595.28;
  const A4_H = 841.89;

  for (const canvas of canvases) {
    const jpegUrl = canvas.toDataURL('image/jpeg', 0.94);
    const base64 = jpegUrl.split(',')[1];
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    const embedded = await pdfDoc.embedJpg(bytes);
    const page = pdfDoc.addPage([A4_W, A4_H]);
    page.drawImage(embedded, { x: 0, y: 0, width: A4_W, height: A4_H });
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
