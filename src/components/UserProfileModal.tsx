import React, { useEffect, useMemo, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  User as UserIcon,
  CreditCard,
  PenTool,
  Bookmark,
  X,
  Save,
  Upload,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ShieldCheck,
  Download,
  Plus,
  Copy,
  Check,
  LogOut,
  Camera,
  RotateCcw,
  Layout,
  Building2,
  Stamp,
  ArrowUpRight,
  HardDrive,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useAccessibleModal } from '../hooks/useAccessibleModal';
import {
  BrandKitPreset,
  CustomStampPreset,
  LetterheadPresetRecord,
  UserBiodataPreset,
  UserProfileData,
} from '../types';
import { compressDocumentImageDataUrl } from '../firebase';
import { generateProfileIdCardBlob } from '../services/profileCardService';
import { renderCustomTextStampDataUrl } from '../utils/stampRenderer';

interface UserProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: User | null;
  hasDriveAccess?: boolean;
  isLoggingIn: boolean;
  onLogin: () => void;
  onConnectDrive?: () => void;
  onLogout: () => void;
  profile: UserProfileData | null;
  isLoading: boolean;
  onSaveProfile: (next: UserProfileData) => Promise<void>;
  onApplyToCoverStudio: (opts: {
    preparedBy?: string;
    organization?: string;
    documentId?: string;
    summary?: string;
    title?: string;
    subtitle?: string;
    signatureUrl?: string;
    signatureLabel?: string;
  }) => void;
  brandKits?: BrandKitPreset[];
  onApplyBrandKit?: (kit: BrandKitPreset) => void;
  onDeleteBrandKit?: (id: string) => void;
  letterheadPresets?: LetterheadPresetRecord[];
  onOpenLetterheadPreset?: (preset: LetterheadPresetRecord) => void;
  onDeleteLetterheadPreset?: (id: string) => Promise<void> | void;
  stampPresets?: CustomStampPreset[];
  onApplyStampPreset?: (preset: CustomStampPreset) => void;
  onDeleteStampPreset?: (id: string) => Promise<void> | void;
}

type ProfileTab = 'biodata' | 'presets' | 'documents' | 'signature';

const FIELD_INPUT_CLASS =
  'w-full px-3 py-2 rounded-lg bg-zinc-50/70 dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-950 dark:text-white placeholder:text-zinc-400 focus:border-zinc-950 dark:focus:border-white focus:bg-white dark:focus:bg-zinc-950 focus:outline-none transition-colors';

