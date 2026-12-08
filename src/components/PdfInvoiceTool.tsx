import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileDown,
  FileImage,
  FileText,
  ImagePlus,
  Loader2,
  Mail,
  MessageCircle,
  PenTool,
  Plus,
  Receipt,
  Save,
  Share2,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { UserProfileData } from '../types';
import {
  BUILTIN_INVOICE_PRESETS,
  INVOICE_CURRENCIES,
  INVOICE_THEMES,
  InvoiceData,
  InvoiceDiscountType,
  InvoiceLineItem,
  InvoicePaymentStatus,
  InvoiceSavedPreset,
  PAYMENT_METHODS,
  buildShortShareMessage,
  calculateInvoiceTotals,
  canvasToPngBlob,
  canvasesToPdfBlob,
  createDefaultInvoiceNumber,
  formatMoney,
  getPlusDaysIso,
  getTodayIso,
  loadCustomInvoicePresets,
  receiptNumberFromInvoice,
  renderCombinedPngBlob,
  renderInvoiceCanvas,
  renderReceiptCanvas,
  sanitizeFilePart,
  saveCustomInvoicePresets,
  triggerBlobDownload,
  triggerSafeExternalLink,
} from '../services/invoiceService';

interface PdfInvoiceToolProps {
  userProfile?: UserProfileData | null;
  userEmail?: string;
  onTaskComplete?: (info: {
    headline: string;
    subtext: string;
    statusLabel?: string;
  }) => void;
}

type ShareImageChoice = 'invoice' | 'receipt' | 'both';

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read selected image.'));
    reader.readAsDataURL(file);
  });
}

function buildInitialData(profile?: UserProfileData | null, userEmail?: string): InvoiceData {
  const invNo = createDefaultInvoiceNumber();
  const today = getTodayIso();
  return {
    themeId: 'cobalt',
    invoiceNumber: invNo,
    receiptNumber: receiptNumberFromInvoice(invNo),
    issueDate: today,
    dueDate: getPlusDaysIso(7),
    paymentDate: today,
    currency: 'USD',
    paymentStatus: 'paid',
    paymentMethod: 'Bank Transfer',
    transactionRef: '',
    businessName: profile?.organization || '',
    senderName: profile?.fullName || '',
    senderRole: profile?.designation || '',
    senderEmail: profile?.email || userEmail || '',
    senderPhone: profile?.contactNumber || '',
    senderAddress: profile?.address || '',
    senderTaxId: profile?.nationalIdNumber || '',
    logoUrl: undefined,
    signatureUrl: profile?.signatureUrl || undefined,
    clientName: '',
    clientCompany: '',
    clientEmail: '',
    clientPhone: '',
    clientAddress: '',
    items: [
      { id: 'item-1', description: 'Professional Service / Consultation', quantity: 1, unitPrice: 250 },
    ],
    taxPercent: 0,
    discountType: 'flat',
    discountValue: 0,
    amountPaid: 250,
    paymentInstructions: '',
    notes: 'Thank you for your business! Please retain this receipt for your records.',
    paymentQrLink: '',
  };
}

