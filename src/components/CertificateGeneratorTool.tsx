import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Award,
  ChevronLeft,
  ChevronRight,
  Crown,
  Download,
  FileArchive,
  FileImage,
  FileText,
  ImagePlus,
  Loader2,
  Lock,
  Palette,
  QrCode,
  Square,
  Upload,
  Users,
  X,
} from 'lucide-react';
import {
  BulkRecipientRow,
  CERTIFICATE_FONT_OPTIONS,
  CERTIFICATE_TEMPLATES,
  CertificateData,
  CertificateOrientation,
  CertificatePaperSize,
  CertificateTemplate,
  exportBulkCertificatesMergedPdf,
  exportBulkCertificatesZip,
  exportSingleCertificatePdf,
  exportSingleCertificatePng,
  renderCertificateToCanvas,
} from '../services/certificateService';
import { triggerRobotToast } from '../services/robotToast';

interface CertificateGeneratorToolProps {
  isPro: boolean;
  onRequestUpgrade: (title: string, description: string) => void;
}

const CATEGORIES: Array<'All' | CertificateTemplate['category']> = [
  'All',
  'Classic',
  'Academic',
  'Corporate',
  'Modern',
  'Creative',
];

function triggerDownloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export const CertificateGeneratorTool: React.FC<CertificateGeneratorToolProps> = ({
  isPro,
  onRequestUpgrade,
}) => {
  const [mode, setMode] = useState<'single' | 'bulk'>('single');
  const [categoryFilter, setCategoryFilter] = useState<'All' | CertificateTemplate['category']>('All');
  const [data, setData] = useState<CertificateData>({
    templateId: 'classic-gold-diploma',
    fontOptionId: 'classic-serif',
    orientation: 'landscape',
    paperSize: 'a4',
    organization: 'PAPERLINK ACADEMY OF EXCELLENCE',
    certificateTitle: 'Certificate of Achievement',
    subtitle: 'Distinguished Honors Award',
    presentedToLabel: 'THIS CERTIFICATE IS PROUDLY PRESENTED TO',
    recipientName: 'Ayesha Siddiqui',
    description:
      'In recognition of outstanding dedication, leadership, and successful completion of all academic and practical requirements for',
    courseOrAward: 'Full-Stack Software Engineering Bootcamp',
    dateText: new Date().toLocaleDateString('en-US', {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    }),
    certificateId: `PL-${new Date().getFullYear()}-001`,
    gradeOrHours: '48 Credit Hours · Distinction (98%)',
    signer1Name: 'Dr. Omar Farooq',
    signer1Title: 'Program Director',
    signer2Name: 'Sarah Jenkins',
    signer2Title: 'Chief Academic Officer',
    sealText: 'OFFICIAL SEAL',
    includeQr: true,
    qrBaseUrl: '',
  });

  // Bulk state
  const [bulkText, setBulkText] = useState(
    'Ayesha Siddiqui\nBilal Ahmed\nElena Rodriguez\nKenji Takahashi\nMaya Patel'
  );
  const [bulkRows, setBulkRows] = useState<BulkRecipientRow[]>([]);
  const [bulkPreviewIdx, setBulkPreviewIdx] = useState(0);

  const [exporting, setExporting] = useState(false);
  const [progress, setProgress] = useState<{ current: number; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const cancelRef = useRef(false);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const bulkFileRef = useRef<HTMLInputElement | null>(null);

  const parsedRecipients: BulkRecipientRow[] = useMemo(() => {
    if (bulkRows.length > 0) return bulkRows;
    return bulkText
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line, i) => {
        const parts = line.split(',').map((p) => p.trim());
        return {
          recipientName: parts[0] || `Recipient ${i + 1}`,
          courseOrAward: parts[1] || undefined,
          dateText: parts[2] || undefined,
          certificateId: parts[3] || undefined,
          gradeOrHours: parts[4] || undefined,
        };
      });
  }, [bulkRows, bulkText]);

  const activePreviewData: CertificateData = useMemo(() => {
    if (mode !== 'bulk' || parsedRecipients.length === 0) return data;
    const safeIdx = Math.min(bulkPreviewIdx, parsedRecipients.length - 1);
    const r = parsedRecipients[safeIdx];
    return {
      ...data,
      recipientName: r.recipientName,
      courseOrAward: r.courseOrAward || data.courseOrAward,
      dateText: r.dateText || data.dateText,
      certificateId:
        r.certificateId || `${data.certificateId || 'CERT'}-${String(safeIdx + 1).padStart(3, '0')}`,
      gradeOrHours: r.gradeOrHours ?? data.gradeOrHours,
    };
  }, [data, mode, parsedRecipients, bulkPreviewIdx]);

  const filteredTemplates = useMemo(() => {
    if (categoryFilter === 'All') return CERTIFICATE_TEMPLATES;
    return CERTIFICATE_TEMPLATES.filter((t) => t.category === categoryFilter);
  }, [categoryFilter]);

  useEffect(() => {
    let active = true;
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    const timer = window.setTimeout(() => {
      if (!active) return;
      void renderCertificateToCanvas(canvas, activePreviewData, 0.72);
    }, 80);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [activePreviewData]);

  const handleImageUpload = (
    field: 'logoUrl' | 'signer1Image' | 'signer2Image',
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setError('Image must be under 5 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setData((prev) => ({ ...prev, [field]: String(reader.result || '') }));
    };
    reader.readAsDataURL(file);
  };

  const handleBulkSpreadsheetUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError(null);
    try {
      const XLSX = await import('xlsx');
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: 'array' });
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const json = XLSX.utils.sheet_to_json<Record<string, any>>(sheet, { defval: '' });
      const rows: BulkRecipientRow[] = [];
      for (const rec of json) {
        const lowerMap: Record<string, string> = {};
        for (const [k, v] of Object.entries(rec)) {
          lowerMap[k.trim().toLowerCase()] = String(v ?? '').trim();
        }
        const name =
          lowerMap.name ||
          lowerMap.recipient ||
          lowerMap['recipient name'] ||
          lowerMap['full name'] ||
          lowerMap.student ||
          Object.values(lowerMap)[0] ||
          '';
        if (!name) continue;
        rows.push({
          recipientName: name,
          courseOrAward: lowerMap.course || lowerMap.award || lowerMap.program || undefined,
          dateText: lowerMap.date || lowerMap.issued || undefined,
          certificateId: lowerMap.id || lowerMap.certificateid || lowerMap['certificate id'] || undefined,
          gradeOrHours: lowerMap.grade || lowerMap.hours || lowerMap.distinction || undefined,
        });
      }
      if (rows.length === 0) {
        setError('No recipient rows found. Include a "Name" column in your CSV or Excel sheet.');
        return;
      }
      setBulkRows(rows.slice(0, 300));
      setBulkPreviewIdx(0);
      triggerRobotToast({
        message: `Loaded ${Math.min(rows.length, 300)} recipients!`,
        subText: `Imported from ${file.name}`,
        expression: 'happy',
        durationMs: 2800,
      });
    } catch (err: any) {
      setError(err?.message || 'Could not parse CSV/Excel file.');
    }
  };

  const requirePro = (actionLabel: string): boolean => {
    if (isPro) return true;
    onRequestUpgrade(
      'Single & Bulk Certificate Generator (Pro)',
      `Upgrade to PaperLink Pro ($2/year) to ${actionLabel} with all 20+ certificate designs, fonts, custom branding, and CSV/Excel bulk export.`
    );
    return false;
  };

  const handleDownloadSinglePdf = async () => {
    if (!requirePro('export print-ready certificate PDFs')) return;
    setExporting(true);
    setError(null);
    try {
      const bytes = await exportSingleCertificatePdf(data);
      const safe = (data.recipientName || 'certificate').replace(/[^a-zA-Z0-9_-]+/g, '_');
      triggerDownloadBlob(
        new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' }),
        `Certificate_${safe}.pdf`
      );
      triggerRobotToast({
        message: 'Certificate PDF downloaded!',
        expression: 'thumbs-up',
        durationMs: 2500,
      });
    } catch (err: any) {
      setError(err?.message || 'PDF export failed.');
    } finally {
      setExporting(false);
    }
  };

  const handleDownloadSinglePng = async () => {
    if (!requirePro('export high-resolution certificate PNGs')) return;
    setExporting(true);
    setError(null);
    try {
      const blob = await exportSingleCertificatePng(data);
      const safe = (data.recipientName || 'certificate').replace(/[^a-zA-Z0-9_-]+/g, '_');
      triggerDownloadBlob(blob, `Certificate_${safe}.png`);
      triggerRobotToast({
        message: 'High-res PNG downloaded!',
        expression: 'thumbs-up',
        durationMs: 2500,
      });
    } catch (err: any) {
      setError(err?.message || 'PNG export failed.');
    } finally {
      setExporting(false);
    }
  };

  const handleDownloadBulkMergedPdf = async () => {
    if (!requirePro('generate bulk multi-page certificate PDFs')) return;
    if (parsedRecipients.length === 0) {
      setError('Add at least one recipient first.');
      return;
    }
    cancelRef.current = false;
    setExporting(true);
    setError(null);
    setProgress({ current: 0, total: parsedRecipients.length });
    try {
      const bytes = await exportBulkCertificatesMergedPdf(
        data,
        parsedRecipients,
        (current, total) => setProgress({ current, total }),
        () => cancelRef.current
      );
      triggerDownloadBlob(
        new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' }),
        `Certificates_Batch_${parsedRecipients.length}.pdf`
      );
      triggerRobotToast({
        message: `Generated ${parsedRecipients.length} certificates!`,
        subText: 'Saved as a single print-ready multi-page PDF.',
        expression: 'happy',
        durationMs: 3200,
      });
    } catch (err: any) {
      if (err?.message !== 'Bulk export canceled.') {
        setError(err?.message || 'Bulk PDF export failed.');
      }
    } finally {
      setExporting(false);
      setProgress(null);
    }
  };

  const handleDownloadBulkZip = async (format: 'pdf' | 'png') => {
    if (!requirePro(`batch-export individual ${format.toUpperCase()} certificates as a ZIP`)) return;
    if (parsedRecipients.length === 0) {
      setError('Add at least one recipient first.');
      return;
    }
    cancelRef.current = false;
    setExporting(true);
    setError(null);
    setProgress({ current: 0, total: parsedRecipients.length });
    try {
      const zipBlob = await exportBulkCertificatesZip(
        data,
        parsedRecipients,
        format,
        (current, total) => setProgress({ current, total }),
        () => cancelRef.current
      );
      triggerDownloadBlob(
        zipBlob,
        `Certificates_${format.toUpperCase()}_${parsedRecipients.length}.zip`
      );
      triggerRobotToast({
        message: `ZIP archive ready (${parsedRecipients.length} ${format.toUpperCase()}s)!`,
        expression: 'happy',
        durationMs: 3200,
      });
    } catch (err: any) {
      if (err?.message !== 'Bulk export canceled.') {
        setError(err?.message || 'Bulk ZIP export failed.');
      }
    } finally {
      setExporting(false);
      setProgress(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[var(--pl-surface)] p-4 sm:p-5 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-xl bg-amber-400/15 border border-amber-400/40 text-amber-700 dark:text-yellow-400 flex items-center justify-center shrink-0">
              <Award className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-400/15 border border-amber-400/35 text-amber-800 dark:text-yellow-300 text-[11px] font-bold">
                  <Crown className="w-3 h-3" />
                  <span>20 Templates · Single &amp; Bulk</span>
                </span>
                {!isPro && (
                  <span className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 inline-flex items-center gap-1">
                    <Lock className="w-3 h-3" />
                    <span>Free live preview · Pro export ($2/yr)</span>
                  </span>
                )}
              </div>
              <h2 className="text-lg sm:text-xl font-extrabold text-zinc-950 dark:text-white mt-1">
                Single &amp; Bulk Certificate Generator
              </h2>
              <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5">
                Choose from 20 crafted certificate designs, 7 font pairings, custom colors, seals, dual signatures, and verification QR codes. Generate hundreds at once from CSV or Excel.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800">
            <button
              type="button"
              onClick={() => setMode('single')}
              className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                mode === 'single'
                  ? 'bg-[linear-gradient(180deg,var(--pl-cta-from),var(--pl-cta-to))] text-[var(--pl-cta-text)]'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
              }`}
            >
              <Award className="w-3.5 h-3.5" />
              <span>Single</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('bulk')}
              className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                mode === 'bulk'
                  ? 'bg-[linear-gradient(180deg,var(--pl-cta-from),var(--pl-cta-to))] text-[var(--pl-cta-text)]'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Bulk ({parsedRecipients.length})</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* Left Controls */}
        <div className="xl:col-span-5 space-y-4">
          {/* 20 Templates Gallery */}
          <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[var(--pl-surface)] p-4 space-y-3 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-zinc-700 dark:text-zinc-300 flex items-center gap-1.5">
                <Palette className="w-3.5 h-3.5 text-blue-600 dark:text-yellow-400" />
                <span>20 Certificate Designs</span>
              </h3>
              <span className="text-[11px] font-semibold text-zinc-500">
                {filteredTemplates.length} shown
              </span>
            </div>

            <div className="flex flex-wrap gap-1">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                    categoryFilter === cat
                      ? 'bg-zinc-900 dark:bg-yellow-400 text-white dark:text-zinc-950'
                      : 'bg-zinc-100 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2 max-h-60 overflow-y-auto pr-1">
              {filteredTemplates.map((tpl) => {
                const active = data.templateId === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() =>
                      setData((prev) => ({
                        ...prev,
                        templateId: tpl.id,
                        primaryColorOverride: undefined,
                        accentColorOverride: undefined,
                      }))
                    }
                    className={`p-2 rounded-xl border text-left transition-all cursor-pointer ${
                      active
                        ? 'border-blue-600 dark:border-yellow-400 ring-2 ring-blue-500/20 dark:ring-yellow-400/25 bg-blue-50/40 dark:bg-yellow-400/5'
                        : 'border-zinc-200 dark:border-zinc-800 hover:border-zinc-400 dark:hover:border-zinc-600'
                    }`}
                  >
                    <div
                      className="h-10 rounded-lg border mb-1.5 relative overflow-hidden flex items-center justify-center"
                      style={{
                        backgroundColor: tpl.bgColor,
                        borderColor: tpl.accentColor,
                        borderWidth: 2,
                      }}
                    >
                      {tpl.secondaryBg && (
                        <span
                          className="absolute inset-y-0 left-0 w-3"
                          style={{ backgroundColor: tpl.secondaryBg }}
                        />
                      )}
                      <span
                        className="text-[9px] font-black tracking-widest uppercase px-2 truncate"
                        style={{ color: tpl.primaryColor }}
                      >
                        AWARD
                      </span>
                      <span
                        className="absolute bottom-1 right-1 w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: tpl.accentColor }}
                      />
                    </div>
                    <p className="text-[11px] font-bold text-zinc-900 dark:text-zinc-100 truncate">
                      {tpl.name}
                    </p>
                    <p className="text-[10px] text-zinc-500 dark:text-zinc-400 truncate">
                      {tpl.category}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Fonts, Orientation, Paper, Colors */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-zinc-200 dark:border-zinc-800">
              <div className="sm:col-span-2">
                <label className="text-[11px] font-bold text-zinc-700 dark:text-zinc-300 block mb-1">
                  Font Pairing
                </label>
                <select
                  value={data.fontOptionId}
                  onChange={(e) => setData((prev) => ({ ...prev, fontOptionId: e.target.value }))}
                  className="w-full min-h-[40px] rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-2.5 text-xs text-zinc-900 dark:text-zinc-100"
                >
                  {CERTIFICATE_FONT_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[11px] font-bold text-zinc-700 dark:text-zinc-300 block mb-1">
                  Orientation
                </label>
                <select
                  value={data.orientation}
                  onChange={(e) =>
                    setData((prev) => ({ ...prev, orientation: e.target.value as CertificateOrientation }))
                  }
                  className="w-full min-h-[40px] rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-2.5 text-xs text-zinc-900 dark:text-zinc-100"
                >
                  <option value="landscape">Landscape</option>
                  <option value="portrait">Portrait</option>
                </select>
              </div>
              <div>
                <label className="text-[11px] font-bold text-zinc-700 dark:text-zinc-300 block mb-1">
                  Paper Size
                </label>
                <select
                  value={data.paperSize}
                  onChange={(e) =>
                    setData((prev) => ({ ...prev, paperSize: e.target.value as CertificatePaperSize }))
                  }
                  className="w-full min-h-[40px] rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-2.5 text-xs text-zinc-900 dark:text-zinc-100"
                >
                  <option value="a4">A4 (297 × 210 mm)</option>
                  <option value="letter">US Letter (11 × 8.5 in)</option>
                </select>
              </div>
              <div>
                <label className="text-[11px] font-bold text-zinc-700 dark:text-zinc-300 block mb-1">
                  Primary Color
                </label>
                <input
                  type="color"
                  value={
                    data.primaryColorOverride ||
                    CERTIFICATE_TEMPLATES.find((t) => t.id === data.templateId)?.primaryColor ||
                    '#1e293b'
                  }
                  onChange={(e) => setData((prev) => ({ ...prev, primaryColorOverride: e.target.value }))}
                  className="w-full h-9 rounded-lg border border-zinc-300 dark:border-zinc-700 cursor-pointer"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-zinc-700 dark:text-zinc-300 block mb-1">
                  Accent / Foil Color
                </label>
                <input
                  type="color"
                  value={
                    data.accentColorOverride ||
                    CERTIFICATE_TEMPLATES.find((t) => t.id === data.templateId)?.accentColor ||
                    '#c59b27'
                  }
                  onChange={(e) => setData((prev) => ({ ...prev, accentColorOverride: e.target.value }))}
                  className="w-full h-9 rounded-lg border border-zinc-300 dark:border-zinc-700 cursor-pointer"
                />
              </div>
            </div>
          </div>

          {/* Bulk Recipients Panel */}
          {mode === 'bulk' && (
            <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[var(--pl-surface)] p-4 space-y-3 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-zinc-700 dark:text-zinc-300 flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-blue-600 dark:text-yellow-400" />
                  <span>Bulk Recipients ({parsedRecipients.length})</span>
                </h3>
                <input
                  ref={bulkFileRef}
                  type="file"
                  accept=".csv,.xlsx,.xls"
                  onChange={(e) => void handleBulkSpreadsheetUpload(e)}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => bulkFileRef.current?.click()}
                  className="min-h-[36px] px-2.5 py-1 rounded-lg border border-zinc-300 dark:border-zinc-700 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer hover:border-[var(--pl-accent)]"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload CSV / Excel</span>
                </button>
              </div>

              {bulkRows.length > 0 ? (
                <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-emerald-800 dark:text-emerald-300">
                    Spreadsheet loaded: {bulkRows.length} recipients
                  </span>
                  <button
                    type="button"
                    onClick={() => setBulkRows([])}
                    className="text-rose-600 dark:text-rose-400 font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                    Reset
                  </button>
                </div>
              ) : (
                <>
                  <textarea
                    rows={5}
                    value={bulkText}
                    onChange={(e) => {
                      setBulkText(e.target.value);
                      setBulkPreviewIdx(0);
                    }}
                    placeholder="One name per line, or: Name, Course, Date, ID, Grade"
                    className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 p-2.5 text-xs font-mono text-zinc-900 dark:text-zinc-100"
                  />
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    Tip: Paste one name per line, or comma-separated{' '}
                    <code className="font-mono">Name, Course, Date, CertID, Grade</code>. CSV/Excel supports up to 300 rows per batch.
                  </p>
                </>
              )}
            </div>
          )}

          {/* Content & Signatures */}
          <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[var(--pl-surface)] p-4 space-y-2.5 shadow-xs">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
              Certificate Details
            </h3>

            {[
              { label: 'Issuer / Organization', key: 'organization' as const },
              { label: 'Main Title', key: 'certificateTitle' as const },
              { label: 'Subtitle', key: 'subtitle' as const },
              ...(mode === 'single' ? [{ label: 'Recipient Name', key: 'recipientName' as const }] : []),
              { label: 'Course / Award Name', key: 'courseOrAward' as const },
              { label: 'Grade / Hours Badge (optional)', key: 'gradeOrHours' as const },
            ].map((field) => (
              <div key={field.key}>
                <label className="text-[11px] font-bold text-zinc-700 dark:text-zinc-300 block mb-0.5">
                  {field.label}
                </label>
                <input
                  type="text"
                  value={data[field.key] || ''}
                  onChange={(e) => setData((prev) => ({ ...prev, [field.key]: e.target.value }))}
                  className="w-full min-h-[38px] rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-2.5 text-xs text-zinc-900 dark:text-zinc-100"
                />
              </div>
            ))}

            <div>
              <label className="text-[11px] font-bold text-zinc-700 dark:text-zinc-300 block mb-0.5">
                Body Description
              </label>
              <textarea
                rows={2}
                value={data.description}
                onChange={(e) => setData((prev) => ({ ...prev, description: e.target.value }))}
                className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 p-2 text-xs text-zinc-900 dark:text-zinc-100"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[11px] font-bold text-zinc-700 dark:text-zinc-300 block mb-0.5">
                  Issue Date
                </label>
                <input
                  type="text"
                  value={data.dateText}
                  onChange={(e) => setData((prev) => ({ ...prev, dateText: e.target.value }))}
                  className="w-full min-h-[38px] rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-2.5 text-xs text-zinc-900 dark:text-zinc-100"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-zinc-700 dark:text-zinc-300 block mb-0.5">
                  {mode === 'bulk' ? 'ID Prefix' : 'Certificate ID'}
                </label>
                <input
                  type="text"
                  value={data.certificateId}
                  onChange={(e) => setData((prev) => ({ ...prev, certificateId: e.target.value }))}
                  className="w-full min-h-[38px] rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-2.5 text-xs text-zinc-900 dark:text-zinc-100"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-zinc-700 dark:text-zinc-300 block mb-0.5">
                  Signer 1 Name
                </label>
                <input
                  type="text"
                  value={data.signer1Name}
                  onChange={(e) => setData((prev) => ({ ...prev, signer1Name: e.target.value }))}
                  className="w-full min-h-[38px] rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-2.5 text-xs text-zinc-900 dark:text-zinc-100"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-zinc-700 dark:text-zinc-300 block mb-0.5">
                  Signer 1 Title
                </label>
                <input
                  type="text"
                  value={data.signer1Title}
                  onChange={(e) => setData((prev) => ({ ...prev, signer1Title: e.target.value }))}
                  className="w-full min-h-[38px] rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-2.5 text-xs text-zinc-900 dark:text-zinc-100"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-zinc-700 dark:text-zinc-300 block mb-0.5">
                  Signer 2 Name
                </label>
                <input
                  type="text"
                  value={data.signer2Name}
                  onChange={(e) => setData((prev) => ({ ...prev, signer2Name: e.target.value }))}
                  className="w-full min-h-[38px] rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-2.5 text-xs text-zinc-900 dark:text-zinc-100"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-zinc-700 dark:text-zinc-300 block mb-0.5">
                  Signer 2 Title
                </label>
                <input
                  type="text"
                  value={data.signer2Title}
                  onChange={(e) => setData((prev) => ({ ...prev, signer2Title: e.target.value }))}
                  className="w-full min-h-[38px] rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-2.5 text-xs text-zinc-900 dark:text-zinc-100"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-1">
              <label className="min-h-[38px] px-2 rounded-lg border border-dashed border-zinc-300 dark:border-zinc-700 text-[11px] font-bold text-zinc-700 dark:text-zinc-300 flex items-center justify-center gap-1 cursor-pointer hover:border-[var(--pl-accent)]">
                <ImagePlus className="w-3.5 h-3.5" />
                <span>{data.logoUrl ? 'Logo ✓' : 'Logo'}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleImageUpload('logoUrl', e)}
                  className="hidden"
                />
              </label>
              <label className="min-h-[38px] px-2 rounded-lg border border-dashed border-zinc-300 dark:border-zinc-700 text-[11px] font-bold text-zinc-700 dark:text-zinc-300 flex items-center justify-center gap-1 cursor-pointer hover:border-[var(--pl-accent)]">
                <ImagePlus className="w-3.5 h-3.5" />
                <span>{data.signer1Image ? 'Sig 1 ✓' : 'Sig 1'}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleImageUpload('signer1Image', e)}
                  className="hidden"
                />
              </label>
              <label className="min-h-[38px] px-2 rounded-lg border border-dashed border-zinc-300 dark:border-zinc-700 text-[11px] font-bold text-zinc-700 dark:text-zinc-300 flex items-center justify-center gap-1 cursor-pointer hover:border-[var(--pl-accent)]">
                <ImagePlus className="w-3.5 h-3.5" />
                <span>{data.signer2Image ? 'Sig 2 ✓' : 'Sig 2'}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleImageUpload('signer2Image', e)}
                  className="hidden"
                />
              </label>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-zinc-200 dark:border-zinc-800">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-800 dark:text-zinc-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={data.includeQr}
                  onChange={(e) => setData((prev) => ({ ...prev, includeQr: e.target.checked }))}
                  className="rounded"
                />
                <QrCode className="w-3.5 h-3.5 text-blue-600 dark:text-yellow-400" />
                <span>Include Verification QR Code</span>
              </label>
              <input
                type="text"
                value={data.sealText}
                onChange={(e) => setData((prev) => ({ ...prev, sealText: e.target.value }))}
                placeholder="Seal label"
                className="w-28 min-h-[34px] rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-2 text-[11px] text-zinc-900 dark:text-zinc-100"
              />
            </div>
          </div>
        </div>

        {/* Right Sticky Live Preview & Export */}
        <div className="xl:col-span-7 xl:sticky xl:top-20 space-y-3">
          <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-950 p-3 sm:p-5 shadow-xs space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-bold text-zinc-800 dark:text-zinc-200">
                Live Preview · {CERTIFICATE_TEMPLATES.find((t) => t.id === data.templateId)?.name}
              </span>
              {mode === 'bulk' && parsedRecipients.length > 0 && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setBulkPreviewIdx((i) => (i - 1 + parsedRecipients.length) % parsedRecipients.length)
                    }
                    aria-label="Previous recipient"
                    className="w-8 h-8 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 flex items-center justify-center cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="text-[11px] font-bold px-2">
                    {Math.min(bulkPreviewIdx + 1, parsedRecipients.length)} / {parsedRecipients.length}
                  </span>
                  <button
                    type="button"
                    onClick={() => setBulkPreviewIdx((i) => (i + 1) % parsedRecipients.length)}
                    aria-label="Next recipient"
                    className="w-8 h-8 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 flex items-center justify-center cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>

            <div className="rounded-xl overflow-hidden shadow-lg bg-white border border-zinc-200 dark:border-zinc-800 flex items-center justify-center">
              <canvas
                ref={previewCanvasRef}
                className="w-full h-auto block max-h-[560px] object-contain"
              />
            </div>

            {error && (
              <div role="alert" className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-700 text-xs text-rose-700 dark:text-rose-200 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {progress && (
              <div className="p-3 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-1.5">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span>
                    Rendering certificate {progress.current} of {progress.total}…
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      cancelRef.current = true;
                    }}
                    className="text-rose-600 dark:text-rose-400 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Square className="w-3 h-3" />
                    Cancel
                  </button>
                </div>
                <div className="w-full h-2 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
                  <div
                    className="h-full bg-[var(--pl-accent)] transition-all"
                    style={{ width: `${Math.round((progress.current / Math.max(1, progress.total)) * 100)}%` }}
                  />
                </div>
              </div>
            )}

            {/* Export Buttons */}
            {mode === 'single' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => void handleDownloadSinglePdf()}
                  disabled={exporting}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[linear-gradient(180deg,var(--pl-cta-from),var(--pl-cta-to))] text-[var(--pl-cta-text)] text-xs font-extrabold inline-flex items-center justify-center gap-2 shadow-xs cursor-pointer disabled:opacity-60"
                >
                  {exporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileText className="w-4 h-4" />}
                  <span>{isPro ? 'Download Print-Ready PDF' : 'Download PDF (Pro)'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleDownloadSinglePng()}
                  disabled={exporting}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white text-xs font-bold inline-flex items-center justify-center gap-2 hover:border-[var(--pl-accent)] cursor-pointer disabled:opacity-60"
                >
                  <FileImage className="w-4 h-4" />
                  <span>{isPro ? 'Download High-Res PNG' : 'Download PNG (Pro)'}</span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => void handleDownloadBulkMergedPdf()}
                  disabled={exporting || parsedRecipients.length === 0}
                  className="min-h-[44px] px-3 py-2.5 rounded-xl bg-[linear-gradient(180deg,var(--pl-cta-from),var(--pl-cta-to))] text-[var(--pl-cta-text)] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 shadow-xs cursor-pointer disabled:opacity-60"
                >
                  {exporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                  <span>Merged PDF ({parsedRecipients.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleDownloadBulkZip('pdf')}
                  disabled={exporting || parsedRecipients.length === 0}
                  className="min-h-[44px] px-3 py-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 hover:border-[var(--pl-accent)] cursor-pointer disabled:opacity-60"
                >
                  <FileArchive className="w-4 h-4" />
                  <span>ZIP of PDFs</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleDownloadBulkZip('png')}
                  disabled={exporting || parsedRecipients.length === 0}
                  className="min-h-[44px] px-3 py-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 hover:border-[var(--pl-accent)] cursor-pointer disabled:opacity-60"
                >
                  <FileArchive className="w-4 h-4" />
                  <span>ZIP of PNGs</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