export const UserProfileModal: React.FC<UserProfileModalProps> = ({
  isOpen,
  onClose,
  user,
  hasDriveAccess = false,
  isLoggingIn,
  onLogin,
  onConnectDrive,
  onLogout,
  profile,
  isLoading,
  onSaveProfile,
  onApplyToCoverStudio,
  brandKits = [],
  onApplyBrandKit,
  onDeleteBrandKit,
  letterheadPresets = [],
  onOpenLetterheadPreset,
  onDeleteLetterheadPreset,
  stampPresets = [],
  onApplyStampPreset,
  onDeleteStampPreset,
}) => {
  const dialogRef = useAccessibleModal(isOpen, onClose);
  const [activeTab, setActiveTab] = useState<ProfileTab>('biodata');
  const [draft, setDraft] = useState<UserProfileData | null>(profile);
  const [isSaving, setIsSaving] = useState(false);
  const [isGeneratingCard, setIsGeneratingCard] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedSummary, setCopiedSummary] = useState(false);

  // Preset creation form
  const [newPresetName, setNewPresetName] = useState('');
  const [newPresetTitle, setNewPresetTitle] = useState('');
  const [newPresetSubtitle, setNewPresetSubtitle] = useState('');

  // Signature Canvas Studio
  const sigCanvasRef = useRef<HTMLCanvasElement>(null);
  const isDrawingRef = useRef(false);
  const [sigInkColor, setSigInkColor] = useState('#0f172a');
  const [sigLineWidth, setSigLineWidth] = useState(2.6);
  const [hasCanvasStrokes, setHasCanvasStrokes] = useState(false);

  const avatarInputRef = useRef<HTMLInputElement>(null);
  const idFrontInputRef = useRef<HTMLInputElement>(null);
  const idBackInputRef = useRef<HTMLInputElement>(null);
  const passportInputRef = useRef<HTMLInputElement>(null);
  const sigUploadRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setDraft(profile);
  }, [profile]);

  useEffect(() => {
    if (!isOpen) return;
    setStatusMsg(null);
    setErrorMsg(null);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || activeTab !== 'signature') return;
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = sigInkColor;
    ctx.lineWidth = sigLineWidth;
  }, [isOpen, activeTab, sigInkColor, sigLineWidth]);

  const totalPresetCount =
    brandKits.length +
    letterheadPresets.length +
    stampPresets.length +
    (draft?.presets?.length || 0);

  const profileCompletionPct = useMemo(() => {
    if (!draft) return 0;
    const checks = [
      Boolean(draft.fullName?.trim()),
      Boolean(draft.fatherName?.trim()),
      Boolean(draft.contactNumber?.trim()),
      Boolean(draft.email?.trim()),
      Boolean(draft.organization?.trim()),
      Boolean(draft.designation?.trim()),
      Boolean(draft.address?.trim()),
      Boolean(draft.signatureUrl),
    ];
    return Math.round((checks.filter(Boolean).length / checks.length) * 100);
  }, [draft]);

  const uploadedDocsCount = useMemo(() => {
    if (!draft) return 0;
    return [draft.nationalIdFrontUrl, draft.nationalIdBackUrl, draft.passportImageUrl].filter(Boolean).length;
  }, [draft]);

  if (!isOpen) return null;

  const updateField = <K extends keyof UserProfileData>(key: K, val: UserProfileData[K]) => {
    setDraft((prev) => (prev ? { ...prev, [key]: val } : prev));
  };

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = sigCanvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const clearCanvasPad = () => {
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx?.clearRect(0, 0, canvas.width, canvas.height);
    setHasCanvasStrokes(false);
  };

  const persistDraft = async (nextDraft: UserProfileData, customSuccess?: string) => {
    setIsSaving(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      await onSaveProfile(nextDraft);
      setStatusMsg(customSuccess || 'Profile saved & synced.');
      setTimeout(() => setStatusMsg(null), 3500);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not save profile changes.');
    } finally {
      setIsSaving(false);
    }
  };

  const applyDrawnSignatureToDraft = async () => {
    const canvas = sigCanvasRef.current;
    if (!canvas || !hasCanvasStrokes || !draft) return;
    const raw = canvas.toDataURL('image/png');
    const compressed = await compressDocumentImageDataUrl(raw, {
      maxDim: 680,
      preservePngTransparency: true,
      maxLength: 145_000,
    });
    const nextDraft = { ...draft, signatureUrl: compressed };
    setDraft(nextDraft);
    await persistDraft(nextDraft, 'Signature saved to your cloud profile.');
    clearCanvasPad();
  };

  const handleSaveCurrentDraft = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!draft) return;
    await persistDraft(draft);
  };

  const handleUploadIdOrPassport = async (
    file: File,
    field: 'nationalIdFrontUrl' | 'nationalIdBackUrl' | 'passportImageUrl'
  ) => {
    if (!draft) return;
    setErrorMsg(null);
    try {
      const compressed = await compressDocumentImageDataUrl(file, {
        maxDim: 1080,
        quality: 0.78,
        preservePngTransparency: false,
        maxLength: 235_000,
      });
      const next = { ...draft, [field]: compressed };
      setDraft(next);
      await persistDraft(next, 'Document image saved to your private vault.');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to process selected image.');
    }
  };

  const handleUploadSignatureImage = async (file: File) => {
    if (!draft) return;
    setErrorMsg(null);
    try {
      const compressed = await compressDocumentImageDataUrl(file, {
        maxDim: 680,
        preservePngTransparency: true,
        maxLength: 145_000,
      });
      const next = { ...draft, signatureUrl: compressed };
      setDraft(next);
      await persistDraft(next, 'Signature image saved to your profile.');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to upload signature image.');
    }
  };

  const activeAvatarSrc = draft?.avatarUrl || user?.photoURL || '';

  const handleUploadAvatar = async (file: File) => {
    if (!draft) return;
    setErrorMsg(null);
    try {
      const compressed = await compressDocumentImageDataUrl(file, {
        maxDim: 512,
        quality: 0.85,
        preservePngTransparency: false,
        maxLength: 185_000,
      });
      const next = { ...draft, avatarUrl: compressed };
      setDraft(next);
      await persistDraft(next, 'Profile photo updated.');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to update profile photo.');
    }
  };

  const handleResetAvatarToGoogle = async () => {
    if (!draft) return;
    const next = { ...draft, avatarUrl: undefined };
    setDraft(next);
    await persistDraft(next, 'Reverted to Google account picture.');
  };

  const handleDownloadIdCard = async () => {
    if (!draft || isGeneratingCard) return;
    setIsGeneratingCard(true);
    setErrorMsg(null);
    try {
      const { blob, fileName } = await generateProfileIdCardBlob({
        profile: draft,
        photoUrl: activeAvatarSrc,
        googleDisplayName: user?.displayName,
        googleEmail: user?.email,
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1200);
      setStatusMsg('Profile ID card downloaded.');
      setTimeout(() => setStatusMsg(null), 3500);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not generate profile ID card.');
    } finally {
      setIsGeneratingCard(false);
    }
  };

  const handleSaveNewPreset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    const presetName = newPresetName.trim() || draft.organization || 'Official Preset';
    const nextPreset: UserBiodataPreset = {
      id: `preset_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: presetName.slice(0, 80),
      fullName: draft.fullName,
      fatherName: draft.fatherName,
      contactNumber: draft.contactNumber,
      email: draft.email || user?.email || '',
      organization: draft.organization,
      designation: draft.designation,
      nationalIdNumber: draft.nationalIdNumber,
      passportNumber: draft.passportNumber,
      address: draft.address,
      notes: draft.bioNotes,
      coverTitle: newPresetTitle.trim(),
      coverSubtitle: newPresetSubtitle.trim(),
      updatedAt: Date.now(),
    };
    const nextDraft: UserProfileData = {
      ...draft,
      presets: [nextPreset, ...(draft.presets || [])].slice(0, 20),
    };
    setDraft(nextDraft);
    setNewPresetName('');
    setNewPresetTitle('');
    setNewPresetSubtitle('');
    await persistDraft(nextDraft, `Saved preset "${nextPreset.name}".`);
  };

  const handleDeletePreset = async (id: string) => {
    if (!draft) return;
    const nextDraft: UserProfileData = {
      ...draft,
      presets: (draft.presets || []).filter((p) => p.id !== id),
    };
    setDraft(nextDraft);
    await persistDraft(nextDraft, 'Preset removed.');
  };

  const buildBiodataSummaryText = (source: {
    fullName?: string;
    fatherName?: string;
    contactNumber?: string;
    email?: string;
    nationalIdNumber?: string;
    passportNumber?: string;
    designation?: string;
    address?: string;
    notes?: string;
  }) => {
    const lines: string[] = [];
    if (source.fullName) lines.push(`• Name: ${source.fullName}`);
    if (source.fatherName) lines.push(`• Father's Name: ${source.fatherName}`);
    if (source.designation) lines.push(`• Designation: ${source.designation}`);
    if (source.contactNumber) lines.push(`• Contact: ${source.contactNumber}`);
    if (source.email) lines.push(`• Email: ${source.email}`);
    if (source.nationalIdNumber) lines.push(`• National ID: ${source.nationalIdNumber}`);
    if (source.passportNumber) lines.push(`• Passport No: ${source.passportNumber}`);
    if (source.address) lines.push(`• Address: ${source.address}`);
    if (source.notes) lines.push(`\n${source.notes}`);
    return lines.join('\n');
  };

  const handleCopyBiodata = async () => {
    if (!draft) return;
    const txt = buildBiodataSummaryText(draft);
    if (!txt) return;
    try {
      await navigator.clipboard.writeText(txt);
      setCopiedSummary(true);
      setTimeout(() => setCopiedSummary(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const renderSavedWorkspacePresetsSections = () => (
    <div className="space-y-6">
      {/* 1. COVER PAGE PRESETS */}
      <section className="space-y-2">
        <div className="flex items-center justify-between">
          <h4 className="text-[10px] font-mono uppercase tracking-[0.16em] text-zinc-400 dark:text-zinc-500 font-semibold flex items-center gap-1.5">
            <Layout className="w-3 h-3" />
            <span>Cover Page Presets</span>
          </h4>
          <span className="text-[11px] font-mono text-zinc-400 tabular-nums">
            {brandKits.length}
          </span>
        </div>

        {brandKits.length === 0 ? (
          <p className="py-3 text-xs text-zinc-500 dark:text-zinc-400 border-t border-zinc-200/70 dark:border-zinc-800/70">
            No cover presets saved yet.
          </p>
        ) : (
          <div className="divide-y divide-zinc-200/70 dark:divide-zinc-800/70 border-t border-b border-zinc-200/70 dark:border-zinc-800/70">
            {brandKits.map((kit) => (
              <div
                key={kit.id}
                className="py-2.5 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div className="w-7 h-7 rounded-md border border-zinc-200 dark:border-zinc-700 overflow-hidden flex flex-col shrink-0">
                    <span className="flex-1 w-full" style={{ backgroundColor: kit.primaryColor }} />
                    <span className="h-2 w-full" style={{ backgroundColor: kit.accentColor }} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-zinc-900 dark:text-white truncate">
                      {kit.name}
                    </p>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                      {[kit.organization || 'Cover', kit.font, kit.themeId].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {onApplyBrandKit && (
                    <button
                      type="button"
                      onClick={() => {
                        onApplyBrandKit(kit);
                        onClose();
                      }}
                      className="px-2.5 py-1 rounded-md border border-zinc-200 dark:border-zinc-700 hover:border-zinc-900 dark:hover:border-white text-[11px] font-medium text-zinc-900 dark:text-white inline-flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <span>Apply</span>
                      <ArrowUpRight className="w-3 h-3" />
                    </button>
                  )}
                  {onDeleteBrandKit && (
                    <button
                      type="button"
                      onClick={() => onDeleteBrandKit(kit.id)}
                      title="Delete cover preset"
                      className="p-1.5 rounded-md text-zinc-400 hover:text-red-500 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 2. COMPANY LETTERHEAD PRESETS */}
      <section className="space-y-2">
        <div className="flex items-center justify-between">
          <h4 className="text-[10px] font-mono uppercase tracking-[0.16em] text-zinc-400 dark:text-zinc-500 font-semibold flex items-center gap-1.5">
            <Building2 className="w-3 h-3" />
            <span>Company Letterheads</span>
          </h4>
          <span className="text-[11px] font-mono text-zinc-400 tabular-nums">
            {letterheadPresets.length}
          </span>
        </div>

        {letterheadPresets.length === 0 ? (
          <p className="py-3 text-xs text-zinc-500 dark:text-zinc-400 border-t border-zinc-200/70 dark:border-zinc-800/70">
            No letterhead presets saved yet.
          </p>
        ) : (
          <div className="divide-y divide-zinc-200/70 dark:divide-zinc-800/70 border-t border-b border-zinc-200/70 dark:border-zinc-800/70">
            {letterheadPresets.map((lp) => (
              <div
                key={lp.id}
                className="py-2.5 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div className="w-7 h-7 rounded-md border border-zinc-200 dark:border-zinc-700 bg-white overflow-hidden flex flex-col justify-between p-1 shrink-0">
                    <span className="h-1 w-full rounded-[1px]" style={{ backgroundColor: lp.primaryColor }} />
                    <span className="h-0.5 w-3/4 rounded-[1px]" style={{ backgroundColor: lp.accentColor }} />
                    <span className="h-0.5 w-1/2 rounded-[1px] bg-zinc-300" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-zinc-900 dark:text-white truncate">
                      {lp.name}
                    </p>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                      {[lp.companyName || lp.templateId, lp.paperSize.toUpperCase(), lp.email].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {onOpenLetterheadPreset && (
                    <button
                      type="button"
                      onClick={() => {
                        onOpenLetterheadPreset(lp);
                        onClose();
                      }}
                      className="px-2.5 py-1 rounded-md border border-zinc-200 dark:border-zinc-700 hover:border-zinc-900 dark:hover:border-white text-[11px] font-medium text-zinc-900 dark:text-white inline-flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <span>Open</span>
                      <ArrowUpRight className="w-3 h-3" />
                    </button>
                  )}
                  {onDeleteLetterheadPreset && (
                    <button
                      type="button"
                      onClick={() => void onDeleteLetterheadPreset(lp.id)}
                      title="Delete letterhead preset"
                      className="p-1.5 rounded-md text-zinc-400 hover:text-red-500 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 3. CUSTOM PDF STAMP PRESETS */}
      <section className="space-y-2">
        <div className="flex items-center justify-between">
          <h4 className="text-[10px] font-mono uppercase tracking-[0.16em] text-zinc-400 dark:text-zinc-500 font-semibold flex items-center gap-1.5">
            <Stamp className="w-3 h-3" />
            <span>Custom Stamps</span>
          </h4>
          <span className="text-[11px] font-mono text-zinc-400 tabular-nums">
            {stampPresets.length}
          </span>
        </div>

        {stampPresets.length === 0 ? (
          <p className="py-3 text-xs text-zinc-500 dark:text-zinc-400 border-t border-zinc-200/70 dark:border-zinc-800/70">
            No custom stamps saved yet.
          </p>
        ) : (
          <div className="divide-y divide-zinc-200/70 dark:divide-zinc-800/70 border-t border-b border-zinc-200/70 dark:border-zinc-800/70">
            {stampPresets.map((st) => {
              const thumb =
                st.kind === 'image'
                  ? st.imageUrl || ''
                  : renderCustomTextStampDataUrl(
                      { text: st.text, subtext: st.subtext, shape: st.shape, color: st.color },
                      180
                    );
              return (
                <div
                  key={st.id}
                  className="py-2.5 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div className="w-8 h-7 rounded-md border border-zinc-200 bg-white flex items-center justify-center p-0.5 shrink-0 overflow-hidden">
                      {thumb ? (
                        <img src={thumb} alt={st.name} className="max-w-full max-h-full object-contain" />
                      ) : (
                        <Stamp className="w-3 h-3 text-zinc-400" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-zinc-900 dark:text-white truncate">
                        {st.name}
                      </p>
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                        {st.kind === 'image' ? 'Image' : 'Text'} · {st.pageScope} · {st.position}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {onApplyStampPreset && (
                      <button
                        type="button"
                        onClick={() => {
                          onApplyStampPreset(st);
                          onClose();
                        }}
                        className="px-2.5 py-1 rounded-md border border-zinc-200 dark:border-zinc-700 hover:border-zinc-900 dark:hover:border-white text-[11px] font-medium text-zinc-900 dark:text-white inline-flex items-center gap-1 cursor-pointer transition-colors"
                      >
                        <span>Stamp</span>
                        <ArrowUpRight className="w-3 h-3" />
                      </button>
                    )}
                    {onDeleteStampPreset && (
                      <button
                        type="button"
                        onClick={() => void onDeleteStampPreset(st.id)}
                        title="Delete stamp preset"
                        className="p-1.5 rounded-md text-zinc-400 hover:text-red-500 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          ref={dialogRef}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
          className="no-print fixed inset-x-0 top-14 sm:top-16 bottom-0 z-50 bg-black/40 backdrop-blur-[2px] flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-labelledby="profile-modal-title"
        >
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 34, stiffness: 360 }}
            className="w-full max-w-md sm:max-w-lg lg:max-w-[540px] h-full bg-white dark:bg-zinc-950 border-l border-zinc-200/80 dark:border-zinc-800/90 overflow-hidden flex flex-col"
          >
            {/* Minimal Flat Identity Header */}
            <div className="px-6 pt-5 pb-4 border-b border-zinc-200/80 dark:border-zinc-800/80 shrink-0 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  {user ? (
                    activeAvatarSrc ? (
                      <img
                        src={activeAvatarSrc}
                        alt={draft?.fullName || user.displayName || 'Profile'}
                        referrerPolicy="no-referrer"
                        className="w-11 h-11 rounded-full object-cover border border-zinc-200 dark:border-zinc-700 shrink-0"
                      />
                    ) : (
                      <div className="w-11 h-11 rounded-full bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 flex items-center justify-center font-semibold text-base shrink-0">
                        {(draft?.fullName || user.displayName || user.email || 'U').charAt(0).toUpperCase()}
                      </div>
                    )
                  ) : (
                    <div className="w-11 h-11 rounded-full bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300 flex items-center justify-center shrink-0">
                      <UserIcon className="w-4 h-4" />
                    </div>
                  )}

                  <div className="min-w-0">
                    <h2
                      id="profile-modal-title"
                      className="font-display text-base font-semibold text-zinc-950 dark:text-white tracking-tight truncate"
                    >
                      {user
                        ? draft?.fullName || user.displayName || 'Account'
                        : 'Profile & Vault'}
                    </h2>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                      {user
                        ? `${user.email}${draft?.designation ? ` · ${draft.designation}` : ''}`
                        : 'Sign in with Google to sync biodata, IDs & presets'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {user && (
                    <button
                      type="button"
                      onClick={() => {
                        onLogout();
                        onClose();
                      }}
                      title="Sign out of Google account"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 text-[11px] font-medium text-zinc-600 dark:text-zinc-300 hover:text-red-600 hover:border-red-300 dark:hover:border-red-800 transition-colors cursor-pointer"
                    >
                      <LogOut className="w-3 h-3" />
                      <span className="hidden sm:inline">Sign out</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Close profile dialog"
                    className="p-2 rounded-lg text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Clean 4-Metric Hairline Strip */}
              <div className="grid grid-cols-4 divide-x divide-zinc-200/70 dark:divide-zinc-800/70 border border-zinc-200/80 dark:border-zinc-800 rounded-xl overflow-hidden">
                <div className="px-2.5 py-2 text-center">
                  <p className="text-[10px] font-mono uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
                    Profile
                  </p>
                  <p className="text-xs font-mono font-semibold text-zinc-900 dark:text-white tabular-nums mt-0.5">
                    {user ? `${profileCompletionPct}%` : 'Guest'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('presets')}
                  className="px-2.5 py-2 text-center hover:bg-zinc-50 dark:hover:bg-zinc-900/60 transition-colors cursor-pointer"
                >
                  <p className="text-[10px] font-mono uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
                    Presets
                  </p>
                  <p className="text-xs font-mono font-semibold text-zinc-900 dark:text-white tabular-nums mt-0.5">
                    {totalPresetCount}
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => user && setActiveTab('documents')}
                  className="px-2.5 py-2 text-center hover:bg-zinc-50 dark:hover:bg-zinc-900/60 transition-colors cursor-pointer"
                >
                  <p className="text-[10px] font-mono uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
                    IDs
                  </p>
                  <p className="text-xs font-mono font-semibold text-zinc-900 dark:text-white tabular-nums mt-0.5">
                    {user ? `${uploadedDocsCount}/3` : 'Locked'}
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => user && setActiveTab('signature')}
                  className="px-2.5 py-2 text-center hover:bg-zinc-50 dark:hover:bg-zinc-900/60 transition-colors cursor-pointer"
                >
                  <p className="text-[10px] font-mono uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
                    Sign
                  </p>
                  <p className="text-xs font-mono font-semibold text-zinc-900 dark:text-white mt-0.5">
                    {user ? (draft?.signatureUrl ? 'Ready' : 'Empty') : 'Locked'}
                  </p>
                </button>
              </div>

              {user && (
                <div className="flex items-center justify-between gap-3 text-[11px]">
                  <div className="flex-1 h-[2px] rounded-full bg-zinc-100 dark:bg-zinc-900 overflow-hidden">
                    <div
                      className="h-full bg-zinc-950 dark:bg-white transition-all duration-300"
                      style={{ width: `${Math.min(100, Math.max(4, profileCompletionPct))}%` }}
                    />
                  </div>
                  {hasDriveAccess ? (
                    <span className="inline-flex items-center gap-1 text-zinc-500 dark:text-zinc-400 shrink-0">
                      <HardDrive className="w-3 h-3" />
                      <span>Drive connected</span>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onConnectDrive?.()}
                      disabled={isLoggingIn || !onConnectDrive}
                      className="inline-flex items-center gap-1 text-zinc-700 dark:text-zinc-300 hover:underline font-medium cursor-pointer disabled:opacity-50 shrink-0"
                    >
                      <HardDrive className="w-3 h-3" />
                      <span>Connect Drive</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Guest Mode vs Signed-in Mode */}
            {!user ? (
              <div className="flex-1 overflow-y-auto px-6 py-6 space-y-7">
                <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <h3 className="text-sm font-semibold text-zinc-950 dark:text-white">
                      Sign in for Cloud Vault
                    </h3>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
                      Sync biodata, national IDs, signature, and workspace presets securely across devices.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onLogin}
                    disabled={isLoggingIn}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2 min-h-[40px] rounded-lg bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 font-medium text-xs hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-50 shrink-0"
                  >
                    {isLoggingIn ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <UserIcon className="w-3.5 h-3.5" />}
                    <span>{isLoggingIn ? 'Signing in...' : 'Sign in with Google'}</span>
                  </button>
                </div>

                {renderSavedWorkspacePresetsSections()}
              </div>
            ) : isLoading || !draft ? (
              <div className="flex-1 p-10 flex flex-col items-center justify-center gap-2.5 text-xs text-zinc-500 dark:text-zinc-400">
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>Loading vault...</span>
              </div>
            ) : (
              <>
                {/* Minimal Underline Tab Bar */}
                <div className="px-6 border-b border-zinc-200/80 dark:border-zinc-800/80 shrink-0">
                  <div
                    role="tablist"
                    aria-label="Profile sections"
                    className="flex items-center gap-5 overflow-x-auto no-scrollbar"
                  >
                    {[
                      { id: 'biodata' as ProfileTab, label: 'Biodata', icon: UserIcon },
                      { id: 'presets' as ProfileTab, label: `Presets (${totalPresetCount})`, icon: Bookmark },
                      { id: 'documents' as ProfileTab, label: `IDs (${uploadedDocsCount})`, icon: CreditCard },
                      { id: 'signature' as ProfileTab, label: 'Signature', icon: PenTool },
                    ].map((t) => {
                      const Icon = t.icon;
                      const active = activeTab === t.id;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => setActiveTab(t.id)}
                          className={`relative py-3 inline-flex items-center gap-1.5 text-xs whitespace-nowrap cursor-pointer transition-colors ${
                            active
                              ? 'font-semibold text-zinc-950 dark:text-white'
                              : 'font-medium text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5 shrink-0" />
                          <span>{t.label}</span>
                          {active && (
                            <span
                              aria-hidden="true"
                              className="absolute inset-x-0 bottom-0 h-[2px] bg-zinc-950 dark:bg-white rounded-full"
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Tab Body */}
                <div className="flex-1 overflow-y-auto px-6 py-6 space-y-5">
                  {statusMsg && (
                    <div className="px-3.5 py-2.5 rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/30 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span>{statusMsg}</span>
                    </div>
                  )}

                  {errorMsg && (
                    <div className="px-3.5 py-2.5 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/30 text-xs text-red-700 dark:text-red-300 flex items-center gap-2">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{errorMsg}</span>
                    </div>
                  )}

                  {/* TAB 1: BIODATA */}
                  {activeTab === 'biodata' && (
                    <form onSubmit={handleSaveCurrentDraft} className="space-y-5">
                      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-zinc-200/70 dark:border-zinc-800/70">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="relative shrink-0">
                            {activeAvatarSrc ? (
                              <img
                                src={activeAvatarSrc}
                                alt={draft.fullName || user.displayName || 'Profile Photo'}
                                referrerPolicy="no-referrer"
                                className="w-11 h-11 rounded-full object-cover border border-zinc-200 dark:border-zinc-700"
                              />
                            ) : (
                              <div className="w-11 h-11 rounded-full bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex items-center justify-center font-semibold text-sm text-zinc-800 dark:text-zinc-200">
                                {(draft.fullName || user.displayName || user.email || 'U').charAt(0).toUpperCase()}
                              </div>
                            )}
                          </div>

                          <div className="min-w-0">
                            <p className="text-xs font-medium text-zinc-900 dark:text-white">
                              Profile Photo
                            </p>
                            <div className="flex flex-wrap items-center gap-2 mt-1">
                              <input
                                ref={avatarInputRef}
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={(e) => {
                                  const f = e.target.files?.[0];
                                  if (f) void handleUploadAvatar(f);
                                  e.target.value = '';
                                }}
                              />
                              <button
                                type="button"
                                onClick={() => avatarInputRef.current?.click()}
                                className="inline-flex items-center gap-1 text-[11px] font-medium text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white underline-offset-2 hover:underline cursor-pointer"
                              >
                                <Camera className="w-3 h-3" />
                                <span>Change</span>
                              </button>
                              {draft.avatarUrl && user?.photoURL && (
                                <button
                                  type="button"
                                  onClick={() => void handleResetAvatarToGoogle()}
                                  className="inline-flex items-center gap-1 text-[11px] font-medium text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
                                >
                                  <RotateCcw className="w-3 h-3" />
                                  <span>Reset</span>
                                </button>
                              )}
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => void handleDownloadIdCard()}
                          disabled={isGeneratingCard}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 hover:border-zinc-400 text-xs font-medium text-zinc-800 dark:text-zinc-200 cursor-pointer disabled:opacity-50 shrink-0 transition-colors"
                        >
                          {isGeneratingCard ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CreditCard className="w-3.5 h-3.5" />}
                          <span>Download ID Card</span>
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
                        <div>
                          <label className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                            Full Name
                          </label>
                          <input
                            type="text"
                            value={draft.fullName}
                            onChange={(e) => updateField('fullName', e.target.value)}
                            placeholder="e.g. Muhammad Ali Khan"
                            className={FIELD_INPUT_CLASS}
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                            Father&apos;s Name
                          </label>
                          <input
                            type="text"
                            value={draft.fatherName}
                            onChange={(e) => updateField('fatherName', e.target.value)}
                            placeholder="Father's full name"
                            className={FIELD_INPUT_CLASS}
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                            Contact Number
                          </label>
                          <input
                            type="tel"
                            value={draft.contactNumber}
                            onChange={(e) => updateField('contactNumber', e.target.value)}
                            placeholder="+92 300 1234567"
                            className={`${FIELD_INPUT_CLASS} font-mono`}
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                            Email Address
                          </label>
                          <input
                            type="email"
                            value={draft.email}
                            onChange={(e) => updateField('email', e.target.value)}
                            placeholder="name@example.com"
                            className={FIELD_INPUT_CLASS}
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                            National ID / CNIC (Optional)
                          </label>
                          <input
                            type="text"
                            value={draft.nationalIdNumber}
                            onChange={(e) => updateField('nationalIdNumber', e.target.value)}
                            placeholder="42101-1234567-1"
                            className={`${FIELD_INPUT_CLASS} font-mono`}
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                            Passport Number (Optional)
                          </label>
                          <input
                            type="text"
                            value={draft.passportNumber}
                            onChange={(e) => updateField('passportNumber', e.target.value)}
                            placeholder="AB1234567"
                            className={`${FIELD_INPUT_CLASS} font-mono`}
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                            Organization / Institution
                          </label>
                          <input
                            type="text"
                            value={draft.organization}
                            onChange={(e) => updateField('organization', e.target.value)}
                            placeholder="Company, University, or Department"
                            className={FIELD_INPUT_CLASS}
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                            Designation / Role
                          </label>
                          <input
                            type="text"
                            value={draft.designation}
                            onChange={(e) => updateField('designation', e.target.value)}
                            placeholder="Senior Engineer"
                            className={FIELD_INPUT_CLASS}
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                            Date of Birth (Optional)
                          </label>
                          <input
                            type="text"
                            value={draft.dateOfBirth}
                            onChange={(e) => updateField('dateOfBirth', e.target.value)}
                            placeholder="DD MMM YYYY"
                            className={FIELD_INPUT_CLASS}
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                            Address
                          </label>
                          <input
                            type="text"
                            value={draft.address}
                            onChange={(e) => updateField('address', e.target.value)}
                            placeholder="Street, City, Country"
                            className={FIELD_INPUT_CLASS}
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                          Summary Notes
                        </label>
                        <textarea
                          rows={3}
                          value={draft.bioNotes}
                          onChange={(e) => updateField('bioNotes', e.target.value)}
                          placeholder="Qualifications, registration numbers, or default notes..."
                          className={FIELD_INPUT_CLASS}
                        />
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-4 border-t border-zinc-200/80 dark:border-zinc-800/80">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              onApplyToCoverStudio({
                                preparedBy: draft.fullName,
                                organization: draft.organization,
                                documentId: draft.nationalIdNumber || draft.passportNumber || undefined,
                                summary: buildBiodataSummaryText(draft),
                                signatureUrl: draft.signatureUrl,
                                signatureLabel: draft.fullName,
                              });
                              onClose();
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 hover:border-zinc-400 text-xs font-medium text-zinc-800 dark:text-zinc-200 cursor-pointer transition-colors"
                          >
                            <ArrowUpRight className="w-3.5 h-3.5" />
                            <span>Insert into Studio</span>
                          </button>

                          <button
                            type="button"
                            onClick={handleCopyBiodata}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 hover:border-zinc-400 text-xs font-medium text-zinc-600 dark:text-zinc-300 cursor-pointer transition-colors"
                          >
                            {copiedSummary ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                            <span>{copiedSummary ? 'Copied' : 'Copy'}</span>
                          </button>
                        </div>

                        <button
                          type="submit"
                          disabled={isSaving}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 font-medium text-xs cursor-pointer hover:opacity-90 transition-opacity disabled:opacity-50"
                        >
                          {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                          <span>{isSaving ? 'Saving...' : 'Save Profile'}</span>
                        </button>
                      </div>
                    </form>
                  )}

                  {/* TAB 2: PRESETS */}
                  {activeTab === 'presets' && (
                    <div className="space-y-6">
                      {renderSavedWorkspacePresetsSections()}

                      <section className="space-y-3">
                        <div className="flex items-center justify-between">
                          <h4 className="text-[10px] font-mono uppercase tracking-[0.16em] text-zinc-400 dark:text-zinc-500 font-semibold flex items-center gap-1.5">
                            <UserIcon className="w-3 h-3" />
                            <span>Biodata Snapshots</span>
                          </h4>
                          <span className="text-[11px] font-mono text-zinc-400 tabular-nums">
                            {(draft.presets || []).length}
                          </span>
                        </div>

                        <form
                          onSubmit={handleSaveNewPreset}
                          className="p-3.5 rounded-xl border border-zinc-200 dark:border-zinc-800 space-y-2.5 text-xs"
                        >
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                            <input
                              type="text"
                              value={newPresetName}
                              onChange={(e) => setNewPresetName(e.target.value)}
                              placeholder="Label (e.g. Visa Dossier)"
                              className={FIELD_INPUT_CLASS}
                            />
                            <input
                              type="text"
                              value={newPresetTitle}
                              onChange={(e) => setNewPresetTitle(e.target.value)}
                              placeholder="Cover title (optional)"
                              className={FIELD_INPUT_CLASS}
                            />
                            <input
                              type="text"
                              value={newPresetSubtitle}
                              onChange={(e) => setNewPresetSubtitle(e.target.value)}
                              placeholder="Subtitle (optional)"
                              className={FIELD_INPUT_CLASS}
                            />
                          </div>
                          <div className="flex justify-end">
                            <button
                              type="submit"
                              disabled={isSaving}
                              className="px-3 py-1.5 rounded-lg bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 font-medium text-[11px] cursor-pointer inline-flex items-center gap-1 hover:opacity-90"
                            >
                              <Plus className="w-3 h-3" />
                              <span>Save Snapshot</span>
                            </button>
                          </div>
                        </form>

                        {(draft.presets || []).length === 0 ? (
                          <p className="py-3 text-xs text-zinc-500 dark:text-zinc-400 border-t border-zinc-200/70 dark:border-zinc-800/70">
                            No saved biodata snapshots yet.
                          </p>
                        ) : (
                          <div className="divide-y divide-zinc-200/70 dark:divide-zinc-800/70 border-t border-b border-zinc-200/70 dark:border-zinc-800/70">
                            {draft.presets.map((p) => (
                              <div
                                key={p.id}
                                className="py-2.5 flex items-center justify-between gap-3"
                              >
                                <div className="min-w-0 flex-1">
                                  <h5 className="text-xs font-medium text-zinc-900 dark:text-white truncate">{p.name}</h5>
                                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                                    {[p.fullName, p.fatherName ? `S/O ${p.fatherName}` : '', p.contactNumber, p.organization]
                                      .filter(Boolean)
                                      .join(' · ') || 'Personal biodata'}
                                  </p>
                                </div>
                                <div className="flex items-center gap-1.5 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onApplyToCoverStudio({
                                        title: p.coverTitle || undefined,
                                        subtitle: p.coverSubtitle || undefined,
                                        preparedBy: p.fullName,
                                        organization: p.organization,
                                        documentId: p.nationalIdNumber || p.passportNumber || undefined,
                                        summary: buildBiodataSummaryText(p),
                                        signatureUrl: draft.signatureUrl,
                                        signatureLabel: p.fullName,
                                      });
                                      onClose();
                                    }}
                                    className="px-2.5 py-1 rounded-md border border-zinc-200 dark:border-zinc-700 hover:border-zinc-900 dark:hover:border-white text-[11px] font-medium text-zinc-900 dark:text-white cursor-pointer inline-flex items-center gap-1"
                                  >
                                    <span>Use</span>
                                    <ArrowUpRight className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => void handleDeletePreset(p.id)}
                                    className="p-1.5 rounded-md text-zinc-400 hover:text-red-500 cursor-pointer"
                                    title="Delete preset"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </section>
                    </div>
                  )}

                  {/* TAB 3: ID VAULT */}
                  {activeTab === 'documents' && (
                    <div className="space-y-5">
                      <div className="px-3.5 py-2.5 rounded-lg border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-500 dark:text-zinc-400 flex items-center gap-2.5">
                        <ShieldCheck className="w-4 h-4 text-zinc-700 dark:text-zinc-300 shrink-0" />
                        <span>
                          Encrypted per-account storage. Images are auto-compressed for fast sync.
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                        {[
                          {
                            label: 'National ID (Front)',
                            value: draft.nationalIdFrontUrl,
                            field: 'nationalIdFrontUrl' as const,
                            ref: idFrontInputRef,
                            filename: 'National_ID_Front.jpg',
                          },
                          {
                            label: 'National ID (Back)',
                            value: draft.nationalIdBackUrl,
                            field: 'nationalIdBackUrl' as const,
                            ref: idBackInputRef,
                            filename: 'National_ID_Back.jpg',
                          },
                          {
                            label: 'Passport Bio Page',
                            value: draft.passportImageUrl,
                            field: 'passportImageUrl' as const,
                            ref: passportInputRef,
                            filename: 'Passport_Scan.jpg',
                          },
                        ].map((docSlot) => (
                          <div
                            key={docSlot.field}
                            className="p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 flex flex-col justify-between gap-2.5"
                          >
                            <span className="text-xs font-medium text-zinc-900 dark:text-white">
                              {docSlot.label}
                            </span>

                            <div className="h-32 rounded-lg border border-dashed border-zinc-200 dark:border-zinc-800 bg-zinc-50/60 dark:bg-zinc-900/50 overflow-hidden flex items-center justify-center p-1.5">
                              {docSlot.value ? (
                                <img
                                  src={docSlot.value}
                                  alt={docSlot.label}
                                  className="max-h-full max-w-full object-contain rounded"
                                />
                              ) : (
                                <span className="text-[11px] text-zinc-400 text-center px-2">
                                  Empty
                                </span>
                              )}
                            </div>

                            <input
                              ref={docSlot.ref}
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                if (f) void handleUploadIdOrPassport(f, docSlot.field);
                                e.target.value = '';
                              }}
                            />

                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => docSlot.ref.current?.click()}
                                className="flex-1 py-1.5 px-2.5 rounded-lg border border-zinc-200 dark:border-zinc-800 hover:border-zinc-400 text-zinc-800 dark:text-zinc-200 font-medium text-[11px] cursor-pointer inline-flex items-center justify-center gap-1 transition-colors"
                              >
                                <Upload className="w-3 h-3" />
                                <span>{docSlot.value ? 'Replace' : 'Upload'}</span>
                              </button>

                              {docSlot.value && (
                                <>
                                  <a
                                    href={docSlot.value}
                                    download={docSlot.filename}
                                    className="p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 text-zinc-500 hover:text-zinc-950 dark:hover:text-white"
                                    title="Download copy"
                                  >
                                    <Download className="w-3.5 h-3.5" />
                                  </a>
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      const next = { ...draft, [docSlot.field]: undefined };
                                      setDraft(next);
                                      await persistDraft(next, `${docSlot.label} removed.`);
                                    }}
                                    className="p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 text-zinc-400 hover:text-red-500 cursor-pointer"
                                    title="Remove image"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* TAB 4: SIGNATURE */}
                  {activeTab === 'signature' && (
                    <div className="space-y-6">
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <h3 className="text-xs font-semibold text-zinc-900 dark:text-white">
                              Active Signature
                            </h3>
                            <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                              Used across Cover Studio, Letterheads, and PDF Sign.
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5">
                            {draft.signatureUrl && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    onApplyToCoverStudio({
                                      signatureUrl: draft.signatureUrl,
                                      signatureLabel: draft.fullName || 'Authorized Signature',
                                    });
                                    onClose();
                                  }}
                                  className="px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 hover:border-zinc-400 text-zinc-900 dark:text-white font-medium text-xs cursor-pointer inline-flex items-center gap-1"
                                >
                                  <ArrowUpRight className="w-3.5 h-3.5" />
                                  <span>Place on Cover</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    const next = { ...draft, signatureUrl: undefined };
                                    setDraft(next);
                                    await persistDraft(next, 'Saved signature cleared.');
                                  }}
                                  className="p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 text-zinc-400 hover:text-red-500 cursor-pointer"
                                  title="Remove saved signature"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </>
                            )}
                          </div>
                        </div>

                        <div className="h-24 rounded-xl bg-zinc-50 dark:bg-white border border-zinc-200 dark:border-zinc-800 flex items-center justify-center p-2">
                          {draft.signatureUrl ? (
                            <img
                              src={draft.signatureUrl}
                              alt="Saved signature"
                              className="max-h-full max-w-full object-contain"
                            />
                          ) : (
                            <span className="text-xs text-zinc-400">
                              No signature saved yet
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="pt-4 border-t border-zinc-200/80 dark:border-zinc-800/80 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="font-medium text-zinc-900 dark:text-white">
                            Draw or Upload New
                          </span>
                          <div className="flex items-center gap-3">
                            {['#0f172a', '#1d4ed8', '#991b1b'].map((c) => (
                              <button
                                key={c}
                                type="button"
                                onClick={() => setSigInkColor(c)}
                                aria-label={`Ink color ${c}`}
                                className={`w-4 h-4 rounded-full cursor-pointer transition-transform ${
                                  sigInkColor === c ? 'ring-2 ring-offset-2 ring-zinc-900 dark:ring-white scale-110' : 'opacity-70 hover:opacity-100'
                                }`}
                                style={{ backgroundColor: c }}
                              />
                            ))}
                            <label className="inline-flex items-center gap-1.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                              <span>Stroke</span>
                              <input
                                type="range"
                                min={1.5}
                                max={5}
                                step={0.5}
                                value={sigLineWidth}
                                onChange={(e) => setSigLineWidth(parseFloat(e.target.value))}
                                className="w-16 accent-zinc-900 dark:accent-white"
                              />
                            </label>
                            <button
                              type="button"
                              onClick={clearCanvasPad}
                              className="text-xs font-medium text-zinc-500 hover:text-zinc-950 dark:hover:text-white cursor-pointer"
                            >
                              Clear
                            </button>
                          </div>
                        </div>

                        <canvas
                          ref={sigCanvasRef}
                          width={640}
                          height={190}
                          onPointerDown={(e) => {
                            isDrawingRef.current = true;
                            const canvas = sigCanvasRef.current;
                            const ctx = canvas?.getContext('2d');
                            if (!ctx || !canvas) return;
                            ctx.strokeStyle = sigInkColor;
                            ctx.lineWidth = sigLineWidth;
                            const pt = getCanvasPoint(e);
                            ctx.beginPath();
                            ctx.moveTo(pt.x, pt.y);
                          }}
                          onPointerMove={(e) => {
                            if (!isDrawingRef.current) return;
                            const ctx = sigCanvasRef.current?.getContext('2d');
                            if (!ctx) return;
                            const pt = getCanvasPoint(e);
                            ctx.lineTo(pt.x, pt.y);
                            ctx.stroke();
                            setHasCanvasStrokes(true);
                          }}
                          onPointerUp={() => {
                            isDrawingRef.current = false;
                          }}
                          onPointerLeave={() => {
                            isDrawingRef.current = false;
                          }}
                          className="w-full h-36 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white touch-none cursor-crosshair"
                        />

                        <input
                          ref={sigUploadRef}
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) void handleUploadSignatureImage(f);
                            e.target.value = '';
                          }}
                        />

                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => sigUploadRef.current?.click()}
                            className="px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 hover:border-zinc-400 text-xs font-medium text-zinc-800 dark:text-zinc-200 cursor-pointer inline-flex items-center gap-1.5"
                          >
                            <Upload className="w-3.5 h-3.5" />
                            <span>Upload Image</span>
                          </button>

                          <button
                            type="button"
                            disabled={!hasCanvasStrokes || isSaving}
                            onClick={() => void applyDrawnSignatureToDraft()}
                            className="px-4 py-1.5 rounded-lg bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 disabled:opacity-40 font-medium text-xs cursor-pointer inline-flex items-center gap-1.5 hover:opacity-90"
                          >
                            <Save className="w-3.5 h-3.5" />
                            <span>Save Signature</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
