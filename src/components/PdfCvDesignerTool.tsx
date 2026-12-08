import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Award,
  Briefcase,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  EyeOff,
  FileJson,
  FileText,
  FileType2,
  FolderGit2,
  GraduationCap,
  ImagePlus,
  LayoutTemplate,
  Loader2,
  Palette,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Upload,
  User,
  UserCheck,
  Wrench,
  X,
} from 'lucide-react';
import {
  CV_COLOR_PALETTES,
  CV_TEMPLATES,
  CV_TEMPLATE_CATEGORIES,
  CvData,
  CvFontScale,
  CvPaperSize,
  CvSectionKey,
  CvTemplateCategory,
  CvTemplateId,
  DEFAULT_SECTION_TITLES,
  createBlankCvData,
  createSampleCvData,
  generateCvDocx,
  generateCvPdf,
  getCvTemplate,
  loadCvDraft,
  renderCvPagesToCanvases,
  saveCvDraft,
  uid,
} from '../services/cvService';
import { CvTemplateThumbnail } from './CvTemplateThumbnail';
import { FieldPreviewButton } from './FieldPreviewButton';
import { PreviewTarget } from './DocumentPreviewModal';
import { ReadyDownloadPayload } from './RobotDownloadPopup';
import { UserProfileData } from '../types';
import { CvAiAssistantPanel } from './CvAiAssistantPanel';

interface PdfCvDesignerToolProps {
  userProfile?: UserProfileData | null;
  userEmail?: string;
  isPro?: boolean;
  onRequestUpgrade?: (title: string, description: string) => void;
  onOpenInCoverStudio: (blob: Blob, fileName: string) => void;
  onError: (msg: string | null) => void;
  onProgress: (prog: { percent: number; status: string } | null) => void;
  isWorking: boolean;
  setIsWorking: (val: boolean) => void;
  onTaskComplete?: (info: {
    headline: string;
    subtext: string;
    statusLabel?: string;
    downloadFile?: ReadyDownloadPayload;
  }) => void;
  onPreviewDocument?: (target: PreviewTarget) => void;
}

type CvEditorTab =
  | 'templates'
  | 'personal'
  | 'experience'
  | 'education'
  | 'skills'
  | 'extras'
  | 'ai-ats'
  | 'export';

const EDITOR_TABS: Array<{
  id: CvEditorTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'templates', label: 'Templates', icon: LayoutTemplate },
  { id: 'personal', label: 'Personal', icon: User },
  { id: 'experience', label: 'Experience', icon: Briefcase },
  { id: 'education', label: 'Education', icon: GraduationCap },
  { id: 'skills', label: 'Skills', icon: Wrench },
  { id: 'extras', label: 'Projects & More', icon: FolderGit2 },
  { id: 'ai-ats', label: 'AI & ATS', icon: Sparkles },
  { id: 'export', label: 'Layout & Export', icon: SlidersHorizontal },
];

const INPUT_CLASS =
  'w-full rounded-lg border border-slate-200 dark:border-slate-700/90 bg-white dark:bg-slate-950/70 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/35 focus:border-blue-500 transition-colors';

const LABEL_CLASS =
  'block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1';

