import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookmarkPlus,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  FileDown,
  FileImage,
  FileText,
  Hash,
  ImagePlus,
  Loader2,
  Mail,
  MessageCircle,
  Package,
  PenTool,
  Plus,
  Printer,
  Receipt,
  Save,
  Share2,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import {
  InvoiceCatalogItem,
  InvoiceClientRecord,
  InvoiceCounterRecord,
  InvoicePresetCloudRecord,
  UserProfileData,
} from '../types';
import {
  auth,
  bumpInvoiceCounter,
  deleteCloudInvoicePreset,
  deleteInvoiceCatalogItem,
  deleteInvoiceClient,
  getCloudInvoicePresets,
  getInvoiceCatalogItems,
  getInvoiceClients,
  getInvoiceCounter,
  saveCloudInvoicePreset,
  saveInvoiceCatalogItem,
  saveInvoiceClient,
} from '../firebase';
import {
  BUILTIN_INVOICE_PRESETS,
  INVOICE_CURRENCIES,
  INVOICE_THEMES,
  InvoiceData,
  InvoiceDiscountType,
  InvoiceLineItem,
  InvoicePaymentStatus,
  InvoiceSavedPreset,
  InvoiceThemeId,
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
  onSendPdfToTool?: (
    file: File,
    targetTool: 'pdf-sign' | 'pdf-compress' | 'pdf-split' | 'pdf-organize'
  ) => void;
}

type WizardStep = 1 | 2 | 3;
type ShareImageChoice = 'invoice' | 'receipt' | 'both';

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read selected image.'));
    reader.readAsDataURL(file);
  });
}

/**
 * Clean empty initial state (no mock line items, amounts, or sample notes).
 * Populates sender fields strictly from the signed-in user's saved Profile when present.
 */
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
    items: [{ id: 'item-1', description: '', quantity: 1, unitPrice: 0 }],
    taxPercent: 0,
    discountType: 'flat',
    discountValue: 0,
    amountPaid: 0,
    paymentInstructions: '',
    notes: '',
    paymentQrLink: '',
  };
}

function themeFromAccent(accentColor?: string): InvoiceThemeId {
  const match = INVOICE_THEMES.find(
    (t) =>
      t.primary.toLowerCase() === String(accentColor || '').toLowerCase() ||
      t.accent.toLowerCase() === String(accentColor || '').toLowerCase()
  );
  return match?.id || 'cobalt';
}

function cloudPresetToLocal(record: InvoicePresetCloudRecord): InvoiceSavedPreset {
  return {
    id: record.id,
    name: record.name,
    createdAt: record.createdAt,
    data: {
      themeId: themeFromAccent(record.accentColor),
      currency: record.currency || 'USD',
      taxPercent: Number(record.taxRate) || 0,
      discountType: record.discountType === 'percent' ? 'percent' : 'flat',
      discountValue: Number(record.discount) || 0,
      paymentStatus: record.paymentStatus === 'unpaid' ? 'pending' : record.paymentStatus,
      paymentMethod: record.paymentMethod || 'Bank Transfer',
      notes: record.notes || '',
    },
  };
}

function formatSeqInvoiceNumber(prefix: string, seq: number): string {
  const cleanPrefix = (prefix || 'INV-').trim();
  const year = new Date().getFullYear();
  const padded = String(Math.max(1, seq)).padStart(3, '0');
  if (cleanPrefix.endsWith('-')) {
    return `${cleanPrefix}${year}-${padded}`;
  }
  return `${cleanPrefix}-${year}-${padded}`;
}