export const PdfInvoiceTool: React.FC<PdfInvoiceToolProps> = ({
  userProfile,
  userEmail,
  onTaskComplete,
}) => {
  const [step, setStep] = useState<'edit' | 'output'>('edit');
  const [data, setData] = useState<InvoiceData>(() => buildInitialData(userProfile, userEmail));
  const [customPresets, setCustomPresets] = useState<InvoiceSavedPreset[]>(() =>
    loadCustomInvoicePresets()
  );
  const [presetNameInput, setPresetNameInput] = useState('');
  const [showSavePreset, setShowSavePreset] = useState(false);
  const [activePresetId, setActivePresetId] = useState<string | null>(null);

  const [isGenerating, setIsGenerating] = useState(false);
  const [isDownloading, setIsDownloading] = useState<string | null>(null);
  const [invoicePreviewUrl, setInvoicePreviewUrl] = useState<string | null>(null);
  const [receiptPreviewUrl, setReceiptPreviewUrl] = useState<string | null>(null);
  const invoiceCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const receiptCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [shareChoice, setShareChoice] = useState<ShareImageChoice>('invoice');
  const [shareMessage, setShareMessage] = useState('');
  const [copiedMsg, setCopiedMsg] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);

  const logoInputRef = useRef<HTMLInputElement>(null);
  const sigInputRef = useRef<HTMLInputElement>(null);
  const profileAppliedRef = useRef(false);

  // Auto-fill from userProfile once when profile finishes loading
  useEffect(() => {
    if (!userProfile || profileAppliedRef.current) return;
    profileAppliedRef.current = true;
    setData((prev) => ({
      ...prev,
      businessName: prev.businessName || userProfile.organization || '',
      senderName: prev.senderName || userProfile.fullName || '',
      senderRole: prev.senderRole || userProfile.designation || '',
      senderEmail: prev.senderEmail || userProfile.email || userEmail || '',
      senderPhone: prev.senderPhone || userProfile.contactNumber || '',
      senderAddress: prev.senderAddress || userProfile.address || '',
      senderTaxId: prev.senderTaxId || userProfile.nationalIdNumber || '',
      signatureUrl: prev.signatureUrl || userProfile.signatureUrl || undefined,
    }));
  }, [userProfile, userEmail]);

  const totals = useMemo(() => calculateInvoiceTotals(data), [data]);

  const showTempBanner = (text: string, ms = 4500) => {
    setBanner(text);
    window.setTimeout(() => {
      setBanner((cur) => (cur === text ? null : cur));
    }, ms);
  };

  const hasProfileInfo = Boolean(
    userProfile &&
      (userProfile.fullName ||
        userProfile.organization ||
        userProfile.email ||
        userProfile.contactNumber ||
        userProfile.address ||
        userProfile.signatureUrl)
  );

  const handleAutoFillFromProfile = () => {
    if (!userProfile && !userEmail) {
      showTempBanner('Sign in and save your Profile first to auto-fill business details.');
      return;
    }
    setData((prev) => ({
      ...prev,
      businessName: userProfile?.organization || prev.businessName,
      senderName: userProfile?.fullName || prev.senderName,
      senderRole: userProfile?.designation || prev.senderRole,
      senderEmail: userProfile?.email || userEmail || prev.senderEmail,
      senderPhone: userProfile?.contactNumber || prev.senderPhone,
      senderAddress: userProfile?.address || prev.senderAddress,
      senderTaxId: userProfile?.nationalIdNumber || prev.senderTaxId,
      signatureUrl: userProfile?.signatureUrl || prev.signatureUrl,
    }));
    showTempBanner('Auto-filled sender details & signature from your Profile.');
  };

  const updateField = <K extends keyof InvoiceData>(key: K, value: InvoiceData[K]) => {
    setData((prev) => {
      const next = { ...prev, [key]: value };
      if (key === 'invoiceNumber') {
        const expectedPrevReceipt = receiptNumberFromInvoice(prev.invoiceNumber);
        if (!prev.receiptNumber || prev.receiptNumber === expectedPrevReceipt) {
          next.receiptNumber = receiptNumberFromInvoice(String(value));
        }
      }
      return next;
    });
  };

  const handleAddItem = () => {
    setData((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        {
          id: `item_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          description: '',
          quantity: 1,
          unitPrice: 0,
        },
      ],
    }));
  };

  const handleUpdateItem = (id: string, patch: Partial<InvoiceLineItem>) => {
    setData((prev) => ({
      ...prev,
      items: prev.items.map((it) => (it.id === id ? { ...it, ...patch } : it)),
    }));
  };

  const handleRemoveItem = (id: string) => {
    setData((prev) => {
      if (prev.items.length <= 1) return prev;
      return { ...prev, items: prev.items.filter((it) => it.id !== id) };
    });
  };

  const handleApplyPreset = (preset: InvoiceSavedPreset) => {
    setActivePresetId(preset.id);
    setData((prev) => ({
      ...prev,
      ...preset.data,
      // Keep user's invoice number, dates, client info, and profile sender fields unless custom preset explicitly sets them
      invoiceNumber: prev.invoiceNumber,
      receiptNumber: prev.receiptNumber,
      issueDate: prev.issueDate,
      dueDate: prev.dueDate,
      paymentDate: prev.paymentDate,
      businessName: preset.isBuiltIn ? prev.businessName : preset.data.businessName ?? prev.businessName,
      senderName: preset.isBuiltIn ? prev.senderName : preset.data.senderName ?? prev.senderName,
      senderRole: preset.isBuiltIn ? prev.senderRole : preset.data.senderRole ?? prev.senderRole,
      senderEmail: preset.isBuiltIn ? prev.senderEmail : preset.data.senderEmail ?? prev.senderEmail,
      senderPhone: preset.isBuiltIn ? prev.senderPhone : preset.data.senderPhone ?? prev.senderPhone,
      senderAddress: preset.isBuiltIn ? prev.senderAddress : preset.data.senderAddress ?? prev.senderAddress,
      senderTaxId: preset.isBuiltIn ? prev.senderTaxId : preset.data.senderTaxId ?? prev.senderTaxId,
      logoUrl: preset.isBuiltIn ? prev.logoUrl : preset.data.logoUrl ?? prev.logoUrl,
      signatureUrl: preset.isBuiltIn ? prev.signatureUrl : preset.data.signatureUrl ?? prev.signatureUrl,
      items: preset.data.items
        ? preset.data.items.map((it, i) => ({
            ...it,
            id: `p_${Date.now()}_${i}`,
          }))
        : prev.items,
    }));
    showTempBanner(`Loaded preset "${preset.name}".`);
  };

  const handleSaveCustomPreset = () => {
    const label = presetNameInput.trim() || data.businessName.trim() || 'My Business Preset';
    const nextPreset: InvoiceSavedPreset = {
      id: `custom_${Date.now()}`,
      name: label.slice(0, 48),
      createdAt: Date.now(),
      data: {
        themeId: data.themeId,
        currency: data.currency,
        taxPercent: data.taxPercent,
        paymentMethod: data.paymentMethod,
        businessName: data.businessName,
        senderName: data.senderName,
        senderRole: data.senderRole,
        senderEmail: data.senderEmail,
        senderPhone: data.senderPhone,
        senderAddress: data.senderAddress,
        senderTaxId: data.senderTaxId,
        logoUrl: data.logoUrl,
        signatureUrl: data.signatureUrl,
        paymentInstructions: data.paymentInstructions,
        notes: data.notes,
        paymentQrLink: data.paymentQrLink,
        items: data.items,
      },
    };
    const nextList = [nextPreset, ...customPresets].slice(0, 20);
    setCustomPresets(nextList);
    saveCustomInvoicePresets(nextList);
    setPresetNameInput('');
    setShowSavePreset(false);
    setActivePresetId(nextPreset.id);
    showTempBanner(`Saved preset "${nextPreset.name}".`);
  };

  const handleDeleteCustomPreset = (id: string) => {
    const nextList = customPresets.filter((p) => p.id !== id);
    setCustomPresets(nextList);
    saveCustomInvoicePresets(nextList);
    if (activePresetId === id) setActivePresetId(null);
  };

  const handleGenerate = async () => {
    setIsGenerating(true);
    try {
      const [invCanvas, recCanvas] = await Promise.all([
        renderInvoiceCanvas(data),
        renderReceiptCanvas(data),
      ]);
      invoiceCanvasRef.current = invCanvas;
      receiptCanvasRef.current = recCanvas;
      setInvoicePreviewUrl(invCanvas.toDataURL('image/png'));
      setReceiptPreviewUrl(recCanvas.toDataURL('image/png'));
      setShareMessage(buildShortShareMessage(data));
      setStep('output');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      onTaskComplete?.({
        headline: 'Invoice & Receipt Ready',
        subtext: `${data.invoiceNumber} & ${data.receiptNumber} generated together.`,
        statusLabel: 'Ready to Download & Share',
      });
    } catch (err: any) {
      showTempBanner(err?.message || 'Could not generate invoice & receipt.');
    } finally {
      setIsGenerating(false);
    }
  };

  const ensureCanvases = async (): Promise<{
    inv: HTMLCanvasElement;
    rec: HTMLCanvasElement;
  }> => {
    const inv = invoiceCanvasRef.current || (await renderInvoiceCanvas(data));
    const rec = receiptCanvasRef.current || (await renderReceiptCanvas(data));
    invoiceCanvasRef.current = inv;
    receiptCanvasRef.current = rec;
    return { inv, rec };
  };

  const invFileBase = `Invoice_${sanitizeFilePart(data.invoiceNumber, 'INV')}`;
  const recFileBase = `Receipt_${sanitizeFilePart(data.receiptNumber, 'RCP')}`;

  const handleDownloadBothPdf = async () => {
    setIsDownloading('both-pdf');
    try {
      const { inv, rec } = await ensureCanvases();
      const [invPdf, recPdf] = await Promise.all([
        canvasesToPdfBlob([inv]),
        canvasesToPdfBlob([rec]),
      ]);
      triggerBlobDownload(invPdf, `${invFileBase}.pdf`);
      window.setTimeout(() => {
        triggerBlobDownload(recPdf, `${recFileBase}.pdf`);
      }, 320);
      showTempBanner('Downloaded both Invoice PDF and Receipt PDF.');
    } finally {
      setIsDownloading(null);
    }
  };

  const handleDownloadCombinedPdf = async () => {
    setIsDownloading('combined-pdf');
    try {
      const { inv, rec } = await ensureCanvases();
      const pdfBlob = await canvasesToPdfBlob([inv, rec]);
      triggerBlobDownload(
        pdfBlob,
        `${invFileBase}_and_${sanitizeFilePart(data.receiptNumber, 'RCP')}.pdf`
      );
      showTempBanner('Downloaded combined 2-page PDF (Invoice + Receipt).');
    } finally {
      setIsDownloading(null);
    }
  };

  const handleDownloadBothPng = async () => {
    setIsDownloading('both-png');
    try {
      const { inv, rec } = await ensureCanvases();
      const [invPng, recPng] = await Promise.all([
        canvasToPngBlob(inv),
        canvasToPngBlob(rec),
      ]);
      triggerBlobDownload(invPng, `${invFileBase}.png`);
      window.setTimeout(() => {
        triggerBlobDownload(recPng, `${recFileBase}.png`);
      }, 320);
      showTempBanner('Downloaded both Invoice & Receipt PNG images.');
    } finally {
      setIsDownloading(null);
    }
  };

  const handleDownloadSingle = async (kind: 'invoice' | 'receipt', format: 'pdf' | 'png') => {
    const key = `${kind}-${format}`;
    setIsDownloading(key);
    try {
      const { inv, rec } = await ensureCanvases();
      const target = kind === 'invoice' ? inv : rec;
      const base = kind === 'invoice' ? invFileBase : recFileBase;
      if (format === 'pdf') {
        const blob = await canvasesToPdfBlob([target]);
        triggerBlobDownload(blob, `${base}.pdf`);
      } else {
        const blob = await canvasToPngBlob(target);
        triggerBlobDownload(blob, `${base}.png`);
      }
    } finally {
      setIsDownloading(null);
    }
  };

  const getShareImageBlobAndName = async (): Promise<{ blob: Blob; filename: string }> => {
    const { inv, rec } = await ensureCanvases();
    if (shareChoice === 'invoice') {
      return { blob: await canvasToPngBlob(inv), filename: `${invFileBase}.png` };
    }
    if (shareChoice === 'receipt') {
      return { blob: await canvasToPngBlob(rec), filename: `${recFileBase}.png` };
    }
    return {
      blob: await renderCombinedPngBlob(inv, rec),
      filename: `${invFileBase}_and_Receipt.png`,
    };
  };

  const tryCopyImageToClipboard = async (blob: Blob): Promise<boolean> => {
    try {
      if (navigator.clipboard && 'write' in navigator.clipboard && typeof ClipboardItem !== 'undefined') {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        return true;
      }
    } catch {
      // Clipboard image write not permitted in this browser
    }
    return false;
  };

  const handleCopyShareText = async () => {
    try {
      await navigator.clipboard.writeText(shareMessage);
      setCopiedMsg(true);
      window.setTimeout(() => setCopiedMsg(false), 2000);
    } catch {
      showTempBanner('Select the message text and press Ctrl+C / Cmd+C to copy.');
    }
  };

  const handleShareWhatsApp = async () => {
    setIsDownloading('share-wa');
    try {
      const { blob, filename } = await getShareImageBlobAndName();
      const file = new File([blob], filename, { type: 'image/png' });
      const text = shareMessage.trim() || buildShortShareMessage(data);

      // Prefer native Web Share with PNG attachment on mobile / supported browsers
      if (
        typeof navigator !== 'undefined' &&
        typeof navigator.share === 'function' &&
        typeof navigator.canShare === 'function' &&
        navigator.canShare({ files: [file] })
      ) {
        try {
          await navigator.share({
            title: `Invoice ${data.invoiceNumber}`,
            text,
            files: [file],
          });
          showTempBanner('Shared image & message via your share sheet.');
          return;
        } catch (err: any) {
          if (err?.name === 'AbortError') return;
        }
      }

      // Desktop fallback: copy image to clipboard + download PNG + open WhatsApp with prefilled text
      const copiedImg = await tryCopyImageToClipboard(blob);
      triggerBlobDownload(blob, filename);
      const digits = (data.clientPhone || '').replace(/[^\d]/g, '');
      const waUrl = digits
        ? `https://wa.me/${digits}?text=${encodeURIComponent(text)}`
        : `https://wa.me/?text=${encodeURIComponent(text)}`;
      triggerSafeExternalLink(waUrl, true);
      showTempBanner(
        copiedImg
          ? `WhatsApp opened with text — press Ctrl+V / Cmd+V to paste the PNG image (also downloaded as ${filename}).`
          : `WhatsApp opened with text — attach the downloaded ${filename} image.`
      );
    } finally {
      setIsDownloading(null);
    }
  };

  const handleShareEmail = async () => {
    setIsDownloading('share-email');
    try {
      const { blob, filename } = await getShareImageBlobAndName();
      const text = shareMessage.trim() || buildShortShareMessage(data);
      const from = data.businessName || data.senderName || 'Invoice';
      const subject = `Invoice ${data.invoiceNumber} & Receipt ${data.receiptNumber} — ${from}`;

      const copiedImg = await tryCopyImageToClipboard(blob);
      triggerBlobDownload(blob, filename);

      const recipient = encodeURIComponent((data.clientEmail || '').trim());
      const mailtoUrl = `mailto:${recipient}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`;
      triggerSafeExternalLink(mailtoUrl, false);
      showTempBanner(
        copiedImg
          ? `Email draft opened — paste (Ctrl+V / Cmd+V) or attach the downloaded ${filename}.`
          : `Email draft opened — attach the downloaded ${filename} image.`
      );
    } finally {
      setIsDownloading(null);
    }
  };

  const handleNativeShare = async () => {
    setIsDownloading('share-native');
    try {
      const { blob, filename } = await getShareImageBlobAndName();
      const file = new File([blob], filename, { type: 'image/png' });
      const text = shareMessage.trim() || buildShortShareMessage(data);
      if (navigator.share && navigator.canShare?.({ files: [file] })) {
        await navigator.share({
          title: `Invoice ${data.invoiceNumber} & Receipt`,
          text,
          files: [file],
        });
      } else {
        triggerBlobDownload(blob, filename);
        showTempBanner(`Image saved as ${filename} for sharing.`);
      }
    } catch (err: any) {
      if (err?.name !== 'AbortError') {
        showTempBanner('Could not open system share sheet — use WhatsApp or Email buttons.');
      }
    } finally {
      setIsDownloading(null);
    }
  };

  const inputClass =
    'w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50/70 dark:bg-zinc-950 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-blue-600 dark:focus:border-blue-400 transition-colors';
  const labelClass = 'block text-[11px] font-semibold text-slate-600 dark:text-zinc-400 mb-1';

  return (
    <div className="space-y-5">
      {/* Top Studio Header & 2-Step Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-zinc-800">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
            <Receipt className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white tracking-tight truncate">
              Invoice &amp; Receipt Generator
            </h2>
            <p className="text-xs text-slate-500 dark:text-zinc-400 truncate">
              Fill once — get both Invoice &amp; Receipt ready to download or share as an image.
            </p>
          </div>
        </div>

        {/* 2-Step Switcher */}
        <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shrink-0 self-start sm:self-auto">
          <button
            type="button"
            data-compact-control="true"
            onClick={() => setStep('edit')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
              step === 'edit'
                ? 'bg-blue-600 text-white'
                : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            1. Create Invoice
          </button>
          <button
            type="button"
            data-compact-control="true"
            onClick={() => void handleGenerate()}
            disabled={isGenerating}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
              step === 'output'
                ? 'bg-blue-600 text-white'
                : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {isGenerating && <Loader2 className="w-3 h-3 animate-spin" />}
            <span>2. Invoice &amp; Receipt</span>
          </button>
        </div>
      </div>

      {/* Inline Status Banner */}
      {banner && (
        <div className="px-3.5 py-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-700/50 text-xs text-emerald-800 dark:text-emerald-200 flex items-center justify-between gap-2 font-medium">
          <div className="flex items-center gap-2 min-w-0">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>{banner}</span>
          </div>
          <button
            type="button"
            data-compact-control="true"
            onClick={() => setBanner(null)}
            aria-label="Dismiss message"
            className="p-0.5 text-emerald-700 dark:text-emerald-300 hover:opacity-75 cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* ================================================================= */}
      {/* STEP 1: CREATE INVOICE (FILL DATA)                                */}
      {/* ================================================================= */}
      {step === 'edit' && (
        <div className="space-y-4">
          {/* Quick Presets + Profile Auto-Fill Strip */}
          <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/70 p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-zinc-100">
                <Bookmark className="w-3.5 h-3.5 text-blue-600" />
                <span>Presets</span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-compact-control="true"
                  onClick={handleAutoFillFromProfile}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-950/70 text-[11px] font-bold cursor-pointer transition-colors"
                >
                  <UserCheck className="w-3.5 h-3.5" />
                  <span>{hasProfileInfo ? 'Auto-Fill from Profile' : 'Profile Auto-Fill'}</span>
                </button>

                <button
                  type="button"
                  data-compact-control="true"
                  onClick={() => setShowSavePreset((s) => !s)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-slate-700 dark:text-zinc-200 hover:border-blue-500 text-[11px] font-semibold cursor-pointer transition-colors"
                >
                  <Save className="w-3 h-3" />
                  <span>Save as Preset</span>
                </button>
              </div>
            </div>

            {showSavePreset && (
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-2 border-t border-slate-100 dark:border-zinc-800">
                <input
                  type="text"
                  value={presetNameInput}
                  onChange={(e) => setPresetNameInput(e.target.value)}
                  placeholder="Preset name (e.g. Web Design Retainer, My Shop)"
                  className={`${inputClass} flex-1`}
                />
                <button
                  type="button"
                  data-compact-control="true"
                  onClick={handleSaveCustomPreset}
                  className="px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer shrink-0"
                >
                  Save Preset
                </button>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-1.5">
              {customPresets.map((p) => (
                <div
                  key={p.id}
                  className={`inline-flex items-center rounded-lg border text-[11px] font-semibold transition-colors ${
                    activePresetId === p.id
                      ? 'border-blue-600 bg-blue-600 text-white'
                      : 'border-emerald-200 dark:border-emerald-800 bg-emerald-50/80 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-200'
                  }`}
                >
                  <button
                    type="button"
                    data-compact-control="true"
                    onClick={() => handleApplyPreset(p)}
                    className="px-2.5 py-1 cursor-pointer"
                  >
                    ★ {p.name}
                  </button>
                  <button
                    type="button"
                    data-compact-control="true"
                    onClick={() => handleDeleteCustomPreset(p.id)}
                    title="Delete preset"
                    aria-label={`Delete preset ${p.name}`}
                    className="pr-2 pl-0.5 py-1 opacity-70 hover:opacity-100 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
              {BUILTIN_INVOICE_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  data-compact-control="true"
                  onClick={() => handleApplyPreset(p)}
                  className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer transition-colors ${
                    activePresetId === p.id
                      ? 'border-blue-600 bg-blue-600 text-white'
                      : 'border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-950 text-slate-700 dark:text-zinc-300 hover:border-blue-400'
                  }`}
                >
                  {p.name}
                </button>
              ))}
            </div>
          </div>

          {/* Theme Color & Invoice Metadata */}
          <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/70 p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                Invoice &amp; Payment Info
              </h3>
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] text-slate-500 dark:text-zinc-400 mr-1">Style:</span>
                {INVOICE_THEMES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    data-compact-control="true"
                    title={t.name}
                    aria-label={`Select ${t.name} theme`}
                    onClick={() => updateField('themeId', t.id)}
                    className={`w-5 h-5 rounded-full cursor-pointer transition-transform ${
                      data.themeId === t.id
                        ? 'ring-2 ring-offset-2 ring-blue-600 dark:ring-offset-zinc-900 scale-110'
                        : 'opacity-80 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: t.primary }}
                  />
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className={labelClass}>Invoice #</label>
                <input
                  type="text"
                  value={data.invoiceNumber}
                  onChange={(e) => updateField('invoiceNumber', e.target.value)}
                  className={`${inputClass} font-mono`}
                />
              </div>
              <div>
                <label className={labelClass}>Receipt #</label>
                <input
                  type="text"
                  value={data.receiptNumber}
                  onChange={(e) => updateField('receiptNumber', e.target.value)}
                  className={`${inputClass} font-mono`}
                />
              </div>
              <div>
                <label className={labelClass}>Currency</label>
                <select
                  value={data.currency}
                  onChange={(e) => updateField('currency', e.target.value)}
                  className={inputClass}
                >
                  {INVOICE_CURRENCIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelClass}>Payment Status</label>
                <select
                  value={data.paymentStatus}
                  onChange={(e) => {
                    const nextStatus = e.target.value as InvoicePaymentStatus;
                    setData((prev) => ({
                      ...prev,
                      paymentStatus: nextStatus,
                      amountPaid:
                        nextStatus === 'paid'
                          ? calculateInvoiceTotals(prev).grandTotal
                          : nextStatus === 'pending'
                          ? 0
                          : prev.amountPaid,
                    }));
                  }}
                  className={inputClass}
                >
                  <option value="paid">Paid in Full</option>
                  <option value="partial">Partially Paid</option>
                  <option value="pending">Pending / Unpaid</option>
                </select>
              </div>

              <div>
                <label className={labelClass}>Issue Date</label>
                <input
                  type="date"
                  value={data.issueDate}
                  onChange={(e) => updateField('issueDate', e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Due Date</label>
                <input
                  type="date"
                  value={data.dueDate}
                  onChange={(e) => updateField('dueDate', e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Payment Method</label>
                <select
                  value={data.paymentMethod}
                  onChange={(e) => updateField('paymentMethod', e.target.value)}
                  className={inputClass}
                >
                  {PAYMENT_METHODS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelClass}>Transaction Ref (Optional)</label>
                <input
                  type="text"
                  value={data.transactionRef}
                  onChange={(e) => updateField('transactionRef', e.target.value)}
                  placeholder="e.g. TXN-88421"
                  className={`${inputClass} font-mono`}
                />
              </div>
            </div>
          </div>

          {/* From (Sender) & Bill To (Client) side-by-side */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* From */}
            <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/70 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                  From (Your Business)
                </h3>
                <div className="flex items-center gap-1.5">
                  <input
                    ref={logoInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (f) updateField('logoUrl', await readFileAsDataUrl(f));
                      e.target.value = '';
                    }}
                  />
                  <button
                    type="button"
                    data-compact-control="true"
                    onClick={() => logoInputRef.current?.click()}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 dark:border-zinc-700 text-[11px] font-semibold text-slate-600 dark:text-zinc-300 hover:border-blue-500 cursor-pointer"
                  >
                    <ImagePlus className="w-3 h-3" />
                    <span>{data.logoUrl ? 'Change Logo' : 'Add Logo'}</span>
                  </button>
                  {data.logoUrl && (
                    <button
                      type="button"
                      data-compact-control="true"
                      onClick={() => updateField('logoUrl', undefined)}
                      aria-label="Remove logo"
                      className="p-1 rounded-md text-slate-400 hover:text-red-500 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="sm:col-span-2">
                  <label className={labelClass}>Business / Company Name</label>
                  <input
                    type="text"
                    value={data.businessName}
                    onChange={(e) => updateField('businessName', e.target.value)}
                    placeholder="e.g. Studio Pixel LLC"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Your Name</label>
                  <input
                    type="text"
                    value={data.senderName}
                    onChange={(e) => updateField('senderName', e.target.value)}
                    placeholder="Full name"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Role / Title</label>
                  <input
                    type="text"
                    value={data.senderRole}
                    onChange={(e) => updateField('senderRole', e.target.value)}
                    placeholder="e.g. Founder, Designer"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Email</label>
                  <input
                    type="email"
                    value={data.senderEmail}
                    onChange={(e) => updateField('senderEmail', e.target.value)}
                    placeholder="billing@company.com"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Phone</label>
                  <input
                    type="tel"
                    value={data.senderPhone}
                    onChange={(e) => updateField('senderPhone', e.target.value)}
                    placeholder="+92 300 1234567"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Address</label>
                  <input
                    type="text"
                    value={data.senderAddress}
                    onChange={(e) => updateField('senderAddress', e.target.value)}
                    placeholder="City, Country"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Tax / NTN / CNIC (Optional)</label>
                  <input
                    type="text"
                    value={data.senderTaxId}
                    onChange={(e) => updateField('senderTaxId', e.target.value)}
                    placeholder="Tax or ID number"
                    className={`${inputClass} font-mono`}
                  />
                </div>
              </div>

              {/* Signature strip */}
              <div className="pt-2 border-t border-slate-100 dark:border-zinc-800 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <PenTool className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  {data.signatureUrl ? (
                    <img
                      src={data.signatureUrl}
                      alt="Authorized signature"
                      className="h-7 max-w-[120px] object-contain bg-white rounded border border-slate-200 px-1"
                    />
                  ) : (
                    <span className="text-[11px] text-slate-500 dark:text-zinc-400">
                      No signature attached
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5">
                  <input
                    ref={sigInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (f) updateField('signatureUrl', await readFileAsDataUrl(f));
                      e.target.value = '';
                    }}
                  />
                  <button
                    type="button"
                    data-compact-control="true"
                    onClick={() => sigInputRef.current?.click()}
                    className="px-2 py-1 rounded-md border border-slate-200 dark:border-zinc-700 text-[11px] font-semibold text-slate-600 dark:text-zinc-300 hover:border-blue-500 cursor-pointer"
                  >
                    {data.signatureUrl ? 'Replace' : 'Upload Sign'}
                  </button>
                  {data.signatureUrl && (
                    <button
                      type="button"
                      data-compact-control="true"
                      onClick={() => updateField('signatureUrl', undefined)}
                      aria-label="Remove signature"
                      className="p-1 text-slate-400 hover:text-red-500 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Bill To */}
            <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/70 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                  Bill To (Client)
                </h3>
                <span className="text-[11px] text-slate-400 dark:text-zinc-500">
                  Used for WhatsApp &amp; Email share
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="sm:col-span-2">
                  <label className={labelClass}>Client Full Name</label>
                  <input
                    type="text"
                    value={data.clientName}
                    onChange={(e) => updateField('clientName', e.target.value)}
                    placeholder="e.g. Sarah Ahmed"
                    className={inputClass}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className={labelClass}>Client Company (Optional)</label>
                  <input
                    type="text"
                    value={data.clientCompany}
                    onChange={(e) => updateField('clientCompany', e.target.value)}
                    placeholder="e.g. Acme Corp"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Client Email</label>
                  <input
                    type="email"
                    value={data.clientEmail}
                    onChange={(e) => updateField('clientEmail', e.target.value)}
                    placeholder="client@example.com"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>WhatsApp / Phone #</label>
                  <input
                    type="tel"
                    value={data.clientPhone}
                    onChange={(e) => updateField('clientPhone', e.target.value)}
                    placeholder="e.g. +92 300 9876543"
                    className={inputClass}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className={labelClass}>Client Address (Optional)</label>
                  <input
                    type="text"
                    value={data.clientAddress}
                    onChange={(e) => updateField('clientAddress', e.target.value)}
                    placeholder="Street, City, Country"
                    className={inputClass}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Line Items */}
          <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/70 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                Items / Services
              </h3>
              <button
                type="button"
                data-compact-control="true"
                onClick={handleAddItem}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-100 text-[11px] font-bold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Item</span>
              </button>
            </div>

            <div className="space-y-2">
              {data.items.map((item, idx) => {
                const rowTotal =
                  Math.max(0, Number(item.quantity) || 0) *
                  Math.max(0, Number(item.unitPrice) || 0);
                return (
                  <div
                    key={item.id}
                    className="grid grid-cols-12 gap-2 items-center p-2 rounded-lg bg-slate-50/70 dark:bg-zinc-950/60 border border-slate-200/70 dark:border-zinc-800"
                  >
                    <div className="col-span-12 sm:col-span-6">
                      <input
                        type="text"
                        value={item.description}
                        onChange={(e) =>
                          handleUpdateItem(item.id, { description: e.target.value })
                        }
                        placeholder={`Item ${idx + 1} description`}
                        className={inputClass}
                      />
                    </div>
                    <div className="col-span-4 sm:col-span-2">
                      <input
                        type="number"
                        min={0}
                        step="any"
                        value={item.quantity}
                        onChange={(e) =>
                          handleUpdateItem(item.id, {
                            quantity: parseFloat(e.target.value) || 0,
                          })
                        }
                        aria-label="Quantity"
                        placeholder="Qty"
                        className={`${inputClass} font-mono text-right`}
                      />
                    </div>
                    <div className="col-span-5 sm:col-span-2">
                      <input
                        type="number"
                        min={0}
                        step="any"
                        value={item.unitPrice}
                        onChange={(e) =>
                          handleUpdateItem(item.id, {
                            unitPrice: parseFloat(e.target.value) || 0,
                          })
                        }
                        aria-label="Unit price"
                        placeholder="Price"
                        className={`${inputClass} font-mono text-right`}
                      />
                    </div>
                    <div className="col-span-3 sm:col-span-2 flex items-center justify-end gap-1.5">
                      <span className="text-xs font-mono font-bold text-slate-900 dark:text-white truncate">
                        {formatMoney(rowTotal, data.currency)}
                      </span>
                      <button
                        type="button"
                        data-compact-control="true"
                        onClick={() => handleRemoveItem(item.id)}
                        disabled={data.items.length <= 1}
                        aria-label="Remove item"
                        className="p-1 text-slate-400 hover:text-red-500 disabled:opacity-30 cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Tax, Discount & Summary */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-3 border-t border-slate-100 dark:border-zinc-800">
              <div className="lg:col-span-7 space-y-2.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className={labelClass}>Payment Details / Bank / IBAN</label>
                    <textarea
                      rows={2}
                      value={data.paymentInstructions}
                      onChange={(e) => updateField('paymentInstructions', e.target.value)}
                      placeholder="Bank name, account title, IBAN, EasyPaisa..."
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Notes / Terms</label>
                    <textarea
                      rows={2}
                      value={data.notes}
                      onChange={(e) => updateField('notes', e.target.value)}
                      placeholder="Thank you note or exchange terms..."
                      className={inputClass}
                    />
                  </div>
                </div>
                <div>
                  <label className={labelClass}>Payment / Verification QR Link (Optional)</label>
                  <input
                    type="url"
                    value={data.paymentQrLink}
                    onChange={(e) => updateField('paymentQrLink', e.target.value)}
                    placeholder="https://pay.example.com/..."
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="lg:col-span-5 rounded-xl bg-slate-50 dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 p-3.5 space-y-2.5 text-xs">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className={labelClass}>Tax (%)</label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step="any"
                      value={data.taxPercent}
                      onChange={(e) =>
                        updateField('taxPercent', parseFloat(e.target.value) || 0)
                      }
                      className={`${inputClass} font-mono`}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Discount</label>
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        min={0}
                        step="any"
                        value={data.discountValue}
                        onChange={(e) =>
                          updateField('discountValue', parseFloat(e.target.value) || 0)
                        }
                        className={`${inputClass} font-mono`}
                      />
                      <select
                        value={data.discountType}
                        onChange={(e) =>
                          updateField('discountType', e.target.value as InvoiceDiscountType)
                        }
                        aria-label="Discount type"
                        className="px-2 py-2 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-mono text-slate-800 dark:text-zinc-200"
                      >
                        <option value="flat">Flat</option>
                        <option value="percent">%</option>
                      </select>
                    </div>
                  </div>
                </div>

                {data.paymentStatus === 'partial' && (
                  <div>
                    <label className={labelClass}>Amount Paid Now</label>
                    <input
                      type="number"
                      min={0}
                      max={totals.grandTotal}
                      step="any"
                      value={data.amountPaid}
                      onChange={(e) =>
                        updateField('amountPaid', parseFloat(e.target.value) || 0)
                      }
                      className={`${inputClass} font-mono`}
                    />
                  </div>
                )}

                <div className="pt-2 border-t border-slate-200 dark:border-zinc-800 space-y-1">
                  <div className="flex justify-between text-slate-500 dark:text-zinc-400">
                    <span>Subtotal</span>
                    <span className="font-mono">{formatMoney(totals.subtotal, data.currency)}</span>
                  </div>
                  {totals.discountAmount > 0 && (
                    <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                      <span>Discount</span>
                      <span className="font-mono">
                        - {formatMoney(totals.discountAmount, data.currency)}
                      </span>
                    </div>
                  )}
                  {totals.taxAmount > 0 && (
                    <div className="flex justify-between text-slate-500 dark:text-zinc-400">
                      <span>Tax ({data.taxPercent}%)</span>
                      <span className="font-mono">{formatMoney(totals.taxAmount, data.currency)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-sm font-extrabold text-slate-950 dark:text-white pt-1.5 border-t border-slate-200 dark:border-zinc-800">
                    <span>Total</span>
                    <span className="font-mono">{formatMoney(totals.grandTotal, data.currency)}</span>
                  </div>
                  <div className="flex justify-between text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                    <span>Paid</span>
                    <span className="font-mono">{formatMoney(totals.amountPaid, data.currency)}</span>
                  </div>
                  {totals.balanceDue > 0 && (
                    <div className="flex justify-between text-[11px] font-semibold text-red-600 dark:text-red-400">
                      <span>Balance Due</span>
                      <span className="font-mono">{formatMoney(totals.balanceDue, data.currency)}</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Primary Generate Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              Generates both <strong className="text-slate-800 dark:text-zinc-200">Invoice ({data.invoiceNumber})</strong> &amp; <strong className="text-slate-800 dark:text-zinc-200">Receipt ({data.receiptNumber})</strong> together.
            </p>
            <button
              type="button"
              onClick={() => void handleGenerate()}
              disabled={isGenerating}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-bold cursor-pointer transition-colors disabled:opacity-60"
            >
              {isGenerating ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Receipt className="w-4 h-4" />
              )}
              <span>{isGenerating ? 'Generating...' : 'Generate Invoice & Receipt'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* STEP 2: OUTPUT — INVOICE & RECEIPT TOGETHER + DIRECT SHARE        */}
      {/* ================================================================= */}
      {step === 'output' && (
        <div className="space-y-5">
          {/* One-Click Download Both Bar */}
          <div className="rounded-xl border border-blue-200 dark:border-blue-900/60 bg-blue-50/70 dark:bg-blue-950/25 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <p className="text-sm font-extrabold text-slate-900 dark:text-white">
                Both Documents Ready — {formatMoney(totals.grandTotal, data.currency)}
              </p>
              <p className="text-xs text-slate-600 dark:text-zinc-400">
                Invoice {data.invoiceNumber} &amp; Receipt {data.receiptNumber} · Download both in one click or share directly as an image.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-compact-control="true"
                onClick={() => setStep('edit')}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-slate-700 dark:text-zinc-200 text-xs font-semibold hover:border-slate-400 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Edit</span>
              </button>

              <button
                type="button"
                onClick={() => void handleDownloadBothPdf()}
                disabled={isDownloading !== null}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {isDownloading === 'both-pdf' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                <span>Download Both (PDF)</span>
              </button>

              <button
                type="button"
                data-compact-control="true"
                onClick={() => void handleDownloadCombinedPdf()}
                disabled={isDownloading !== null}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-blue-300 dark:border-blue-800 bg-white dark:bg-zinc-900 text-blue-700 dark:text-blue-300 hover:bg-blue-50 text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Combined 2-Page PDF</span>
              </button>

              <button
                type="button"
                data-compact-control="true"
                onClick={() => void handleDownloadBothPng()}
                disabled={isDownloading !== null}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-slate-800 dark:text-zinc-100 hover:border-blue-500 text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                <FileImage className="w-3.5 h-3.5" />
                <span>Download Both (PNG)</span>
              </button>
            </div>
          </div>

          {/* Direct Share Panel: WhatsApp & Email (Image + Short Text) */}
          <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/80 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Share2 className="w-4 h-4 text-blue-600" />
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-zinc-200">
                  Direct Share (Image + Short Text)
                </h3>
              </div>

              {/* Image attachment selector */}
              <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800">
                {(
                  [
                    { id: 'invoice', label: 'Invoice PNG' },
                    { id: 'receipt', label: 'Receipt PNG' },
                    { id: 'both', label: 'Both Side-by-Side' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    data-compact-control="true"
                    onClick={() => setShareChoice(opt.id)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-bold cursor-pointer transition-colors ${
                      shareChoice === opt.id
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
              <div className="lg:col-span-7 space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-semibold text-slate-500 dark:text-zinc-400">
                    Short description message (editable)
                  </label>
                  <button
                    type="button"
                    data-compact-control="true"
                    onClick={() => void handleCopyShareText()}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                  >
                    {copiedMsg ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedMsg ? 'Copied' : 'Copy Text'}</span>
                  </button>
                </div>
                <textarea
                  rows={5}
                  value={shareMessage}
                  onChange={(e) => setShareMessage(e.target.value)}
                  className={`${inputClass} leading-relaxed`}
                />
              </div>

              <div className="lg:col-span-5 flex flex-col gap-2 pt-0 lg:pt-5">
                <button
                  type="button"
                  data-compact-control="true"
                  onClick={() => void handleShareWhatsApp()}
                  disabled={isDownloading !== null}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer transition-colors disabled:opacity-60"
                >
                  {isDownloading === 'share-wa' ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <MessageCircle className="w-4 h-4" />
                  )}
                  <span>Share on WhatsApp (Image + Text)</span>
                </button>

                <button
                  type="button"
                  data-compact-control="true"
                  onClick={() => void handleShareEmail()}
                  disabled={isDownloading !== null}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:opacity-90 text-xs font-bold cursor-pointer transition-opacity disabled:opacity-60"
                >
                  {isDownloading === 'share-email' ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Mail className="w-4 h-4" />
                  )}
                  <span>Share via Email (Image + Text)</span>
                </button>

                {typeof navigator !== 'undefined' && typeof navigator.share === 'function' && (
                  <button
                    type="button"
                    data-compact-control="true"
                    onClick={() => void handleNativeShare()}
                    disabled={isDownloading !== null}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-950 text-slate-700 dark:text-zinc-200 hover:border-blue-500 text-xs font-semibold cursor-pointer"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span>More Share Options</span>
                  </button>
                )}

                <p className="text-[11px] text-slate-500 dark:text-zinc-400 leading-snug">
                  On mobile, the PNG image attaches directly. On desktop, the PNG is copied to clipboard &amp; downloaded so you can paste or attach right in WhatsApp or Email.
                </p>
              </div>
            </div>
          </div>

          {/* Side-by-Side Invoice & Receipt Previews */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Invoice Card */}
            <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden flex flex-col">
              <div className="px-4 py-2.5 border-b border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950 flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-extrabold text-slate-900 dark:text-white">
                    Invoice · {data.invoiceNumber}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    data-compact-control="true"
                    onClick={() => void handleDownloadSingle('invoice', 'pdf')}
                    disabled={isDownloading !== null}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold cursor-pointer"
                  >
                    <FileDown className="w-3 h-3" />
                    <span>PDF</span>
                  </button>
                  <button
                    type="button"
                    data-compact-control="true"
                    onClick={() => void handleDownloadSingle('invoice', 'png')}
                    disabled={isDownloading !== null}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-slate-700 dark:text-zinc-200 hover:border-blue-500 text-[11px] font-bold cursor-pointer"
                  >
                    <FileImage className="w-3 h-3" />
                    <span>PNG</span>
                  </button>
                </div>
              </div>
              <div className="p-3 bg-slate-100/80 dark:bg-zinc-950/80 flex-1 flex items-center justify-center">
                {invoicePreviewUrl ? (
                  <img
                    src={invoicePreviewUrl}
                    alt={`Invoice ${data.invoiceNumber}`}
                    className="w-full h-auto rounded-lg border border-slate-200 dark:border-zinc-800 shadow-sm bg-white"
                  />
                ) : (
                  <div className="py-20 text-xs text-slate-400">Rendering invoice…</div>
                )}
              </div>
            </div>

            {/* Receipt Card */}
            <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden flex flex-col">
              <div className="px-4 py-2.5 border-b border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950 flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-extrabold text-slate-900 dark:text-white">
                    Payment Receipt · {data.receiptNumber}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    data-compact-control="true"
                    onClick={() => void handleDownloadSingle('receipt', 'pdf')}
                    disabled={isDownloading !== null}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold cursor-pointer"
                  >
                    <FileDown className="w-3 h-3" />
                    <span>PDF</span>
                  </button>
                  <button
                    type="button"
                    data-compact-control="true"
                    onClick={() => void handleDownloadSingle('receipt', 'png')}
                    disabled={isDownloading !== null}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-slate-700 dark:text-zinc-200 hover:border-blue-500 text-[11px] font-bold cursor-pointer"
                  >
                    <FileImage className="w-3 h-3" />
                    <span>PNG</span>
                  </button>
                </div>
              </div>
              <div className="p-3 bg-slate-100/80 dark:bg-zinc-950/80 flex-1 flex items-center justify-center">
                {receiptPreviewUrl ? (
                  <img
                    src={receiptPreviewUrl}
                    alt={`Receipt ${data.receiptNumber}`}
                    className="w-full h-auto rounded-lg border border-slate-200 dark:border-zinc-800 shadow-sm bg-white"
                  />
                ) : (
                  <div className="py-20 text-xs text-slate-400">Rendering receipt…</div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