function fallbackDownload(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export const PdfCvDesignerTool: React.FC<PdfCvDesignerToolProps> = ({
  userProfile,
  userEmail,
  isPro = false,
  onRequestUpgrade,
  onOpenInCoverStudio,
  onError,
  onProgress,
  isWorking,
  setIsWorking,
  onTaskComplete,
  onPreviewDocument,
}) => {
  const [cv, setCv] = useState<CvData>(() => loadCvDraft() || createSampleCvData());
  const [activeTab, setActiveTab] = useState<CvEditorTab>('templates');
  const [categoryFilter, setCategoryFilter] = useState<'All' | CvTemplateCategory>('All');
  const [extrasSubTab, setExtrasSubTab] = useState<'projects' | 'certifications' | 'awards' | 'references'>('projects');
  const [pageDataUrls, setPageDataUrls] = useState<string[]>([]);
  const [previewPageIdx, setPreviewPageIdx] = useState(0);
  const [isRenderingPreview, setIsRenderingPreview] = useState(false);
  const [isOpeningModalPreview, setIsOpeningModalPreview] = useState(false);
  const [dirtySections, setDirtySections] = useState<Record<string, boolean>>({});
  const [notice, setNotice] = useState<string | null>(null);
  const [showMobilePreview, setShowMobilePreview] = useState(false);

  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const jsonInputRef = useRef<HTMLInputElement | null>(null);
  const renderSeqRef = useRef(0);

  const activeTemplate = useMemo(() => getCvTemplate(cv.templateId), [cv.templateId]);

  const filteredTemplates = useMemo(() => {
    if (categoryFilter === 'All') return CV_TEMPLATES;
    return CV_TEMPLATES.filter((t) => t.category === categoryFilter);
  }, [categoryFilter]);

  const markDirty = useCallback((key: string) => {
    setDirtySections((prev) => (prev[key] ? prev : { ...prev, [key]: true }));
  }, []);

  const showToast = useCallback((msg: string) => {
    setNotice(msg);
  }, []);

  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(null), 2600);
    return () => window.clearTimeout(t);
  }, [notice]);

  // Auto-save draft locally
  useEffect(() => {
    const t = window.setTimeout(() => {
      saveCvDraft(cv);
    }, 350);
    return () => window.clearTimeout(t);
  }, [cv]);

  // Debounced live multi-page canvas preview
  useEffect(() => {
    const seq = ++renderSeqRef.current;
    setIsRenderingPreview(true);
    const timer = window.setTimeout(async () => {
      try {
        const canvases = await renderCvPagesToCanvases(cv, 1.45);
        if (seq !== renderSeqRef.current) return;
        const urls = canvases.map((c) => c.toDataURL('image/png'));
        setPageDataUrls(urls);
        setPreviewPageIdx((prev) => Math.min(prev, Math.max(0, urls.length - 1)));
      } catch {
        // Ignore transient render failure while editing
      } finally {
        if (seq === renderSeqRef.current) {
          setIsRenderingPreview(false);
        }
      }
    }, 180);

    return () => window.clearTimeout(timer);
  }, [cv]);

  const handleSelectTemplate = (id: CvTemplateId) => {
    const tpl = getCvTemplate(id);
    setCv((prev) => ({
      ...prev,
      templateId: tpl.id,
      primaryColor: tpl.primaryColor,
      accentColor: tpl.accentColor,
    }));
    markDirty('templates');
  };

  const handleFillFromProfile = () => {
    if (!userProfile && !userEmail) return;
    setCv((prev) => ({
      ...prev,
      personal: {
        ...prev.personal,
        fullName: userProfile?.fullName || prev.personal.fullName,
        jobTitle: userProfile?.designation || prev.personal.jobTitle,
        email: userProfile?.email || userEmail || prev.personal.email,
        phone: userProfile?.contactNumber || prev.personal.phone,
        location: userProfile?.address || prev.personal.location,
        photoUrl: userProfile?.avatarUrl || prev.personal.photoUrl,
        summary: userProfile?.bioNotes || prev.personal.summary,
      },
      showPhoto: Boolean(userProfile?.avatarUrl || prev.personal.photoUrl) ? prev.showPhoto : false,
    }));
    markDirty('personal');
    showToast('Filled details from your profile.');
  };

  const handlePhotoUpload = (file: File | null) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onError('Please choose a PNG, JPG, or WebP portrait image.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!result) return;
      setCv((prev) => ({
        ...prev,
        showPhoto: true,
        personal: { ...prev.personal, photoUrl: result },
      }));
      markDirty('personal');
    };
    reader.readAsDataURL(file);
  };

  const handleOpenFullPreview = async () => {
    if (!onPreviewDocument) {
      setShowMobilePreview(true);
      return;
    }
    setIsOpeningModalPreview(true);
    onError(null);
    try {
      const res = await generateCvPdf(cv);
      onPreviewDocument({
        title: `${cv.personal.fullName.trim() || 'CV'} — ${activeTemplate.name}`,
        subtitle: `${res.pageCount} ${res.pageCount === 1 ? 'page' : 'pages'} · ${cv.paperSize.toUpperCase()}`,
        fileName: res.fileName,
        blob: res.blob,
      });
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to build CV preview.');
    } finally {
      setIsOpeningModalPreview(false);
    }
  };

  const handleExportPdf = async () => {
    if (isWorking) return;
    setIsWorking(true);
    onError(null);
    try {
      const { blob, fileName, pageCount } = await generateCvPdf(cv, (percent, status) => {
        onProgress({ percent, status });
      });
      if (onTaskComplete) {
        onTaskComplete({
          headline: 'Your CV PDF is Ready',
          subtext: `${activeTemplate.name} · ${pageCount} ${pageCount === 1 ? 'page' : 'pages'} · ${cv.paperSize.toUpperCase()} print quality`,
          statusLabel: 'CV Designer',
          downloadFile: {
            blob,
            fileName,
            fileSizeBytes: blob.size,
            toolLabel: 'CV Designer',
            headline: 'Your CV PDF is Ready',
            subtext: `${activeTemplate.name} · ${pageCount} ${pageCount === 1 ? 'page' : 'pages'} (${cv.paperSize.toUpperCase()})`,
          },
        });
      } else {
        fallbackDownload(blob, fileName);
      }
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not export CV PDF.');
    } finally {
      onProgress(null);
      setIsWorking(false);
    }
  };

  const handleExportDocx = async () => {
    if (isWorking) return;
    setIsWorking(true);
    onError(null);
    try {
      onProgress({ percent: 45, status: 'Generating editable Word .docx...' });
      const { blob, fileName } = await generateCvDocx(cv);
      onProgress({ percent: 100, status: 'Word document ready' });
      if (onTaskComplete) {
        onTaskComplete({
          headline: 'Your Editable Word CV is Ready',
          subtext: 'Structured .docx formatted for Microsoft Word & Google Docs',
          statusLabel: 'CV Designer',
          downloadFile: {
            blob,
            fileName,
            fileSizeBytes: blob.size,
            toolLabel: 'CV Designer (DOCX)',
            headline: 'Editable Word CV Ready',
            subtext: 'Open and edit directly in Microsoft Word or Google Docs',
          },
        });
      } else {
        fallbackDownload(blob, fileName);
      }
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not export Word .docx.');
    } finally {
      onProgress(null);
      setIsWorking(false);
    }
  };

  const handleSendToStudio = async () => {
    if (isWorking) return;
    setIsWorking(true);
    onError(null);
    try {
      const { blob, fileName } = await generateCvPdf(cv, (percent, status) => {
        onProgress({ percent, status });
      });
      onOpenInCoverStudio(blob, fileName);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not send CV to Cover Studio.');
    } finally {
      onProgress(null);
      setIsWorking(false);
    }
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(cv, null, 2)], { type: 'application/json' });
    const safeName = (cv.personal.fullName.trim() || 'resume').replace(/[^a-zA-Z0-9_-]+/g, '_');
    fallbackDownload(blob, `${safeName}_cv_backup.json`);
    showToast('CV backup JSON downloaded.');
  };

  const handleImportJson = (file: File | null) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '')) as Partial<CvData>;
        if (!parsed || typeof parsed !== 'object' || !parsed.personal) {
          onError('Invalid CV backup file.');
          return;
        }
        const base = createSampleCvData();
        setCv({
          ...base,
          ...parsed,
          personal: { ...base.personal, ...parsed.personal },
          showSections: { ...base.showSections, ...(parsed.showSections || {}) },
          sectionTitles: { ...base.sectionTitles, ...(parsed.sectionTitles || {}) },
        });
        showToast('CV backup restored.');
      } catch {
        onError('Could not read JSON backup file.');
      }
    };
    reader.readAsText(file);
  };

  const moveSection = (index: number, delta: -1 | 1) => {
    setCv((prev) => {
      const next = [...prev.sectionOrder];
      const target = index + delta;
      if (target < 0 || target >= next.length) return prev;
      [next[index], next[target]] = [next[target], next[index]];
      return { ...prev, sectionOrder: next };
    });
    markDirty('export');
  };

  const tabIndex = EDITOR_TABS.findIndex((t) => t.id === activeTab);
  const prevTab = tabIndex > 0 ? EDITOR_TABS[tabIndex - 1] : null;
  const nextTab = tabIndex < EDITOR_TABS.length - 1 ? EDITOR_TABS[tabIndex + 1] : null;

  const pageCount = Math.max(1, pageDataUrls.length);

  return (
    <div className="space-y-4">
      {/* Compact Header Bar */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h2 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              CV &amp; Resume Designer
            </h2>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              20 Templates · Multi-Page PDF · Word DOCX
            </span>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
            Structured career builder with instant A4 &amp; US Letter pagination. Drafts save automatically in your browser.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap shrink-0">
          {(userProfile?.fullName || userEmail) && (
            <button
              type="button"
              onClick={handleFillFromProfile}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <UserCheck className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              Fill from Profile
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setCv(createSampleCvData());
              setDirtySections({});
              showToast('Sample CV loaded.');
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-300 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Sample
          </button>
          <button
            type="button"
            onClick={() => {
              setCv(createBlankCvData(cv.templateId));
              setDirtySections({});
              showToast('Cleared to blank CV.');
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-medium text-slate-700 dark:text-slate-300 hover:text-rose-700 dark:hover:text-rose-300 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear
          </button>
          <button
            type="button"
            onClick={() => setShowMobilePreview((v) => !v)}
            className="xl:hidden inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/50 text-xs font-semibold text-blue-700 dark:text-blue-300 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Eye className="w-3.5 h-3.5" />
            {showMobilePreview ? 'Editor' : 'Preview'}
          </button>
        </div>
      </div>

      {notice && (
        <div className="rounded-lg border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50 dark:bg-emerald-950/40 px-3.5 py-2 text-xs font-medium text-emerald-800 dark:text-emerald-200 flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5">
            <Check className="w-3.5 h-3.5 shrink-0" />
            {notice}
          </span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-emerald-700 dark:text-emerald-300 hover:opacity-75 cursor-pointer"
            aria-label="Dismiss notice"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Horizontal Step Tabs */}
      <div className="space-y-1.5">
        <div className="flex sm:hidden items-center justify-between gap-2 px-0.5 text-xs">
          <span className="font-mono font-bold text-blue-700 dark:text-yellow-400 tabular-nums">
            Step {tabIndex + 1} of {EDITOR_TABS.length}
          </span>
          <span className="font-semibold text-slate-800 dark:text-slate-200 truncate">
            {EDITOR_TABS[tabIndex]?.label}
          </span>
        </div>
        <div className="overflow-x-auto no-scrollbar snap-x snap-mandatory pb-1">
          <div className="inline-flex min-w-full sm:min-w-0 items-center justify-between sm:justify-start gap-1 p-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100/80 dark:bg-slate-900/90">
            {EDITOR_TABS.map((tab, idx) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  aria-label={`Step ${idx + 1}: ${tab.label}`}
                  aria-current={active ? 'step' : undefined}
                  onClick={() => {
                    setActiveTab(tab.id);
                    setShowMobilePreview(false);
                  }}
                  className={`snap-start flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-2 sm:px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm border border-slate-200/80 dark:border-slate-700 font-bold'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 border border-transparent'
                  }`}
                >
                  <span className="text-xs sm:text-[11px] font-bold tabular-nums sm:opacity-60">
                    {idx + 1}
                    <span className="hidden sm:inline">.</span>
                  </span>
                  <Icon className="hidden sm:inline-block w-3.5 h-3.5 shrink-0" />
                  <span className="hidden sm:inline">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_470px] 2xl:grid-cols-[minmax(0,1fr)_520px] gap-5 items-start">
        {/* LEFT: EDITOR PANEL */}
        <div
          className={`${
            showMobilePreview ? 'hidden xl:block' : 'block'
          } rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-5 min-w-0`}
        >
          {/* ── TAB 1: 20 TEMPLATES ───────────────────────────────────────── */}
          {activeTab === 'templates' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Choose a Template ({filteredTemplates.length} of {CV_TEMPLATES.length})
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Active: <span className="font-semibold text-slate-800 dark:text-slate-200">{activeTemplate.name}</span> · {activeTemplate.category}
                    {activeTemplate.atsFriendly ? ' · ATS-Friendly' : ''}
                  </p>
                </div>
                <FieldPreviewButton
                  visible={Boolean(dirtySections.templates)}
                  loading={isOpeningModalPreview}
                  onClick={handleOpenFullPreview}
                  title="Preview selected template in full screen"
                />
              </div>

              {/* Category Filter Row */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {CV_TEMPLATE_CATEGORIES.map((cat) => {
                  const count =
                    cat === 'All'
                      ? CV_TEMPLATES.length
                      : CV_TEMPLATES.filter((t) => t.category === cat).length;
                  const active = categoryFilter === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategoryFilter(cat)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 border ${
                        active
                          ? 'bg-slate-900 dark:bg-blue-600 text-white border-slate-900 dark:border-blue-600'
                          : 'bg-slate-50 dark:bg-slate-800/70 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      {cat} <span className="opacity-70 tabular-nums">({count})</span>
                    </button>
                  );
                })}
              </div>

              {/* 20-Template Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-3 2xl:grid-cols-4 gap-3">
                {filteredTemplates.map((tpl) => {
                  const selected = cv.templateId === tpl.id;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => handleSelectTemplate(tpl.id)}
                      className={`group text-left rounded-xl border p-2 transition-all cursor-pointer flex flex-col gap-2 ${
                        selected
                          ? 'border-blue-600 dark:border-blue-400 bg-blue-50/50 dark:bg-blue-950/30 ring-2 ring-blue-500/25'
                          : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/50 hover:border-slate-300 dark:hover:border-slate-600'
                      }`}
                    >
                      <div className="relative aspect-[140/198] w-full rounded-lg overflow-hidden border border-slate-200/90 dark:border-slate-700 bg-white shadow-sm">
                        <CvTemplateThumbnail template={tpl} selected={selected} />
                        {selected && (
                          <div className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center shadow">
                            <Check className="w-3 h-3" />
                          </div>
                        )}
                      </div>
                      <div className="px-0.5 min-w-0">
                        <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {tpl.name}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                          {tpl.category}
                          {tpl.atsFriendly ? ' · ATS' : ''}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Quick Accent & Color Palettes */}
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-200">
                    <Palette className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                    Color Palette
                  </span>
                  <div className="flex items-center gap-3 text-[11px] text-slate-600 dark:text-slate-400">
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <span>Primary</span>
                      <input
                        type="color"
                        value={cv.primaryColor}
                        onChange={(e) => {
                          setCv((prev) => ({ ...prev, primaryColor: e.target.value }));
                          markDirty('templates');
                        }}
                        className="w-5 h-5 rounded border border-slate-300 dark:border-slate-600 cursor-pointer bg-transparent"
                      />
                    </label>
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <span>Accent</span>
                      <input
                        type="color"
                        value={cv.accentColor}
                        onChange={(e) => {
                          setCv((prev) => ({ ...prev, accentColor: e.target.value }));
                          markDirty('templates');
                        }}
                        className="w-5 h-5 rounded border border-slate-300 dark:border-slate-600 cursor-pointer bg-transparent"
                      />
                    </label>
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  {CV_COLOR_PALETTES.map((pal) => {
                    const active =
                      cv.primaryColor.toLowerCase() === pal.primary.toLowerCase() &&
                      cv.accentColor.toLowerCase() === pal.accent.toLowerCase();
                    return (
                      <button
                        key={pal.name}
                        type="button"
                        title={pal.name}
                        onClick={() => {
                          setCv((prev) => ({
                            ...prev,
                            primaryColor: pal.primary,
                            accentColor: pal.accent,
                          }));
                          markDirty('templates');
                        }}
                        className={`inline-flex items-center p-0.5 rounded-md border transition-all cursor-pointer ${
                          active
                            ? 'border-blue-600 ring-2 ring-blue-500/30 scale-105'
                            : 'border-slate-200 dark:border-slate-700 hover:border-slate-400'
                        }`}
                      >
                        <span
                          className="w-4 h-4 rounded-l-[4px]"
                          style={{ backgroundColor: pal.primary }}
                        />
                        <span
                          className="w-2.5 h-4 rounded-r-[4px]"
                          style={{ backgroundColor: pal.accent }}
                        />
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* ── TAB 2: PERSONAL & PHOTO ───────────────────────────────────── */}
          {activeTab === 'personal' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Personal Information
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Header identity, contact channels, optional headshot, and summary.
                  </p>
                </div>
                <FieldPreviewButton
                  visible={Boolean(dirtySections.personal)}
                  loading={isOpeningModalPreview}
                  onClick={handleOpenFullPreview}
                />
              </div>

              {/* Photo uploader */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 overflow-hidden flex items-center justify-center shrink-0">
                    {cv.personal.photoUrl ? (
                      <img
                        src={cv.personal.photoUrl}
                        alt="Profile portrait"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <User className="w-5 h-5 text-slate-400" />
                    )}
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                      Profile Photo (Optional)
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Square portrait works best. Keep off for strict US/ATS resumes.
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <input
                    ref={photoInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      handlePhotoUpload(e.target.files?.[0] || null);
                      e.target.value = '';
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => photoInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer whitespace-nowrap"
                  >
                    <ImagePlus className="w-3.5 h-3.5" />
                    {cv.personal.photoUrl ? 'Replace' : 'Upload'}
                  </button>
                  {cv.personal.photoUrl && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setCv((prev) => ({ ...prev, showPhoto: !prev.showPhoto }));
                          markDirty('personal');
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer whitespace-nowrap"
                      >
                        {cv.showPhoto ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                        {cv.showPhoto ? 'Shown' : 'Hidden'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setCv((prev) => ({
                            ...prev,
                            showPhoto: false,
                            personal: { ...prev.personal, photoUrl: '' },
                          }));
                          markDirty('personal');
                        }}
                        className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-rose-600 cursor-pointer"
                        title="Remove photo"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={LABEL_CLASS}>Full Name</label>
                  <input
                    type="text"
                    value={cv.personal.fullName}
                    onChange={(e) => {
                      setCv((prev) => ({
                        ...prev,
                        personal: { ...prev.personal, fullName: e.target.value },
                      }));
                      markDirty('personal');
                    }}
                    placeholder="e.g. Daniel Mercer"
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>Professional Title</label>
                  <input
                    type="text"
                    value={cv.personal.jobTitle}
                    onChange={(e) => {
                      setCv((prev) => ({
                        ...prev,
                        personal: { ...prev.personal, jobTitle: e.target.value },
                      }));
                      markDirty('personal');
                    }}
                    placeholder="e.g. Senior Product Architect"
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>Email Address</label>
                  <input
                    type="email"
                    value={cv.personal.email}
                    onChange={(e) => {
                      setCv((prev) => ({
                        ...prev,
                        personal: { ...prev.personal, email: e.target.value },
                      }));
                      markDirty('personal');
                    }}
                    placeholder="name@example.com"
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>Phone Number</label>
                  <input
                    type="text"
                    value={cv.personal.phone}
                    onChange={(e) => {
                      setCv((prev) => ({
                        ...prev,
                        personal: { ...prev.personal, phone: e.target.value },
                      }));
                      markDirty('personal');
                    }}
                    placeholder="+1 (415) 890-4421"
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>Location</label>
                  <input
                    type="text"
                    value={cv.personal.location}
                    onChange={(e) => {
                      setCv((prev) => ({
                        ...prev,
                        personal: { ...prev.personal, location: e.target.value },
                      }));
                      markDirty('personal');
                    }}
                    placeholder="San Francisco, CA"
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>Portfolio / Website</label>
                  <input
                    type="text"
                    value={cv.personal.website}
                    onChange={(e) => {
                      setCv((prev) => ({
                        ...prev,
                        personal: { ...prev.personal, website: e.target.value },
                      }));
                      markDirty('personal');
                    }}
                    placeholder="yourportfolio.com"
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>LinkedIn</label>
                  <input
                    type="text"
                    value={cv.personal.linkedin}
                    onChange={(e) => {
                      setCv((prev) => ({
                        ...prev,
                        personal: { ...prev.personal, linkedin: e.target.value },
                      }));
                      markDirty('personal');
                    }}
                    placeholder="linkedin.com/in/username"
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>GitHub / Other Link</label>
                  <input
                    type="text"
                    value={cv.personal.github}
                    onChange={(e) => {
                      setCv((prev) => ({
                        ...prev,
                        personal: { ...prev.personal, github: e.target.value },
                      }));
                      markDirty('personal');
                    }}
                    placeholder="github.com/username"
                    className={INPUT_CLASS}
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                    Professional Summary
                  </label>
                  <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={cv.showSections.summary}
                      onChange={(e) => {
                        setCv((prev) => ({
                          ...prev,
                          showSections: { ...prev.showSections, summary: e.target.checked },
                        }));
                        markDirty('personal');
                      }}
                      className="rounded border-slate-300"
                    />
                    Show section
                  </label>
                </div>
                <textarea
                  rows={4}
                  value={cv.personal.summary}
                  onChange={(e) => {
                    setCv((prev) => ({
                      ...prev,
                      personal: { ...prev.personal, summary: e.target.value },
                    }));
                    markDirty('personal');
                  }}
                  placeholder="Write a concise 2–4 sentence overview highlighting your experience, impact, and target role."
                  className={`${INPUT_CLASS} resize-y leading-relaxed`}
                />
              </div>
            </div>
          )}

          {/* ── TAB 3: EXPERIENCE ─────────────────────────────────────────── */}
          {activeTab === 'experience' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Work Experience ({cv.experience.length})
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    List roles in reverse-chronological order with measurable bullet points.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <FieldPreviewButton
                    visible={Boolean(dirtySections.experience)}
                    loading={isOpeningModalPreview}
                    onClick={handleOpenFullPreview}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setCv((prev) => ({
                        ...prev,
                        showSections: { ...prev.showSections, experience: true },
                        experience: [
                          ...prev.experience,
                          {
                            id: uid('exp'),
                            role: '',
                            company: '',
                            location: '',
                            startDate: '',
                            endDate: '',
                            current: false,
                            bullets: [''],
                          },
                        ],
                      }));
                      markDirty('experience');
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Role
                  </button>
                </div>
              </div>

              <div className="space-y-3">
                {cv.experience.map((exp, idx) => (
                  <div
                    key={exp.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 p-3.5 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate">
                        {idx + 1}. {exp.role.trim() || exp.company.trim() || 'New Position'}
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => {
                            setCv((prev) => {
                              const arr = [...prev.experience];
                              [arr[idx - 1], arr[idx]] = [arr[idx], arr[idx - 1]];
                              return { ...prev, experience: arr };
                            });
                            markDirty('experience');
                          }}
                          className="p-1 rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 disabled:opacity-30 cursor-pointer"
                          title="Move up"
                        >
                          <ArrowUp className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === cv.experience.length - 1}
                          onClick={() => {
                            setCv((prev) => {
                              const arr = [...prev.experience];
                              [arr[idx + 1], arr[idx]] = [arr[idx], arr[idx + 1]];
                              return { ...prev, experience: arr };
                            });
                            markDirty('experience');
                          }}
                          className="p-1 rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 disabled:opacity-30 cursor-pointer"
                          title="Move down"
                        >
                          <ArrowDown className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setCv((prev) => ({
                              ...prev,
                              experience: prev.experience.filter((item) => item.id !== exp.id),
                            }));
                            markDirty('experience');
                          }}
                          className="p-1 rounded border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-rose-600 cursor-pointer"
                          title="Delete role"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className={LABEL_CLASS}>Job Title / Role</label>
                        <input
                          type="text"
                          value={exp.role}
                          onChange={(e) => {
                            const val = e.target.value;
                            setCv((prev) => ({
                              ...prev,
                              experience: prev.experience.map((it) =>
                                it.id === exp.id ? { ...it, role: val } : it
                              ),
                            }));
                            markDirty('experience');
                          }}
                          placeholder="Senior Software Engineer"
                          className={INPUT_CLASS}
                        />
                      </div>
                      <div>
                        <label className={LABEL_CLASS}>Company / Organization</label>
                        <input
                          type="text"
                          value={exp.company}
                          onChange={(e) => {
                            const val = e.target.value;
                            setCv((prev) => ({
                              ...prev,
                              experience: prev.experience.map((it) =>
                                it.id === exp.id ? { ...it, company: val } : it
                              ),
                            }));
                            markDirty('experience');
                          }}
                          placeholder="Acme Corp"
                          className={INPUT_CLASS}
                        />
                      </div>
                      <div>
                        <label className={LABEL_CLASS}>Location</label>
                        <input
                          type="text"
                          value={exp.location}
                          onChange={(e) => {
                            const val = e.target.value;
                            setCv((prev) => ({
                              ...prev,
                              experience: prev.experience.map((it) =>
                                it.id === exp.id ? { ...it, location: val } : it
                              ),
                            }));
                            markDirty('experience');
                          }}
                          placeholder="London, UK / Remote"
                          className={INPUT_CLASS}
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className={LABEL_CLASS}>Start Date</label>
                          <input
                            type="text"
                            value={exp.startDate}
                            onChange={(e) => {
                              const val = e.target.value;
                              setCv((prev) => ({
                                ...prev,
                                experience: prev.experience.map((it) =>
                                  it.id === exp.id ? { ...it, startDate: val } : it
                                ),
                              }));
                              markDirty('experience');
                            }}
                            placeholder="Jan 2022"
                            className={INPUT_CLASS}
                          />
                        </div>
                        <div>
                          <label className={LABEL_CLASS}>End Date</label>
                          <input
                            type="text"
                            disabled={exp.current}
                            value={exp.current ? 'Present' : exp.endDate}
                            onChange={(e) => {
                              const val = e.target.value;
                              setCv((prev) => ({
                                ...prev,
                                experience: prev.experience.map((it) =>
                                  it.id === exp.id ? { ...it, endDate: val } : it
                                ),
                              }));
                              markDirty('experience');
                            }}
                            placeholder="Dec 2024"
                            className={`${INPUT_CLASS} disabled:opacity-55`}
                          />
                        </div>
                      </div>
                    </div>

                    <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-400 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={exp.current}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          setCv((prev) => ({
                            ...prev,
                            experience: prev.experience.map((it) =>
                              it.id === exp.id
                                ? { ...it, current: checked, endDate: checked ? 'Present' : '' }
                                : it
                            ),
                          }));
                          markDirty('experience');
                        }}
                        className="rounded border-slate-300"
                      />
                      I currently work here
                    </label>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <label className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                          Key Achievements &amp; Responsibilities
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            setCv((prev) => ({
                              ...prev,
                              experience: prev.experience.map((it) =>
                                it.id === exp.id ? { ...it, bullets: [...it.bullets, ''] } : it
                              ),
                            }));
                            markDirty('experience');
                          }}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                          Add bullet
                        </button>
                      </div>
                      {exp.bullets.map((b, bi) => (
                        <div key={bi} className="flex items-start gap-1.5">
                          <span className="mt-2.5 w-1.5 h-1.5 rounded-full bg-slate-400 shrink-0" />
                          <textarea
                            rows={2}
                            value={b}
                            onChange={(e) => {
                              const val = e.target.value;
                              setCv((prev) => ({
                                ...prev,
                                experience: prev.experience.map((it) =>
                                  it.id === exp.id
                                    ? {
                                        ...it,
                                        bullets: it.bullets.map((old, i) => (i === bi ? val : old)),
                                      }
                                    : it
                                ),
                              }));
                              markDirty('experience');
                            }}
                            placeholder="Action verb + what you built + measurable result..."
                            className={`${INPUT_CLASS} resize-y py-1.5`}
                          />
                          {exp.bullets.length > 1 && (
                            <button
                              type="button"
                              onClick={() => {
                                setCv((prev) => ({
                                  ...prev,
                                  experience: prev.experience.map((it) =>
                                    it.id === exp.id
                                      ? { ...it, bullets: it.bullets.filter((_, i) => i !== bi) }
                                      : it
                                  ),
                                }));
                                markDirty('experience');
                              }}
                              className="mt-1.5 p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                              title="Remove bullet"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ── TAB 4: EDUCATION ──────────────────────────────────────────── */}
          {activeTab === 'education' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Education ({cv.education.length})
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Degrees, universities, graduation years, GPA, and honors.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <FieldPreviewButton
                    visible={Boolean(dirtySections.education)}
                    loading={isOpeningModalPreview}
                    onClick={handleOpenFullPreview}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setCv((prev) => ({
                        ...prev,
                        showSections: { ...prev.showSections, education: true },
                        education: [
                          ...prev.education,
                          {
                            id: uid('edu'),
                            degree: '',
                            institution: '',
                            location: '',
                            startDate: '',
                            endDate: '',
                            gpa: '',
                            details: '',
                          },
                        ],
                      }));
                      markDirty('education');
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Degree
                  </button>
                </div>
              </div>

              <div className="space-y-3">
                {cv.education.map((edu, idx) => (
                  <div
                    key={edu.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 p-3.5 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate">
                        {idx + 1}. {edu.degree.trim() || edu.institution.trim() || 'New Education'}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setCv((prev) => ({
                            ...prev,
                            education: prev.education.filter((i) => i.id !== edu.id),
                          }));
                          markDirty('education');
                        }}
                        className="p-1 rounded border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-rose-600 cursor-pointer"
                        title="Delete degree"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className={LABEL_CLASS}>Degree / Program</label>
                        <input
                          type="text"
                          value={edu.degree}
                          onChange={(e) => {
                            const val = e.target.value;
                            setCv((prev) => ({
                              ...prev,
                              education: prev.education.map((i) =>
                                i.id === edu.id ? { ...i, degree: val } : i
                              ),
                            }));
                            markDirty('education');
                          }}
                          placeholder="B.S. in Computer Science"
                          className={INPUT_CLASS}
                        />
                      </div>
                      <div>
                        <label className={LABEL_CLASS}>Institution</label>
                        <input
                          type="text"
                          value={edu.institution}
                          onChange={(e) => {
                            const val = e.target.value;
                            setCv((prev) => ({
                              ...prev,
                              education: prev.education.map((i) =>
                                i.id === edu.id ? { ...i, institution: val } : i
                              ),
                            }));
                            markDirty('education');
                          }}
                          placeholder="University name"
                          className={INPUT_CLASS}
                        />
                      </div>
                      <div>
                        <label className={LABEL_CLASS}>Location</label>
                        <input
                          type="text"
                          value={edu.location}
                          onChange={(e) => {
                            const val = e.target.value;
                            setCv((prev) => ({
                              ...prev,
                              education: prev.education.map((i) =>
                                i.id === edu.id ? { ...i, location: val } : i
                              ),
                            }));
                            markDirty('education');
                          }}
                          placeholder="City, Country"
                          className={INPUT_CLASS}
                        />
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <label className={LABEL_CLASS}>Start</label>
                          <input
                            type="text"
                            value={edu.startDate}
                            onChange={(e) => {
                              const val = e.target.value;
                              setCv((prev) => ({
                                ...prev,
                                education: prev.education.map((i) =>
                                  i.id === edu.id ? { ...i, startDate: val } : i
                                ),
                              }));
                              markDirty('education');
                            }}
                            placeholder="2019"
                            className={INPUT_CLASS}
                          />
                        </div>
                        <div>
                          <label className={LABEL_CLASS}>End</label>
                          <input
                            type="text"
                            value={edu.endDate}
                            onChange={(e) => {
                              const val = e.target.value;
                              setCv((prev) => ({
                                ...prev,
                                education: prev.education.map((i) =>
                                  i.id === edu.id ? { ...i, endDate: val } : i
                                ),
                              }));
                              markDirty('education');
                            }}
                            placeholder="2023"
                            className={INPUT_CLASS}
                          />
                        </div>
                        <div>
                          <label className={LABEL_CLASS}>GPA</label>
                          <input
                            type="text"
                            value={edu.gpa}
                            onChange={(e) => {
                              const val = e.target.value;
                              setCv((prev) => ({
                                ...prev,
                                education: prev.education.map((i) =>
                                  i.id === edu.id ? { ...i, gpa: val } : i
                                ),
                              }));
                              markDirty('education');
                            }}
                            placeholder="3.9/4.0"
                            className={INPUT_CLASS}
                          />
                        </div>
                      </div>
                    </div>
                    <div>
                      <label className={LABEL_CLASS}>Honors / Relevant Coursework</label>
                      <input
                        type="text"
                        value={edu.details}
                        onChange={(e) => {
                          const val = e.target.value;
                          setCv((prev) => ({
                            ...prev,
                            education: prev.education.map((i) =>
                              i.id === edu.id ? { ...i, details: val } : i
                            ),
                          }));
                          markDirty('education');
                        }}
                        placeholder="Dean's List, thesis focus, key coursework..."
                        className={INPUT_CLASS}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ── TAB 5: SKILLS & LANGUAGES ─────────────────────────────────── */}
          {activeTab === 'skills' && (
            <div className="space-y-5">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      Core Skills ({cv.skills.length})
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Automatically rendered as bars, dots, tags, or grouped ATS lists based on template.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <FieldPreviewButton
                      visible={Boolean(dirtySections.skills)}
                      loading={isOpeningModalPreview}
                      onClick={handleOpenFullPreview}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setCv((prev) => ({
                          ...prev,
                          showSections: { ...prev.showSections, skills: true },
                          skills: [
                            ...prev.skills,
                            { id: uid('sk'), name: '', category: 'Core', level: 4 },
                          ],
                        }));
                        markDirty('skills');
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add Skill
                    </button>
                  </div>
                </div>

                <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={cv.showSkillLevels}
                    onChange={(e) => {
                      setCv((prev) => ({ ...prev, showSkillLevels: e.target.checked }));
                      markDirty('skills');
                    }}
                    className="rounded border-slate-300"
                  />
                  Show visual proficiency bars / dots (when supported by template)
                </label>

                <div className="space-y-2">
                  {cv.skills.map((sk) => (
                    <div
                      key={sk.id}
                      className="grid grid-cols-1 sm:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)_auto_auto] gap-2 items-center"
                    >
                      <input
                        type="text"
                        value={sk.name}
                        onChange={(e) => {
                          const val = e.target.value;
                          setCv((prev) => ({
                            ...prev,
                            skills: prev.skills.map((i) => (i.id === sk.id ? { ...i, name: val } : i)),
                          }));
                          markDirty('skills');
                        }}
                        placeholder="Skill (e.g. TypeScript)"
                        className={INPUT_CLASS}
                      />
                      <input
                        type="text"
                        value={sk.category}
                        onChange={(e) => {
                          const val = e.target.value;
                          setCv((prev) => ({
                            ...prev,
                            skills: prev.skills.map((i) =>
                              i.id === sk.id ? { ...i, category: val } : i
                            ),
                          }));
                          markDirty('skills');
                        }}
                        placeholder="Group (e.g. Engineering)"
                        className={INPUT_CLASS}
                      />
                      <select
                        value={sk.level}
                        onChange={(e) => {
                          const lvl = Number(e.target.value) as 1 | 2 | 3 | 4 | 5;
                          setCv((prev) => ({
                            ...prev,
                            skills: prev.skills.map((i) => (i.id === sk.id ? { ...i, level: lvl } : i)),
                          }));
                          markDirty('skills');
                        }}
                        className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-2 text-xs text-slate-800 dark:text-slate-200 tabular-nums"
                        aria-label="Skill level"
                      >
                        <option value={5}>5 / 5 · Expert</option>
                        <option value={4}>4 / 5 · Advanced</option>
                        <option value={3}>3 / 5 · Proficient</option>
                        <option value={2}>2 / 5 · Intermediate</option>
                        <option value={1}>1 / 5 · Basic</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => {
                          setCv((prev) => ({
                            ...prev,
                            skills: prev.skills.filter((i) => i.id !== sk.id),
                          }));
                          markDirty('skills');
                        }}
                        className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-rose-600 cursor-pointer"
                        title="Remove skill"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Languages */}
              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Languages ({cv.languages.length})
                  </h3>
                  <button
                    type="button"
                    onClick={() => {
                      setCv((prev) => ({
                        ...prev,
                        showSections: { ...prev.showSections, languages: true },
                        languages: [
                          ...prev.languages,
                          { id: uid('lang'), name: '', proficiency: 'Fluent' },
                        ],
                      }));
                      markDirty('skills');
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Language
                  </button>
                </div>
                <div className="space-y-2">
                  {cv.languages.map((lang) => (
                    <div
                      key={lang.id}
                      className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-2 items-center"
                    >
                      <input
                        type="text"
                        value={lang.name}
                        onChange={(e) => {
                          const val = e.target.value;
                          setCv((prev) => ({
                            ...prev,
                            languages: prev.languages.map((i) =>
                              i.id === lang.id ? { ...i, name: val } : i
                            ),
                          }));
                          markDirty('skills');
                        }}
                        placeholder="Language (e.g. English)"
                        className={INPUT_CLASS}
                      />
                      <input
                        type="text"
                        value={lang.proficiency}
                        onChange={(e) => {
                          const val = e.target.value;
                          setCv((prev) => ({
                            ...prev,
                            languages: prev.languages.map((i) =>
                              i.id === lang.id ? { ...i, proficiency: val } : i
                            ),
                          }));
                          markDirty('skills');
                        }}
                        placeholder="Native / Fluent / B2"
                        className={INPUT_CLASS}
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setCv((prev) => ({
                            ...prev,
                            languages: prev.languages.filter((i) => i.id !== lang.id),
                          }));
                          markDirty('skills');
                        }}
                        className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-rose-600 cursor-pointer"
                        title="Remove language"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ── TAB 6: PROJECTS, CERTIFICATIONS, AWARDS, REFERENCES ───────── */}
          {activeTab === 'extras' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-1.5 flex-wrap">
                  {(
                    [
                      { id: 'projects', label: `Projects (${cv.projects.length})` },
                      { id: 'certifications', label: `Certifications (${cv.certifications.length})` },
                      { id: 'awards', label: `Awards (${cv.awards.length})` },
                      { id: 'references', label: `References (${cv.references.length})` },
                    ] as const
                  ).map((sub) => (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => setExtrasSubTab(sub.id)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                        extrasSubTab === sub.id
                          ? 'bg-slate-900 dark:bg-blue-600 text-white border-slate-900 dark:border-blue-600'
                          : 'bg-slate-50 dark:bg-slate-800/70 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {sub.label}
                    </button>
                  ))}
                </div>
                <FieldPreviewButton
                  visible={Boolean(dirtySections.extras)}
                  loading={isOpeningModalPreview}
                  onClick={handleOpenFullPreview}
                />
              </div>

              {/* Projects */}
              {extrasSubTab === 'projects' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={cv.showSections.projects}
                        onChange={(e) => {
                          setCv((prev) => ({
                            ...prev,
                            showSections: { ...prev.showSections, projects: e.target.checked },
                          }));
                          markDirty('extras');
                        }}
                      />
                      Include Key Projects on CV
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setCv((prev) => ({
                          ...prev,
                          showSections: { ...prev.showSections, projects: true },
                          projects: [
                            ...prev.projects,
                            { id: uid('prj'), name: '', role: '', period: '', link: '', tech: '', description: '' },
                          ],
                        }));
                        markDirty('extras');
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add Project
                    </button>
                  </div>
                  {cv.projects.map((p) => (
                    <div
                      key={p.id}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 p-3 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                          {p.name.trim() || 'New Project'}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setCv((prev) => ({
                              ...prev,
                              projects: prev.projects.filter((i) => i.id !== p.id),
                            }));
                            markDirty('extras');
                          }}
                          className="p-1 text-slate-500 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={p.name}
                          onChange={(e) => {
                            const val = e.target.value;
                            setCv((prev) => ({
                              ...prev,
                              projects: prev.projects.map((i) => (i.id === p.id ? { ...i, name: val } : i)),
                            }));
                            markDirty('extras');
                          }}
                          placeholder="Project Name"
                          className={INPUT_CLASS}
                        />
                        <input
                          type="text"
                          value={p.role}
                          onChange={(e) => {
                            const val = e.target.value;
                            setCv((prev) => ({
                              ...prev,
                              projects: prev.projects.map((i) => (i.id === p.id ? { ...i, role: val } : i)),
                            }));
                            markDirty('extras');
                          }}
                          placeholder="Your Role"
                          className={INPUT_CLASS}
                        />
                        <input
                          type="text"
                          value={p.tech}
                          onChange={(e) => {
                            const val = e.target.value;
                            setCv((prev) => ({
                              ...prev,
                              projects: prev.projects.map((i) => (i.id === p.id ? { ...i, tech: val } : i)),
                            }));
                            markDirty('extras');
                          }}
                          placeholder="Tools / Tech Stack"
                          className={INPUT_CLASS}
                        />
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="text"
                            value={p.period}
                            onChange={(e) => {
                              const val = e.target.value;
                              setCv((prev) => ({
                                ...prev,
                                projects: prev.projects.map((i) => (i.id === p.id ? { ...i, period: val } : i)),
                              }));
                              markDirty('extras');
                            }}
                            placeholder="Year"
                            className={INPUT_CLASS}
                          />
                          <input
                            type="text"
                            value={p.link}
                            onChange={(e) => {
                              const val = e.target.value;
                              setCv((prev) => ({
                                ...prev,
                                projects: prev.projects.map((i) => (i.id === p.id ? { ...i, link: val } : i)),
                              }));
                              markDirty('extras');
                            }}
                            placeholder="Link"
                            className={INPUT_CLASS}
                          />
                        </div>
                      </div>
                      <textarea
                        rows={2}
                        value={p.description}
                        onChange={(e) => {
                          const val = e.target.value;
                          setCv((prev) => ({
                            ...prev,
                            projects: prev.projects.map((i) =>
                              i.id === p.id ? { ...i, description: val } : i
                            ),
                          }));
                          markDirty('extras');
                        }}
                        placeholder="Short impact summary..."
                        className={INPUT_CLASS}
                      />
                    </div>
                  ))}
                </div>
              )}

              {/* Certifications */}
              {extrasSubTab === 'certifications' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={cv.showSections.certifications}
                        onChange={(e) => {
                          setCv((prev) => ({
                            ...prev,
                            showSections: { ...prev.showSections, certifications: e.target.checked },
                          }));
                          markDirty('extras');
                        }}
                      />
                      Include Certifications on CV
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setCv((prev) => ({
                          ...prev,
                          showSections: { ...prev.showSections, certifications: true },
                          certifications: [
                            ...prev.certifications,
                            { id: uid('cert'), name: '', issuer: '', year: '' },
                          ],
                        }));
                        markDirty('extras');
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add Certification
                    </button>
                  </div>
                  {cv.certifications.map((c) => (
                    <div
                      key={c.id}
                      className="grid grid-cols-1 sm:grid-cols-[1.4fr_1fr_0.5fr_auto] gap-2 items-center"
                    >
                      <input
                        type="text"
                        value={c.name}
                        onChange={(e) => {
                          const val = e.target.value;
                          setCv((prev) => ({
                            ...prev,
                            certifications: prev.certifications.map((i) =>
                              i.id === c.id ? { ...i, name: val } : i
                            ),
                          }));
                          markDirty('extras');
                        }}
                        placeholder="Certification Name"
                        className={INPUT_CLASS}
                      />
                      <input
                        type="text"
                        value={c.issuer}
                        onChange={(e) => {
                          const val = e.target.value;
                          setCv((prev) => ({
                            ...prev,
                            certifications: prev.certifications.map((i) =>
                              i.id === c.id ? { ...i, issuer: val } : i
                            ),
                          }));
                          markDirty('extras');
                        }}
                        placeholder="Issuer"
                        className={INPUT_CLASS}
                      />
                      <input
                        type="text"
                        value={c.year}
                        onChange={(e) => {
                          const val = e.target.value;
                          setCv((prev) => ({
                            ...prev,
                            certifications: prev.certifications.map((i) =>
                              i.id === c.id ? { ...i, year: val } : i
                            ),
                          }));
                          markDirty('extras');
                        }}
                        placeholder="Year"
                        className={INPUT_CLASS}
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setCv((prev) => ({
                            ...prev,
                            certifications: prev.certifications.filter((i) => i.id !== c.id),
                          }));
                          markDirty('extras');
                        }}
                        className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Awards */}
              {extrasSubTab === 'awards' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={cv.showSections.awards}
                        onChange={(e) => {
                          setCv((prev) => ({
                            ...prev,
                            showSections: { ...prev.showSections, awards: e.target.checked },
                          }));
                          markDirty('extras');
                        }}
                      />
                      Include Honors &amp; Awards on CV
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setCv((prev) => ({
                          ...prev,
                          showSections: { ...prev.showSections, awards: true },
                          awards: [...prev.awards, { id: uid('awd'), title: '', issuer: '', year: '' }],
                        }));
                        markDirty('extras');
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
                    >
                      <Award className="w-3.5 h-3.5" />
                      Add Award
                    </button>
                  </div>
                  {cv.awards.map((a) => (
                    <div
                      key={a.id}
                      className="grid grid-cols-1 sm:grid-cols-[1.4fr_1fr_0.5fr_auto] gap-2 items-center"
                    >
                      <input
                        type="text"
                        value={a.title}
                        onChange={(e) => {
                          const val = e.target.value;
                          setCv((prev) => ({
                            ...prev,
                            awards: prev.awards.map((i) => (i.id === a.id ? { ...i, title: val } : i)),
                          }));
                          markDirty('extras');
                        }}
                        placeholder="Award Title"
                        className={INPUT_CLASS}
                      />
                      <input
                        type="text"
                        value={a.issuer}
                        onChange={(e) => {
                          const val = e.target.value;
                          setCv((prev) => ({
                            ...prev,
                            awards: prev.awards.map((i) => (i.id === a.id ? { ...i, issuer: val } : i)),
                          }));
                          markDirty('extras');
                        }}
                        placeholder="Organization"
                        className={INPUT_CLASS}
                      />
                      <input
                        type="text"
                        value={a.year}
                        onChange={(e) => {
                          const val = e.target.value;
                          setCv((prev) => ({
                            ...prev,
                            awards: prev.awards.map((i) => (i.id === a.id ? { ...i, year: val } : i)),
                          }));
                          markDirty('extras');
                        }}
                        placeholder="Year"
                        className={INPUT_CLASS}
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setCv((prev) => ({
                            ...prev,
                            awards: prev.awards.filter((i) => i.id !== a.id),
                          }));
                          markDirty('extras');
                        }}
                        className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* References */}
              {extrasSubTab === 'references' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={cv.showSections.references}
                        onChange={(e) => {
                          setCv((prev) => ({
                            ...prev,
                            showSections: { ...prev.showSections, references: e.target.checked },
                          }));
                          markDirty('extras');
                        }}
                      />
                      Include References on CV
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setCv((prev) => ({
                          ...prev,
                          showSections: { ...prev.showSections, references: true },
                          references: [
                            ...prev.references,
                            { id: uid('ref'), name: '', title: '', company: '', contact: '' },
                          ],
                        }));
                        markDirty('extras');
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add Reference
                    </button>
                  </div>
                  {cv.references.map((r) => (
                    <div
                      key={r.id}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 p-3 space-y-2"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={r.name}
                          onChange={(e) => {
                            const val = e.target.value;
                            setCv((prev) => ({
                              ...prev,
                              references: prev.references.map((i) =>
                                i.id === r.id ? { ...i, name: val } : i
                              ),
                            }));
                            markDirty('extras');
                          }}
                          placeholder="Full Name"
                          className={INPUT_CLASS}
                        />
                        <input
                          type="text"
                          value={r.title}
                          onChange={(e) => {
                            const val = e.target.value;
                            setCv((prev) => ({
                              ...prev,
                              references: prev.references.map((i) =>
                                i.id === r.id ? { ...i, title: val } : i
                              ),
                            }));
                            markDirty('extras');
                          }}
                          placeholder="Title"
                          className={INPUT_CLASS}
                        />
                        <input
                          type="text"
                          value={r.company}
                          onChange={(e) => {
                            const val = e.target.value;
                            setCv((prev) => ({
                              ...prev,
                              references: prev.references.map((i) =>
                                i.id === r.id ? { ...i, company: val } : i
                              ),
                            }));
                            markDirty('extras');
                          }}
                          placeholder="Company"
                          className={INPUT_CLASS}
                        />
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            value={r.contact}
                            onChange={(e) => {
                              const val = e.target.value;
                              setCv((prev) => ({
                                ...prev,
                                references: prev.references.map((i) =>
                                  i.id === r.id ? { ...i, contact: val } : i
                                ),
                              }));
                              markDirty('extras');
                            }}
                            placeholder="Email / Phone / Upon request"
                            className={INPUT_CLASS}
                          />
                          <button
                            type="button"
                            onClick={() => {
                              setCv((prev) => ({
                                ...prev,
                                references: prev.references.filter((i) => i.id !== r.id),
                              }));
                              markDirty('extras');
                            }}
                            className="p-2 text-slate-500 hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ── AI BULLET REWRITER & ATS CHECKER (PRO) ───────────────────── */}
          {activeTab === 'ai-ats' && (
            <CvAiAssistantPanel
              cv={cv}
              isPro={isPro}
              onRequestUpgrade={onRequestUpgrade}
              onUpdateSummary={(nextSummary) => {
                setCv((prev) => ({
                  ...prev,
                  personal: { ...prev.personal, summary: nextSummary },
                }));
              }}
              onUpdateExperienceBullets={(expId, nextBullets) => {
                setCv((prev) => ({
                  ...prev,
                  experience: prev.experience.map((e) =>
                    e.id === expId ? { ...e, bullets: nextBullets } : e
                  ),
                }));
              }}
            />
          )}

          {/* ── TAB 7: STRUCTURE & EXPORT ─────────────────────────────────── */}
          {activeTab === 'export' && (
            <div className="space-y-5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Page Setup &amp; Section Order
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Reorder sections, rename headings, tune typography density, and export.
                  </p>
                </div>
                <FieldPreviewButton
                  visible={Boolean(dirtySections.export)}
                  loading={isOpeningModalPreview}
                  onClick={handleOpenFullPreview}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 space-y-2">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Paper Size
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(['a4', 'letter'] as CvPaperSize[]).map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => {
                          setCv((prev) => ({ ...prev, paperSize: sz }));
                          markDirty('export');
                        }}
                        className={`py-2 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                          cv.paperSize === sz
                            ? 'bg-slate-900 dark:bg-blue-600 text-white border-slate-900 dark:border-blue-600'
                            : 'bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        {sz === 'a4' ? 'A4 (210×297)' : 'US Letter'}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 space-y-2">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Typography Density
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['compact', 'standard', 'spacious'] as CvFontScale[]).map((sc) => (
                      <button
                        key={sc}
                        type="button"
                        onClick={() => {
                          setCv((prev) => ({ ...prev, fontScale: sc }));
                          markDirty('export');
                        }}
                        className={`py-2 rounded-lg text-xs font-semibold capitalize border cursor-pointer transition-colors ${
                          cv.fontScale === sc
                            ? 'bg-slate-900 dark:bg-blue-600 text-white border-slate-900 dark:border-blue-600'
                            : 'bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        {sc}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Section Ordering & Heading Titles */}
              <div className="space-y-2">
                <div className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  Sections Visibility, Order &amp; Custom Headings
                </div>
                <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                  {cv.sectionOrder.map((key: CvSectionKey, idx: number) => (
                    <div
                      key={key}
                      className="flex items-center gap-2.5 px-3 py-2 bg-white dark:bg-slate-900"
                    >
                      <input
                        type="checkbox"
                        checked={cv.showSections[key]}
                        onChange={(e) => {
                          setCv((prev) => ({
                            ...prev,
                            showSections: { ...prev.showSections, [key]: e.target.checked },
                          }));
                          markDirty('export');
                        }}
                        className="rounded border-slate-300 cursor-pointer"
                        aria-label={`Toggle ${DEFAULT_SECTION_TITLES[key]}`}
                      />
                      <input
                        type="text"
                        value={cv.sectionTitles[key] || DEFAULT_SECTION_TITLES[key]}
                        onChange={(e) => {
                          const val = e.target.value;
                          setCv((prev) => ({
                            ...prev,
                            sectionTitles: { ...prev.sectionTitles, [key]: val },
                          }));
                          markDirty('export');
                        }}
                        className="flex-1 min-w-0 bg-transparent text-xs font-semibold text-slate-800 dark:text-slate-200 focus:outline-none focus:underline"
                      />
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveSection(idx, -1)}
                          className="p-1 rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 disabled:opacity-30 cursor-pointer"
                          title="Move section up"
                        >
                          <ArrowUp className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === cv.sectionOrder.length - 1}
                          onClick={() => moveSection(idx, 1)}
                          className="p-1 rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 disabled:opacity-30 cursor-pointer"
                          title="Move section down"
                        >
                          <ArrowDown className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Export Actions */}
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={isWorking}
                    onClick={handleExportPdf}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-sm transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {isWorking ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Download className="w-4 h-4" />
                    )}
                    Export High-Res PDF
                  </button>
                  <button
                    type="button"
                    disabled={isWorking}
                    onClick={handleExportDocx}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-900 dark:text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <FileType2 className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                    Export Editable Word (.docx)
                  </button>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    disabled={isWorking}
                    onClick={handleSendToStudio}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
                    Add Cover Page in Studio
                  </button>
                  <button
                    type="button"
                    onClick={handleExportJson}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer"
                  >
                    <FileJson className="w-3.5 h-3.5" />
                    Save Backup (.json)
                  </button>
                  <input
                    ref={jsonInputRef}
                    type="file"
                    accept="application/json,.json"
                    className="hidden"
                    onChange={(e) => {
                      handleImportJson(e.target.files?.[0] || null);
                      e.target.value = '';
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => jsonInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    Restore Backup
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Footer Step Navigation */}
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
            {prevTab ? (
              <button
                type="button"
                onClick={() => setActiveTab(prevTab.id)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                {prevTab.label}
              </button>
            ) : (
              <span />
            )}

            {nextTab ? (
              <button
                type="button"
                onClick={() => setActiveTab(nextTab.id)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
              >
                Next: {nextTab.label}
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="button"
                disabled={isWorking}
                onClick={handleExportPdf}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" />
                Export PDF
              </button>
            )}
          </div>
        </div>

        {/* RIGHT: STICKY LIVE PREVIEW */}
        <div
          className={`${
            showMobilePreview ? 'block' : 'hidden xl:block'
          } xl:sticky xl:top-20 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100/80 dark:bg-slate-900/90 overflow-hidden`}
        >
          <div className="px-3.5 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                {activeTemplate.name}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                {cv.paperSize.toUpperCase()} · Page {previewPageIdx + 1} of {pageCount}
                {isRenderingPreview ? ' · Updating…' : ''}
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {pageCount > 1 && (
                <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden">
                  <button
                    type="button"
                    disabled={previewPageIdx === 0}
                    onClick={() => setPreviewPageIdx((i) => Math.max(0, i - 1))}
                    className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 disabled:opacity-30 cursor-pointer"
                    aria-label="Previous page"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={previewPageIdx >= pageCount - 1}
                    onClick={() => setPreviewPageIdx((i) => Math.min(pageCount - 1, i + 1))}
                    className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 disabled:opacity-30 cursor-pointer"
                    aria-label="Next page"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
              <button
                type="button"
                disabled={isOpeningModalPreview}
                onClick={handleOpenFullPreview}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer whitespace-nowrap"
                title="Open full-size PDF preview"
              >
                {isOpeningModalPreview ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Eye className="w-3.5 h-3.5" />
                )}
                Preview
              </button>
              <button
                type="button"
                disabled={isWorking}
                onClick={handleExportPdf}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                PDF
              </button>
            </div>
          </div>

          <div className="p-3 sm:p-4 flex justify-center">
            <div className="w-full max-w-[460px] rounded-lg overflow-hidden shadow-md border border-slate-200 dark:border-slate-700 bg-white">
              {pageDataUrls[previewPageIdx] ? (
                <img
                  src={pageDataUrls[previewPageIdx]}
                  alt={`CV preview page ${previewPageIdx + 1}`}
                  className="w-full h-auto block"
                />
              ) : (
                <div className="aspect-[595/842] w-full flex items-center justify-center text-xs text-slate-400">
                  <Loader2 className="w-5 h-5 animate-spin mr-2" />
                  Rendering CV preview...
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