export const PdfInvoiceTool: React.FC<PdfInvoiceToolProps> = ({
  userProfile,
  userEmail,
  onTaskComplete,
  onSendPdfToTool,
}) => {
  const [step, setStep] = useState<WizardStep>(1);
  const [data, setData] = useState<InvoiceData>(() => buildInitialData(userProfile, userEmail));
  const [customPresets, setCustomPresets] = useState<InvoiceSavedPreset[]>(() =>
    loadCustomInvoicePresets()
  );
  const [savedClients, setSavedClients] = useState<InvoiceClientRecord[]>([]);
  const [catalogItems, setCatalogItems] = useState<InvoiceCatalogItem[]>([]);
  const [invoiceCounter, setInvoiceCounter] = useState<InvoiceCounterRecord | null>(null);
  const [presetNameInput, setPresetNameInput] = useState('');
  const [showSavePreset, setShowSavePreset] = useState(false);
  const [activePresetId, setActivePresetId] = useState<string | null>(null);
  const [showOptionalBusiness, setShowOptionalBusiness] = useState(false);
  const [showOptionalNotes, setShowOptionalNotes] = useState(false);
  const [printMode, setPrintMode] = useState<'receipt-80mm' | 'invoice-a4' | null>(null);

  const [isGenerating, setIsGenerating] = useState(false);
  const [isDownloading, setIsDownloading] = useState<string | null>(null);
  const [invoicePreviewUrl, setInvoicePreviewUrl] = useState<string | null>(null);
  const [receiptPreviewUrl, setReceiptPreviewUrl] = useState<string | null>(null);
  const invoiceCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const receiptCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [shareChoice, setShareChoice] = useState<ShareImageChoice>('both');
  const [shareMessage, setShareMessage] = useState('');
  const [copiedMsg, setCopiedMsg] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);

  const logoInputRef = useRef<HTMLInputElement>(null);
  const sigInputRef = useRef<HTMLInputElement>(null);
  const profileAppliedRef = useRef(false);

  // Load cloud-synced clients, catalog items, cloud presets, and sequence counter
  useEffect(() => {
    let cancelled = false;
    const loadWorkspace = async () => {
      const [clients, items, cloudPresets, counter] = await Promise.all([
        getInvoiceClients(userEmail),
        getInvoiceCatalogItems(userEmail),
        getCloudInvoicePresets(userEmail),
        getInvoiceCounter(auth.currentUser, 'INV-'),
      ]);
      if (cancelled) return;
      setSavedClients(clients);
      setCatalogItems(items);
      setInvoiceCounter(counter);
      if (cloudPresets.length > 0) {
        setCustomPresets((localList) => {
          const merged = new Map<string, InvoiceSavedPreset>();
          cloudPresets.map(cloudPresetToLocal).forEach((p) => merged.set(p.id, p));
          localList.forEach((p) => {
            if (!merged.has(p.id)) merged.set(p.id, p);
          });
          return Array.from(merged.values())
            .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
            .slice(0, 25);
        });
      }
    };
    void loadWorkspace();
    return () => {
      cancelled = true;
    };
  }, [userEmail]);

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
    showTempBanner('Auto-filled your business details & signature from Profile.');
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
    showTempBanner(`Applied preset "${preset.name}".`);
  };

  const handleSaveCustomPreset = async () => {
    const label = presetNameInput.trim() || data.businessName.trim() || 'My Preset';
    const id = `custom_${Date.now()}`;
    const nextPreset: InvoiceSavedPreset = {
      id,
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
    const nextList = [nextPreset, ...customPresets].slice(0, 25);
    setCustomPresets(nextList);
    saveCustomInvoicePresets(nextList);
    setPresetNameInput('');
    setShowSavePreset(false);
    setActivePresetId(nextPreset.id);

    const themeObj = INVOICE_THEMES.find((t) => t.id === data.themeId) || INVOICE_THEMES[0];
    await saveCloudInvoicePreset({
      id,
      name: nextPreset.name,
      currency: data.currency,
      prefix: invoiceCounter?.prefix || 'INV-',
      taxRate: data.taxPercent,
      discount: data.discountValue,
      discountType: data.discountType === 'percent' ? 'percent' : 'fixed',
      paymentStatus: data.paymentStatus === 'pending' ? 'unpaid' : data.paymentStatus,
      paymentMethod: data.paymentMethod,
      notes: data.notes,
      accentColor: themeObj.primary,
      templateStyle: 'executive',
      userEmail: userEmail || auth.currentUser?.email || 'guest@local',
      createdAt: nextPreset.createdAt,
      updatedAt: nextPreset.createdAt,
    });
    showTempBanner(`Saved preset "${nextPreset.name}" to your workspace.`);
  };

  const handleDeleteCustomPreset = async (id: string) => {
    const nextList = customPresets.filter((p) => p.id !== id);
    setCustomPresets(nextList);
    saveCustomInvoicePresets(nextList);
    if (activePresetId === id) setActivePresetId(null);
    await deleteCloudInvoicePreset(id);
  };

  const handleAssignNextInvoiceNumber = async () => {
    const seqNum = invoiceCounter?.nextNumber || 1;
    const prefix = invoiceCounter?.prefix || 'INV-';
    const nextCode = formatSeqInvoiceNumber(prefix, seqNum);
    updateField('invoiceNumber', nextCode);
    const bumped = await bumpInvoiceCounter(auth.currentUser, prefix, seqNum + 1);
    setInvoiceCounter(bumped);
    showTempBanner(`Assigned next sequential number ${nextCode}.`);
  };

  const handleSaveCurrentClient = async () => {
    const cleanName = data.clientName.trim() || data.clientCompany.trim();
    if (!cleanName) {
      showTempBanner('Enter customer name first before saving to Saved Clients.');
      return;
    }
    const existingMatch = savedClients.find(
      (c) => c.name.toLowerCase() === cleanName.toLowerCase()
    );
    const saved = await saveInvoiceClient({
      id: existingMatch?.id || `cli_${Date.now()}`,
      name: cleanName,
      phone: data.clientPhone.trim() || undefined,
      email: data.clientEmail.trim() || undefined,
      address: data.clientAddress.trim() || undefined,
      notes: data.clientCompany.trim() || undefined,
      userEmail: userEmail || auth.currentUser?.email || 'guest@local',
      createdAt: existingMatch?.createdAt || Date.now(),
      updatedAt: Date.now(),
    });
    setSavedClients((prev) => [saved, ...prev.filter((c) => c.id !== saved.id)]);
    showTempBanner(`Saved client "${saved.name}" for future invoices.`);
  };

  const handleApplyClient = (client: InvoiceClientRecord) => {
    setData((prev) => ({
      ...prev,
      clientName: client.name || prev.clientName,
      clientCompany: client.notes || '',
      clientPhone: client.phone || '',
      clientEmail: client.email || '',
      clientAddress: client.address || '',
    }));
    showTempBanner(`Loaded client "${client.name}".`);
  };

  const handleDeleteClientRecord = async (id: string) => {
    setSavedClients((prev) => prev.filter((c) => c.id !== id));
    await deleteInvoiceClient(id);
  };

  const handleSaveItemToCatalog = async (item: InvoiceLineItem) => {
    const desc = item.description.trim();
    if (!desc) {
      showTempBanner('Enter an item description first before saving to catalog.');
      return;
    }
    const existingMatch = catalogItems.find(
      (c) => c.description.toLowerCase() === desc.toLowerCase()
    );
    const saved = await saveInvoiceCatalogItem({
      id: existingMatch?.id || `cat_${Date.now()}`,
      description: desc,
      unitPrice: Math.max(0, Number(item.unitPrice) || 0),
      defaultQty: Math.max(1, Number(item.quantity) || 1),
      userEmail: userEmail || auth.currentUser?.email || 'guest@local',
      createdAt: existingMatch?.createdAt || Date.now(),
      updatedAt: Date.now(),
    });
    setCatalogItems((prev) => [saved, ...prev.filter((c) => c.id !== saved.id)]);
    showTempBanner(`Saved "${saved.description}" to Item Catalog.`);
  };

  const handleInsertCatalogItem = (catalogItem: InvoiceCatalogItem) => {
    setData((prev) => {
      const firstBlankIdx = prev.items.findIndex(
        (it) => !it.description.trim() && (Number(it.unitPrice) || 0) === 0
      );
      if (firstBlankIdx >= 0) {
        const nextItems = prev.items.map((it, i) =>
          i === firstBlankIdx
            ? {
                ...it,
                description: catalogItem.description,
                quantity: catalogItem.defaultQty || 1,
                unitPrice: catalogItem.unitPrice || 0,
              }
            : it
        );
        return { ...prev, items: nextItems };
      }
      return {
        ...prev,
        items: [
          ...prev.items,
          {
            id: `item_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
            description: catalogItem.description,
            quantity: catalogItem.defaultQty || 1,
            unitPrice: catalogItem.unitPrice || 0,
          },
        ],
      };
    });
  };

  const handleDeleteCatalogItemRecord = async (id: string) => {
    setCatalogItems((prev) => prev.filter((c) => c.id !== id));
    await deleteInvoiceCatalogItem(id);
  };

  const handleDirectPrint = (mode: 'receipt-80mm' | 'invoice-a4') => {
    setPrintMode(mode);
    document.body.setAttribute('data-paperlink-print', mode);
    const cleanup = () => {
      document.body.removeAttribute('data-paperlink-print');
      setPrintMode(null);
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    window.setTimeout(() => {
      window.print();
    }, 60);
    window.setTimeout(cleanup, 60000);
  };

  const handleSendInvoiceToPdfTool = async (
    targetTool: 'pdf-sign' | 'pdf-compress' | 'pdf-split' | 'pdf-organize'
  ) => {
    if (!onSendPdfToTool) return;
    setIsDownloading(`handoff-${targetTool}`);
    try {
      const { inv } = await ensureCanvases();
      const blob = await canvasesToPdfBlob([inv]);
      const file = new File([blob], `${invFileBase}.pdf`, { type: 'application/pdf' });
      onSendPdfToTool(file, targetTool);
    } finally {
      setIsDownloading(null);
    }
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
      setStep(3);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      onTaskComplete?.({
        headline: 'Invoice & 80mm Receipt Ready',
        subtext: `${data.invoiceNumber} & ${data.receiptNumber} created for ${data.clientName || 'Customer'}.`,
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
  const recFileBase = `Receipt_80mm_${sanitizeFilePart(data.receiptNumber, 'RCP')}`;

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
      showTempBanner('Downloaded A4 Invoice PDF and 80mm B&W Receipt PDF.');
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
        `${invFileBase}_and_80mm_${sanitizeFilePart(data.receiptNumber, 'RCP')}.pdf`
      );
      showTempBanner('Downloaded combined PDF (Invoice + 80mm B&W Receipt).');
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
      showTempBanner('Downloaded both Invoice & 80mm Receipt PNG images.');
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
      filename: `${invFileBase}_and_80mm_Receipt.png`,
    };
  };

  const tryCopyImageToClipboard = async (blob: Blob): Promise<boolean> => {
    try {
      if (navigator.clipboard && 'write' in navigator.clipboard && typeof ClipboardItem !== 'undefined') {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        return true;
      }
    } catch {
      // Clipboard image write not permitted
    }
    return false;
  };

  const handleCopyShareText = async () => {
    try {
      await navigator.clipboard.writeText(shareMessage);
      setCopiedMsg(true);
      window.setTimeout(() => setCopiedMsg(false), 2000);
    } catch {
      showTempBanner('Select the message text and copy it with Ctrl+C / Cmd+C.');
    }
  };

  const handleShareWhatsApp = async () => {
    setIsDownloading('share-wa');
    try {
      const { blob, filename } = await getShareImageBlobAndName();
      const file = new File([blob], filename, { type: 'image/png' });
      const text = shareMessage.trim() || buildShortShareMessage(data);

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

      const copiedImg = await tryCopyImageToClipboard(blob);
      triggerBlobDownload(blob, filename);
      const digits = (data.clientPhone || '').replace(/[^\d]/g, '');
      const waUrl = digits
        ? `https://wa.me/${digits}?text=${encodeURIComponent(text)}`
        : `https://wa.me/?text=${encodeURIComponent(text)}`;
      triggerSafeExternalLink(waUrl, true);
      showTempBanner(
        copiedImg
          ? `WhatsApp opened with message — paste (Ctrl+V / Cmd+V) or attach ${filename}.`
          : `WhatsApp opened with message — attach the downloaded ${filename}.`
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
          ? `Email draft opened — paste (Ctrl+V / Cmd+V) or attach ${filename}.`
          : `Email draft opened — attach the downloaded ${filename}.`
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
        showTempBanner(`Saved ${filename} for sharing.`);
      }
    } catch (err: any) {
      if (err?.name !== 'AbortError') {
        showTempBanner('Use the WhatsApp or Email buttons to share.');
      }
    } finally {
      setIsDownloading(null);
    }
  };

  const goToStep = (target: WizardStep) => {
    if (target === 3) {
      void handleGenerate();
      return;
    }
    setStep(target);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const inputClass =
    'w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50/70 dark:bg-zinc-950 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-blue-600 dark:focus:border-blue-400 transition-colors';
  const labelClass = 'block text-[11px] font-semibold text-slate-600 dark:text-zinc-400 mb-1';

  const customerLabel =
    data.clientCompany && data.clientName
      ? `${data.clientName} (${data.clientCompany})`
      : data.clientName || data.clientCompany || 'Customer';

  const stepsMeta: { id: WizardStep; title: string; subtitle: string }[] = [
    { id: 1, title: '1. Business & Client', subtitle: 'Sender & customer' },
    { id: 2, title: '2. Items & Payment', subtitle: 'Products, tax & status' },
    { id: 3, title: '3. Invoice & 80mm Receipt', subtitle: 'Download & share' },
  ];

  return (
    <div className="space-y-5">
      {/* Header + 3-Step Indicator */}
      <div className="flex flex-col gap-3.5 pb-4 border-b border-slate-200 dark:border-zinc-800">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
              <Receipt className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white tracking-tight truncate">
                Invoice &amp; 80mm Receipt Generator
              </h2>
              <p className="text-xs text-slate-500 dark:text-zinc-400 truncate">
                Simple 3-step flow — generates your A4 Invoice + matching 80mm B&amp;W Receipt together.
              </p>
            </div>
          </div>

          <button
            type="button"
            data-compact-control="true"
            onClick={handleAutoFillFromProfile}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-950/70 text-xs font-bold cursor-pointer transition-colors self-start sm:self-auto shrink-0"
          >
            <UserCheck className="w-3.5 h-3.5" />
            <span>{hasProfileInfo ? 'Auto-Fill from Profile' : 'Profile Auto-Fill'}</span>
          </button>
        </div>

        {/* Clean 3-Step Progress Bar */}
        <div className="grid grid-cols-3 gap-2">
          {stepsMeta.map((s) => {
            const active = step === s.id;
            const completed = step > s.id;
            return (
              <button
                key={s.id}
                type="button"
                data-compact-control="true"
                disabled={s.id === 3 && isGenerating}
                onClick={() => goToStep(s.id)}
                className={`flex items-center gap-2.5 px-3 py-2 rounded-xl border text-left transition-colors cursor-pointer ${
                  active
                    ? 'border-blue-600 bg-blue-600 text-white shadow-sm'
                    : completed
                    ? 'border-blue-200 dark:border-blue-800/70 bg-blue-50/70 dark:bg-blue-950/30 text-blue-800 dark:text-blue-200 hover:border-blue-400'
                    : 'border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/70 text-slate-600 dark:text-zinc-400 hover:border-blue-400'
                }`}
              >
                <span
                  className={`w-6 h-6 rounded-lg flex items-center justify-center text-[11px] font-extrabold shrink-0 ${
                    active
                      ? 'bg-white/20 text-white'
                      : completed
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300'
                  }`}
                >
                  {completed ? <Check className="w-3.5 h-3.5" /> : s.id}
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-bold leading-tight truncate">
                    {s.title.replace(/^\d+\.\s*/, '')}
                  </div>
                  <div
                    className={`text-[10px] leading-tight truncate hidden sm:block ${
                      active ? 'text-blue-100' : 'text-slate-400 dark:text-zinc-500'
                    }`}
                  >
                    {s.subtitle}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Inline Status Banner */}
      {banner && (
        <div className="px-3.5 py-2.5 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/60 text-xs text-blue-900 dark:text-blue-100 flex items-center justify-between gap-2 font-medium">
          <div className="flex items-center gap-2 min-w-0">
            <CheckCircle2 className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
            <span>{banner}</span>
          </div>
          <button
            type="button"
            data-compact-control="true"
            onClick={() => setBanner(null)}
            aria-label="Dismiss message"
            className="p-0.5 text-blue-700 dark:text-blue-300 hover:opacity-75 cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* ================================================================= */}
      {/* STEP 1: BUSINESS & CLIENT                                         */}
      {/* ================================================================= */}
      {step === 1 && (
        <div className="space-y-4">
          {/* Quick Presets Strip */}
          <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/70 p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-zinc-100">
                <Bookmark className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                <span>Quick Presets</span>
              </div>

              <button
                type="button"
                data-compact-control="true"
                onClick={() => setShowSavePreset((s) => !s)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-900 text-slate-700 dark:text-zinc-200 hover:border-blue-500 text-[11px] font-semibold cursor-pointer transition-colors"
              >
                <Save className="w-3 h-3" />
                <span>Save Current as Preset</span>
              </button>
            </div>

            {showSavePreset && (
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-2 border-t border-slate-100 dark:border-zinc-800">
                <input
                  type="text"
                  value={presetNameInput}
                  onChange={(e) => setPresetNameInput(e.target.value)}
                  placeholder="Preset name"
                  className={`${inputClass} flex-1`}
                />
                <button
                  type="button"
                  data-compact-control="true"
                  onClick={handleSaveCustomPreset}
                  className="px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer shrink-0"
                >
                  Save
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
                      : 'border-blue-200 dark:border-blue-800 bg-blue-50/80 dark:bg-blue-950/40 text-blue-800 dark:text-blue-200'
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

          {/* Style & Numbers Strip */}
          <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/70 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                Invoice Setup
              </h3>
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] text-slate-500 dark:text-zinc-400 mr-1">
                  Invoice Color:
                </span>
                {INVOICE_THEMES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    data-compact-control="true"
                    data-color-swatch="true"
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

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-zinc-400">
                    Invoice #
                  </label>
                  <button
                    type="button"
                    data-compact-control="true"
                    onClick={() => void handleAssignNextInvoiceNumber()}
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800 text-[10px] font-bold text-blue-700 dark:text-blue-300 hover:bg-blue-100 cursor-pointer"
                  >
                    <Hash className="w-2.5 h-2.5" />
                    <span>Next #{invoiceCounter?.nextNumber ?? 1}</span>
                  </button>
                </div>
                <input
                  type="text"
                  value={data.invoiceNumber}
                  onChange={(e) => updateField('invoiceNumber', e.target.value)}
                  className={`${inputClass} font-mono`}
                />
              </div>
              <div>
                <label className={labelClass}>80mm Receipt #</label>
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
            </div>
          </div>

          {/* Business (From) & Customer (Bill To) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Your Business */}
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
                  <label className={labelClass}>Business / Shop Name</label>
                  <input
                    type="text"
                    value={data.businessName}
                    onChange={(e) => updateField('businessName', e.target.value)}
                    placeholder="Enter business or shop name"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Your Name</label>
                  <input
                    type="text"
                    value={data.senderName}
                    onChange={(e) => updateField('senderName', e.target.value)}
                    placeholder="Your full name"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Phone</label>
                  <input
                    type="tel"
                    value={data.senderPhone}
                    onChange={(e) => updateField('senderPhone', e.target.value)}
                    placeholder="Phone number"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Email</label>
                  <input
                    type="email"
                    value={data.senderEmail}
                    onChange={(e) => updateField('senderEmail', e.target.value)}
                    placeholder="Email address"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Address</label>
                  <input
                    type="text"
                    value={data.senderAddress}
                    onChange={(e) => updateField('senderAddress', e.target.value)}
                    placeholder="Street, City"
                    className={inputClass}
                  />
                </div>
              </div>

              {/* Signature + Optional Role/Tax toggle */}
              <div className="pt-2 border-t border-slate-100 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <PenTool className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  {data.signatureUrl ? (
                    <img
                      src={data.signatureUrl}
                      alt="Authorized signature"
                      className="h-7 max-w-[110px] object-contain bg-white rounded border border-slate-200 px-1"
                    />
                  ) : (
                    <span className="text-[11px] text-slate-500 dark:text-zinc-400">
                      No signature
                    </span>
                  )}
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

                <button
                  type="button"
                  data-compact-control="true"
                  onClick={() => setShowOptionalBusiness((v) => !v)}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                >
                  <span>Role / Tax ID</span>
                  {showOptionalBusiness ? (
                    <ChevronUp className="w-3 h-3" />
                  ) : (
                    <ChevronDown className="w-3 h-3" />
                  )}
                </button>
              </div>

              {showOptionalBusiness && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                  <div>
                    <label className={labelClass}>Role / Title (Optional)</label>
                    <input
                      type="text"
                      value={data.senderRole}
                      onChange={(e) => updateField('senderRole', e.target.value)}
                      placeholder="Manager, Owner..."
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Tax ID / NTN (Optional)</label>
                    <input
                      type="text"
                      value={data.senderTaxId}
                      onChange={(e) => updateField('senderTaxId', e.target.value)}
                      placeholder="Tax or registration #"
                      className={`${inputClass} font-mono`}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Customer (Bill To) */}
            <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/70 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                    Customer (Invoice &amp; 80mm Receipt)
                  </h3>
                  <span className="text-[11px] text-slate-400 dark:text-zinc-500">
                    Printed on both documents
                  </span>
                </div>
                <button
                  type="button"
                  data-compact-control="true"
                  onClick={() => void handleSaveCurrentClient()}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 hover:bg-blue-100 text-[11px] font-bold cursor-pointer"
                >
                  <BookmarkPlus className="w-3 h-3" />
                  <span>Save Client</span>
                </button>
              </div>

              {savedClients.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1 pb-2 border-b border-slate-100 dark:border-zinc-800">
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500 mr-1">
                    <Users className="w-3 h-3" />
                    Saved:
                  </span>
                  {savedClients.slice(0, 8).map((c) => (
                    <div
                      key={c.id}
                      className="inline-flex items-center rounded-md border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-950 text-[11px] font-semibold text-slate-700 dark:text-zinc-200"
                    >
                      <button
                        type="button"
                        data-compact-control="true"
                        onClick={() => handleApplyClient(c)}
                        className="px-2 py-0.5 hover:text-blue-600 dark:hover:text-blue-400 cursor-pointer"
                      >
                        {c.name}
                      </button>
                      <button
                        type="button"
                        data-compact-control="true"
                        onClick={() => void handleDeleteClientRecord(c.id)}
                        aria-label={`Remove saved client ${c.name}`}
                        className="pr-1.5 pl-0.5 py-0.5 text-slate-400 hover:text-red-500 cursor-pointer"
                      >
                        <X className="w-2.5 h-2.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className={labelClass}>Customer Name</label>
                  <input
                    type="text"
                    value={data.clientName}
                    onChange={(e) => updateField('clientName', e.target.value)}
                    placeholder="Customer full name"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Company (Optional)</label>
                  <input
                    type="text"
                    value={data.clientCompany}
                    onChange={(e) => updateField('clientCompany', e.target.value)}
                    placeholder="Customer company"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>WhatsApp / Phone</label>
                  <input
                    type="tel"
                    value={data.clientPhone}
                    onChange={(e) => updateField('clientPhone', e.target.value)}
                    placeholder="Customer phone number"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Customer Email</label>
                  <input
                    type="email"
                    value={data.clientEmail}
                    onChange={(e) => updateField('clientEmail', e.target.value)}
                    placeholder="Customer email"
                    className={inputClass}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className={labelClass}>Address (Optional)</label>
                  <input
                    type="text"
                    value={data.clientAddress}
                    onChange={(e) => updateField('clientAddress', e.target.value)}
                    placeholder="Customer street / city"
                    className={inputClass}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Step 1 Next Action */}
          <div className="flex items-center justify-end pt-1">
            <button
              type="button"
              onClick={() => goToStep(2)}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold cursor-pointer shadow-sm transition-colors"
            >
              <span>Next: Items &amp; Payment</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* STEP 2: ITEMS & PAYMENT                                           */}
      {/* ================================================================= */}
      {step === 2 && (
        <div className="space-y-4">
          {/* Dates & Payment Status Strip */}
          <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/70 p-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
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
            </div>
          </div>

          {/* Line Items */}
          <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/70 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                  Items / Services
                </h3>
                <p className="text-[11px] text-slate-400 dark:text-zinc-500">
                  Shown on both your A4 Invoice and 80mm Receipt
                </p>
              </div>
              <button
                type="button"
                data-compact-control="true"
                onClick={handleAddItem}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-100 text-xs font-bold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Item</span>
              </button>
            </div>

            {catalogItems.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1 pb-2 border-b border-slate-100 dark:border-zinc-800">
                <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500 mr-1">
                  <Package className="w-3 h-3" />
                  Catalog:
                </span>
                {catalogItems.slice(0, 10).map((cat) => (
                  <div
                    key={cat.id}
                    className="inline-flex items-center rounded-md border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-950 text-[11px] font-semibold text-slate-700 dark:text-zinc-200"
                  >
                    <button
                      type="button"
                      data-compact-control="true"
                      onClick={() => handleInsertCatalogItem(cat)}
                      className="px-2 py-0.5 hover:text-blue-600 dark:hover:text-blue-400 cursor-pointer"
                      title={`Insert ${cat.description} (${formatMoney(cat.unitPrice, data.currency)})`}
                    >
                      + {cat.description} · {formatMoney(cat.unitPrice, data.currency)}
                    </button>
                    <button
                      type="button"
                      data-compact-control="true"
                      onClick={() => void handleDeleteCatalogItemRecord(cat.id)}
                      aria-label={`Remove catalog item ${cat.description}`}
                      className="pr-1.5 pl-0.5 py-0.5 text-slate-400 hover:text-red-500 cursor-pointer"
                    >
                      <X className="w-2.5 h-2.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="space-y-2">
              {data.items.map((item, idx) => {
                const rowTotal =
                  Math.max(0, Number(item.quantity) || 0) *
                  Math.max(0, Number(item.unitPrice) || 0);
                return (
                  <div
                    key={item.id}
                    className="grid grid-cols-12 gap-2 items-center p-2.5 rounded-lg bg-slate-50/70 dark:bg-zinc-950/60 border border-slate-200/70 dark:border-zinc-800"
                  >
                    <div className="col-span-12 sm:col-span-6">
                      <label className="block text-[10px] font-semibold text-slate-400 mb-0.5 sm:hidden">
                        Description
                      </label>
                      <input
                        type="text"
                        value={item.description}
                        onChange={(e) =>
                          handleUpdateItem(item.id, { description: e.target.value })
                        }
                        placeholder={`Item ${idx + 1} name or service`}
                        className={inputClass}
                      />
                    </div>
                    <div className="col-span-4 sm:col-span-2">
                      <label className="block text-[10px] font-semibold text-slate-400 mb-0.5 sm:hidden">
                        Qty
                      </label>
                      <input
                        type="number"
                        min={0}
                        step="any"
                        aria-label="Quantity"
                        value={item.quantity}
                        onChange={(e) =>
                          handleUpdateItem(item.id, {
                            quantity: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        className={`${inputClass} text-center font-mono`}
                      />
                    </div>
                    <div className="col-span-4 sm:col-span-2">
                      <label className="block text-[10px] font-semibold text-slate-400 mb-0.5 sm:hidden">
                        Price
                      </label>
                      <input
                        type="number"
                        min={0}
                        step="any"
                        aria-label="Unit price"
                        value={item.unitPrice}
                        onChange={(e) =>
                          handleUpdateItem(item.id, {
                            unitPrice: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        className={`${inputClass} text-right font-mono`}
                      />
                    </div>
                    <div className="col-span-4 sm:col-span-2 flex items-center justify-end gap-1">
                      <span className="text-xs font-bold font-mono text-slate-800 dark:text-zinc-100 tabular-nums truncate">
                        {formatMoney(rowTotal, data.currency)}
                      </span>
                      <button
                        type="button"
                        data-compact-control="true"
                        onClick={() => void handleSaveItemToCatalog(item)}
                        title="Save item to reusable catalog"
                        aria-label="Save item to catalog"
                        className="p-1 rounded-md text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 cursor-pointer shrink-0"
                      >
                        <BookmarkPlus className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        data-compact-control="true"
                        disabled={data.items.length <= 1}
                        onClick={() => handleRemoveItem(item.id)}
                        aria-label="Remove item"
                        className="p-1 rounded-md text-slate-400 hover:text-red-500 disabled:opacity-30 cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Discount, Tax & Summary */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/70 p-4 space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className={labelClass}>Discount Type</label>
                  <select
                    value={data.discountType}
                    onChange={(e) =>
                      updateField('discountType', e.target.value as InvoiceDiscountType)
                    }
                    className={inputClass}
                  >
                    <option value="flat">Flat Amount</option>
                    <option value="percent">Percent (%)</option>
                  </select>
                </div>
                <div>
                  <label className={labelClass}>Discount</label>
                  <input
                    type="number"
                    min={0}
                    step="any"
                    value={data.discountValue}
                    onChange={(e) =>
                      updateField('discountValue', Math.max(0, Number(e.target.value) || 0))
                    }
                    className={`${inputClass} font-mono`}
                  />
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <label className={labelClass}>Tax (%)</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step="any"
                    value={data.taxPercent}
                    onChange={(e) =>
                      updateField(
                        'taxPercent',
                        Math.max(0, Math.min(100, Number(e.target.value) || 0))
                      )
                    }
                    className={`${inputClass} font-mono`}
                  />
                </div>
              </div>

              {data.paymentStatus === 'partial' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className={labelClass}>Amount Paid Now</label>
                    <input
                      type="number"
                      min={0}
                      step="any"
                      value={data.amountPaid}
                      onChange={(e) =>
                        updateField('amountPaid', Math.max(0, Number(e.target.value) || 0))
                      }
                      className={`${inputClass} font-mono`}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Transaction Ref (Optional)</label>
                    <input
                      type="text"
                      value={data.transactionRef}
                      onChange={(e) => updateField('transactionRef', e.target.value)}
                      placeholder="Reference #"
                      className={`${inputClass} font-mono`}
                    />
                  </div>
                </div>
              )}

              {/* Optional Bank Details, Notes & QR (Collapsed by default so screen stays clean) */}
              <div className="pt-2 border-t border-slate-100 dark:border-zinc-800">
                <button
                  type="button"
                  data-compact-control="true"
                  onClick={() => setShowOptionalNotes((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                >
                  <span>Optional: Notes, Bank Info &amp; QR Link</span>
                  {showOptionalNotes ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                </button>

                {showOptionalNotes && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mt-3">
                    {data.paymentStatus !== 'partial' && (
                      <div className="sm:col-span-2">
                        <label className={labelClass}>Transaction Ref (Optional)</label>
                        <input
                          type="text"
                          value={data.transactionRef}
                          onChange={(e) => updateField('transactionRef', e.target.value)}
                          placeholder="Transaction or reference ID"
                          className={`${inputClass} font-mono`}
                        />
                      </div>
                    )}
                    <div>
                      <label className={labelClass}>Payment Instructions</label>
                      <textarea
                        rows={2}
                        value={data.paymentInstructions}
                        onChange={(e) => updateField('paymentInstructions', e.target.value)}
                        placeholder="Bank / wallet account info"
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className={labelClass}>Notes / Terms</label>
                      <textarea
                        rows={2}
                        value={data.notes}
                        onChange={(e) => updateField('notes', e.target.value)}
                        placeholder="Thank you note or return terms"
                        className={inputClass}
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className={labelClass}>Payment / Verification QR URL</label>
                      <input
                        type="url"
                        value={data.paymentQrLink}
                        onChange={(e) => updateField('paymentQrLink', e.target.value)}
                        placeholder="https://..."
                        className={inputClass}
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Live Totals & Generate CTA */}
            <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/70 p-4 flex flex-col justify-between gap-4">
              <div className="space-y-2 text-xs">
                <div className="flex justify-between text-slate-600 dark:text-zinc-400">
                  <span>Subtotal</span>
                  <span className="font-mono font-semibold tabular-nums">
                    {formatMoney(totals.subtotal, data.currency)}
                  </span>
                </div>
                {totals.discountAmount > 0 && (
                  <div className="flex justify-between text-blue-600 dark:text-blue-400">
                    <span>Discount</span>
                    <span className="font-mono font-semibold tabular-nums">
                      -{formatMoney(totals.discountAmount, data.currency)}
                    </span>
                  </div>
                )}
                {totals.taxAmount > 0 && (
                  <div className="flex justify-between text-slate-600 dark:text-zinc-400">
                    <span>Tax ({data.taxPercent}%)</span>
                    <span className="font-mono font-semibold tabular-nums">
                      {formatMoney(totals.taxAmount, data.currency)}
                    </span>
                  </div>
                )}
                <div className="pt-2 border-t border-slate-200 dark:border-zinc-800 flex justify-between text-sm font-extrabold text-slate-900 dark:text-white">
                  <span>Grand Total</span>
                  <span className="font-mono tabular-nums">
                    {formatMoney(totals.grandTotal, data.currency)}
                  </span>
                </div>
                <div className="flex justify-between text-emerald-700 dark:text-emerald-400 font-semibold">
                  <span>Paid</span>
                  <span className="font-mono tabular-nums">
                    {formatMoney(totals.amountPaid, data.currency)}
                  </span>
                </div>
                {totals.balanceDue > 0 && (
                  <div className="flex justify-between text-rose-600 dark:text-rose-400 font-semibold">
                    <span>Balance Due</span>
                    <span className="font-mono tabular-nums">
                      {formatMoney(totals.balanceDue, data.currency)}
                    </span>
                  </div>
                )}
                <p className="text-[11px] text-slate-500 dark:text-zinc-400 pt-1">
                  Generates A4 Invoice + 80mm B&amp;W Receipt for{' '}
                  <span className="font-semibold text-slate-700 dark:text-zinc-200">
                    {customerLabel}
                  </span>
                  .
                </p>
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <button
                  type="button"
                  onClick={() => goToStep(1)}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-slate-700 dark:text-zinc-200 hover:border-blue-500 text-xs font-bold cursor-pointer transition-colors"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Back</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleGenerate()}
                  disabled={isGenerating}
                  className="flex-1 py-3 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-extrabold cursor-pointer flex items-center justify-center gap-2 shadow-sm transition-colors"
                >
                  {isGenerating ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Receipt className="w-4 h-4" />
                  )}
                  <span>
                    {isGenerating ? 'Generating...' : 'Generate Invoice & 80mm Receipt'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* STEP 3: OUTPUT — INVOICE & 80MM B&W RECEIPT TOGETHER              */}
      {/* ================================================================= */}
      {step === 3 && (
        <div className="space-y-5">
          {/* One-Click Download Both Bar */}
          <div className="rounded-xl border border-blue-200 dark:border-blue-900/60 bg-blue-50/60 dark:bg-blue-950/25 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  Invoice &amp; 80mm Receipt Ready ({customerLabel})
                </h3>
              </div>
              <p className="text-xs text-slate-600 dark:text-zinc-400">
                Download both files in one click or share the image with short summary text.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-compact-control="true"
                onClick={() => goToStep(2)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-bold text-slate-700 dark:text-zinc-200 hover:border-blue-500 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Edit</span>
              </button>

              <button
                type="button"
                onClick={() => void handleDownloadBothPdf()}
                disabled={isDownloading !== null}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold cursor-pointer shadow-sm"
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
                onClick={() => void handleDownloadCombinedPdf()}
                disabled={isDownloading !== null}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-950 text-xs font-bold cursor-pointer"
              >
                {isDownloading === 'combined-pdf' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <FileDown className="w-3.5 h-3.5" />
                )}
                <span>Combined PDF</span>
              </button>

              <button
                type="button"
                onClick={() => void handleDownloadBothPng()}
                disabled={isDownloading !== null}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-blue-300 dark:border-blue-800 bg-white dark:bg-zinc-900 text-blue-700 dark:text-blue-300 hover:bg-blue-50 text-xs font-bold cursor-pointer"
              >
                {isDownloading === 'both-png' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <FileImage className="w-3.5 h-3.5" />
                )}
                <span>Both PNGs</span>
              </button>

              <button
                type="button"
                onClick={() => handleDirectPrint('receipt-80mm')}
                disabled={!receiptPreviewUrl}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-slate-800 dark:text-zinc-100 hover:border-blue-500 text-xs font-bold cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print 80mm Receipt</span>
              </button>
            </div>
          </div>

          {onSendPdfToTool && (
            <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/70 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-slate-600 dark:text-zinc-300">
                Continue with Invoice PDF in:
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'pdf-sign', label: 'Sign PDF' },
                    { id: 'pdf-compress', label: 'Compress PDF' },
                    { id: 'pdf-split', label: 'Split / Extract' },
                    { id: 'pdf-organize', label: 'Rotate & Reorder' },
                  ] as const
                ).map((target) => (
                  <button
                    key={target.id}
                    type="button"
                    data-compact-control="true"
                    disabled={isDownloading !== null}
                    onClick={() => void handleSendInvoiceToPdfTool(target.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-blue-200 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 hover:bg-blue-100 text-[11px] font-bold cursor-pointer"
                  >
                    <span>{target.label}</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Direct Share Bar: WhatsApp & Email (PNG Image + Short Described Text) */}
          <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/70 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Share2 className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-zinc-200">
                  Direct Share (Image + Short Text)
                </h3>
              </div>

              <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800">
                {(
                  [
                    { id: 'both', label: 'Both (PNG)' },
                    { id: 'invoice', label: 'Invoice PNG' },
                    { id: 'receipt', label: '80mm Receipt PNG' },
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

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch">
              <div className="lg:col-span-7 relative">
                <textarea
                  rows={4}
                  value={shareMessage}
                  onChange={(e) => setShareMessage(e.target.value)}
                  className={`${inputClass} pr-20 font-sans leading-relaxed`}
                />
                <button
                  type="button"
                  data-compact-control="true"
                  onClick={() => void handleCopyShareText()}
                  className="absolute top-2 right-2 inline-flex items-center gap-1 px-2 py-1 rounded-md bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-[10px] font-bold text-slate-700 dark:text-zinc-200 hover:border-blue-500 cursor-pointer"
                >
                  {copiedMsg ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-600" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>

              <div className="lg:col-span-5 flex flex-col justify-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleShareWhatsApp()}
                  disabled={isDownloading !== null}
                  className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer flex items-center justify-center gap-2 transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Share on WhatsApp (Image + Text)</span>
                </button>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => void handleShareEmail()}
                    disabled={isDownloading !== null}
                    className="py-2.5 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Mail className="w-3.5 h-3.5" />
                    <span>Email (Image)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleNativeShare()}
                    disabled={isDownloading !== null}
                    className="py-2.5 px-3 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-900 hover:border-blue-500 text-slate-800 dark:text-zinc-100 text-xs font-bold cursor-pointer flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span>System Share</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Previews: A4 Invoice + 80mm Black & White Thermal Receipt */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Invoice Preview (A4) */}
            <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/70 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-800 dark:text-zinc-100">
                    Invoice (A4) — {data.invoiceNumber}
                  </h4>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    data-compact-control="true"
                    onClick={() => handleDirectPrint('invoice-a4')}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 dark:border-zinc-700 text-[11px] font-bold text-slate-700 dark:text-zinc-200 hover:border-blue-500 cursor-pointer"
                  >
                    <Printer className="w-3 h-3" />
                    <span>Print A4</span>
                  </button>
                  <button
                    type="button"
                    data-compact-control="true"
                    onClick={() => void handleDownloadSingle('invoice', 'pdf')}
                    className="px-2.5 py-1 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold cursor-pointer"
                  >
                    PDF
                  </button>
                  <button
                    type="button"
                    data-compact-control="true"
                    onClick={() => void handleDownloadSingle('invoice', 'png')}
                    className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-zinc-700 text-[11px] font-bold text-slate-700 dark:text-zinc-200 hover:border-blue-500 cursor-pointer"
                  >
                    PNG
                  </button>
                </div>
              </div>

              {invoicePreviewUrl && (
                <div className="rounded-lg border border-slate-200 dark:border-zinc-800 overflow-hidden bg-slate-100 dark:bg-zinc-950 p-2">
                  <img
                    src={invoicePreviewUrl}
                    alt={`Invoice ${data.invoiceNumber}`}
                    className="w-full h-auto rounded shadow-sm bg-white"
                  />
                </div>
              )}
            </div>

            {/* 80mm Black & White Thermal Receipt Preview */}
            <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/70 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Receipt className="w-4 h-4 text-slate-900 dark:text-white shrink-0" />
                    <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-800 dark:text-zinc-100 truncate">
                      80mm Receipt (B&amp;W)
                    </h4>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-zinc-400 truncate mt-0.5">
                    For {customerLabel} • {data.receiptNumber}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    data-compact-control="true"
                    onClick={() => handleDirectPrint('receipt-80mm')}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 dark:border-zinc-700 text-[11px] font-bold text-slate-700 dark:text-zinc-200 hover:border-blue-500 cursor-pointer"
                  >
                    <Printer className="w-3 h-3" />
                    <span>Print 80mm</span>
                  </button>
                  <button
                    type="button"
                    data-compact-control="true"
                    onClick={() => void handleDownloadSingle('receipt', 'pdf')}
                    className="px-2.5 py-1 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold cursor-pointer"
                  >
                    80mm PDF
                  </button>
                  <button
                    type="button"
                    data-compact-control="true"
                    onClick={() => void handleDownloadSingle('receipt', 'png')}
                    className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-zinc-700 text-[11px] font-bold text-slate-700 dark:text-zinc-200 hover:border-blue-500 cursor-pointer"
                  >
                    PNG
                  </button>
                </div>
              </div>

              {receiptPreviewUrl && (
                <div className="rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-200/80 dark:bg-zinc-950 p-4 flex justify-center">
                  <img
                    src={receiptPreviewUrl}
                    alt={`80mm Black and White Receipt ${data.receiptNumber}`}
                    className="w-full max-w-[302px] h-auto shadow-md bg-white border border-black/15"
                  />
                </div>
              )}
            </div>
          </div>

          {typeof document !== 'undefined' &&
            createPortal(
              <div id="paperlink-print-stage" className="hidden" aria-hidden="true">
                {printMode === 'receipt-80mm' && receiptPreviewUrl && (
                  <img
                    id="printable-80mm-receipt"
                    src={receiptPreviewUrl}
                    alt=""
                  />
                )}
                {printMode === 'invoice-a4' && invoicePreviewUrl && (
                  <img
                    id="printable-a4-invoice"
                    src={invoicePreviewUrl}
                    alt=""
                  />
                )}
              </div>,
              document.body
            )}
        </div>
      )}
    </div>
  );
};
