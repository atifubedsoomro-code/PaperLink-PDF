import React, { useState } from 'react';
import { useAccessibleModal } from '../hooks/useAccessibleModal';
import { User } from 'firebase/auth';
import {
  X,
  Sun,
  Moon,
  Type,
  GraduationCap,
  SlidersHorizontal,
  Sparkles,
  Zap,
  FileText,
  QrCode,
  Bot,
  RotateCcw,
  MessageSquarePlus,
  Puzzle,
  ExternalLink,
  Volume2,
  VolumeX,
  PanelTop,
  Trash2,
  Check,
  HardDrive,
  RefreshCw,
  Palette,
  Copy,
  MonitorDown,
  ShieldCheck,
} from 'lucide-react';
import type { ConsentChoice } from '../services/consent';
import { AnimatePresence, motion } from 'motion/react';
import { FeedbackSection } from './FeedbackSection';
import { MiniAiRobot } from './MiniAiRobot';
import { GOOGLE_APPS_SCRIPT_TEMPLATE } from '../services/feedbackSheets';
import { FEEDBACK_ADMIN_EMAIL, saveSharedFeedbackSheetUrl } from '../firebase';

export type ThemeMode = 'system' | 'studio' | 'green' | 'light' | 'dark';
export type TextSizePreset = 'small' | 'medium' | 'large';
export type NeonGlowMode = 'full' | 'subtle';
export type AnimationPace = 'smooth' | 'fast' | 'off';
export type DefaultPaperSize = 'a4' | 'letter';
export type DefaultQrCorner = 'bottom-right' | 'bottom-center' | 'bottom-left';
export type AiDefaultSpeed = 'balanced' | 'fast';
export type ChatbotStartMode = 'top-bar' | 'dock';

export type SettingsTab = 'preferences' | 'feedback';

interface SettingsModalProps {
  isOpen: boolean;
  initialTab?: SettingsTab;
  onClose: () => void;
  themeMode: ThemeMode;
  onChangeThemeMode: (mode: ThemeMode) => void;
  textSize: TextSizePreset;
  onChangeTextSize: (size: TextSizePreset) => void;
  neonGlowMode: NeonGlowMode;
  onChangeNeonGlowMode: (mode: NeonGlowMode) => void;
  animationPace: AnimationPace;
  onChangeAnimationPace: (pace: AnimationPace) => void;
  defaultPaperSize: DefaultPaperSize;
  onChangeDefaultPaperSize: (size: DefaultPaperSize) => void;
  defaultQrPosition: DefaultQrCorner;
  onChangeDefaultQrPosition: (pos: DefaultQrCorner) => void;
  defaultIncludeQr?: boolean;
  onChangeDefaultIncludeQr?: (includeQr: boolean) => void;
  aiDefaultSpeed: AiDefaultSpeed;
  onChangeAiDefaultSpeed: (speed: AiDefaultSpeed) => void;
  chatbotStartMode?: ChatbotStartMode;
  onChangeChatbotStartMode?: (mode: ChatbotStartMode) => void;
  aiSoundEnabled?: boolean;
  onChangeAiSoundEnabled?: (enabled: boolean) => void;
  showMiniRobot?: boolean;
  onChangeShowMiniRobot?: (show: boolean) => void;
  onClearDrafts?: () => void;
  onResetPreferences: () => void;
  onStartTutorial: () => void;
  consentChoice?: ConsentChoice | null;
  onOpenConsentSettings?: () => void;
  user: User | null;
  accessToken: string | null;
  onLogin: () => void;
  onReconnectWithConsent: () => void;
  isLoggingIn?: boolean;
  feedbackSheetUrl: string;
  onChangeFeedbackSheetUrl: (url: string) => void;
  feedbackWebhookUrl: string;
  onChangeFeedbackWebhookUrl: (url: string) => void;
  onTaskComplete?: (info: { headline: string; subtext: string; statusLabel?: string }) => void;
}

interface SegmentedOption<T extends string> {
  id: T;
  label: string;
  icon?: React.ReactNode;
}

function CompactSegmented<T extends string>({
  value,
  options,
  onChange,
  accent = 'yellow',
}: {
  value: T;
  options: SegmentedOption<T>[];
  onChange: (val: T) => void;
  accent?: 'yellow' | 'cyan';
}) {
  return (
    <div className="inline-flex items-center p-0.5 rounded-lg bg-zinc-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 shrink-0">
      {options.map((opt) => {
        const active = value === opt.id;
        const activeClasses =
          accent === 'cyan'
            ? 'bg-cyan-400/20 text-cyan-700 dark:text-cyan-300 border border-cyan-400/40 shadow-xs'
            : 'bg-[var(--pl-cta-via)] text-[var(--pl-cta-text)] border border-[var(--pl-cta-border)] shadow-xs';
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => onChange(opt.id)}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-bold whitespace-nowrap cursor-pointer transition-colors ${
              active
                ? activeClasses
                : 'border border-transparent text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
            }`}
          >
            {opt.icon}
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}

function SettingRow({
  icon,
  label,
  control,
}: {
  icon: React.ReactNode;
  label: string;
  control: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-3 py-2.5">
      <div className="flex items-center gap-2 min-w-0">
        <span className="w-6 h-6 rounded-md bg-zinc-100 dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 flex items-center justify-center shrink-0">
          {icon}
        </span>
        <span className="text-xs font-semibold text-zinc-800 dark:text-zinc-200 truncate">
          {label}
        </span>
      </div>
      {control}
    </div>
  );
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  initialTab = 'preferences',
  onClose,
  themeMode,
  onChangeThemeMode,
  textSize,
  onChangeTextSize,
  neonGlowMode,
  onChangeNeonGlowMode,
  animationPace,
  onChangeAnimationPace,
  defaultPaperSize,
  onChangeDefaultPaperSize,
  defaultQrPosition,
  onChangeDefaultQrPosition,
  defaultIncludeQr = true,
  onChangeDefaultIncludeQr,
  aiDefaultSpeed,
  onChangeAiDefaultSpeed,
  chatbotStartMode = 'top-bar',
  onChangeChatbotStartMode,
  aiSoundEnabled = true,
  onChangeAiSoundEnabled,
  showMiniRobot = true,
  onChangeShowMiniRobot,
  onClearDrafts,
  onResetPreferences,
  onStartTutorial,
  consentChoice,
  onOpenConsentSettings,
  user,
  accessToken,
  onLogin,
  onReconnectWithConsent,
  isLoggingIn = false,
  feedbackSheetUrl,
  onChangeFeedbackSheetUrl,
  feedbackWebhookUrl,
  onChangeFeedbackWebhookUrl,
  onTaskComplete,
}) => {
  const [activeTab, setActiveTab] = useState<SettingsTab>(initialTab);
  const [draftsCleared, setDraftsCleared] = useState(false);
  const [showSheetConfig, setShowSheetConfig] = useState(false);
  const [scriptCopied, setScriptCopied] = useState(false);

  React.useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
    }
  }, [isOpen, initialTab]);

  const normalizedTheme: 'system' | 'studio' | 'light' | 'dark' =
    themeMode === 'light'
      ? 'light'
      : themeMode === 'dark'
        ? 'dark'
        : themeMode === 'studio' || themeMode === 'green'
          ? 'studio'
          : 'system';

  const handleClearDraftsClick = () => {
    onClearDrafts?.();
    setDraftsCleared(true);
    window.setTimeout(() => setDraftsCleared(false), 1800);
  };

  const handleCopyScript = async () => {
    try {
      await navigator.clipboard.writeText(GOOGLE_APPS_SCRIPT_TEMPLATE);
      setScriptCopied(true);
      window.setTimeout(() => setScriptCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const dialogRef = useAccessibleModal(isOpen, onClose);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          ref={dialogRef}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="no-print fixed inset-x-0 top-14 sm:top-16 bottom-0 z-50 bg-black/45 backdrop-blur-[2px] flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-labelledby="settings-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 320 }}
            className={`w-full h-full bg-white dark:bg-[var(--pl-surface)] border-l border-zinc-200 dark:border-zinc-800 shadow-2xl flex flex-col overflow-hidden transition-[max-width] duration-200 ${
              activeTab === 'feedback' ? 'max-w-md sm:max-w-xl lg:max-w-2xl' : 'max-w-md sm:max-w-lg'
            }`}
          >
            {/* Elevated Drawer Header */}
            <div className="relative px-4 py-3.5 border-b border-zinc-200/90 dark:border-zinc-800 shrink-0 bg-gradient-to-br from-[var(--pl-accent)]/12 via-zinc-50/95 to-sky-500/8 dark:from-[var(--pl-accent)]/10 dark:via-zinc-950/95 dark:to-cyan-500/8 flex items-center justify-between gap-3">
              <div
                aria-hidden="true"
                className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-[var(--pl-accent)] to-transparent opacity-80"
              />
              <div className="flex items-center gap-2.5 min-w-0">
                {showMiniRobot ? (
                  <MiniAiRobot
                    variant="topbar"
                    expressionOverride={activeTab === 'feedback' ? 'thumbs-up' : 'curious'}
                    popupPlacement="below-left"
                    externalPopup={null}
                    quickActions={[
                      {
                        label: activeTab === 'feedback' ? 'General' : 'Feedback',
                        onClick: () => setActiveTab(activeTab === 'feedback' ? 'preferences' : 'feedback'),
                      },
                    ]}
                    title="Click to say hi!"
                    sizeClassName="w-9 h-9 overflow-visible drop-shadow-[0_3px_6px_rgba(0,0,0,0.2)]"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-xl bg-[linear-gradient(135deg,var(--pl-cta-from),var(--pl-cta-to))] text-[var(--pl-cta-text)] flex items-center justify-center shrink-0 shadow-sm">
                    {activeTab === 'feedback' ? (
                      <MessageSquarePlus className="w-4 h-4 stroke-[2.5]" />
                    ) : (
                      <SlidersHorizontal className="w-4 h-4 stroke-[2.5]" />
                    )}
                  </div>
                )}
                <div className="min-w-0">
                  <h3 id="settings-modal-title" className="font-extrabold text-zinc-950 dark:text-white text-sm tracking-tight truncate">
                    {activeTab === 'feedback' ? 'Feedback' : 'Settings'}
                  </h3>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                    {activeTab === 'feedback' ? 'Reviews & live updates' : 'Themes, studio defaults & AI'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <div className="inline-flex p-0.5 rounded-xl bg-zinc-200/75 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
                  {(
                    [
                      { id: 'preferences', label: 'General' },
                      { id: 'feedback', label: 'Feedback' },
                    ] as const
                  ).map((t) => {
                    const isActive = activeTab === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setActiveTab(t.id)}
                        className={`relative px-2.5 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer transition-colors whitespace-nowrap ${
                          isActive
                            ? 'text-[var(--pl-cta-text)]'
                            : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
                        }`}
                      >
                        {isActive && (
                          <motion.span
                            layoutId="settingsActiveTabPill"
                            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                            className="absolute inset-0 rounded-lg bg-[linear-gradient(180deg,var(--pl-cta-from),var(--pl-cta-to))] shadow-xs"
                          />
                        )}
                        <span className="relative z-10">{t.label}</span>
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close settings"
                  className="p-2 text-zinc-500 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white rounded-xl hover:bg-zinc-200/70 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

        {/* Body */}
        <div className="px-4 py-3.5 overflow-y-auto flex-1">
          {activeTab === 'feedback' ? (
            <div className="space-y-3">
              {/* Admin-only 2-Way Google Sheets Sync Connection Bar */}
              {user?.email?.toLowerCase() === FEEDBACK_ADMIN_EMAIL.toLowerCase() && (
              <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/80 dark:bg-zinc-950/60 p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-zinc-900 dark:text-white">
                      Google Sheet Two-Way Sync
                    </p>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                      Connect your Google Sheet or Apps Script Web App to sync new reviews and display Resolution Notes.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowSheetConfig((s) => !s)}
                    className="px-2.5 py-1 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-[11px] font-bold text-zinc-800 dark:text-zinc-200 hover:border-[var(--pl-accent)] cursor-pointer shrink-0"
                  >
                    {showSheetConfig ? 'Hide Setup' : 'Configure Sheet'}
                  </button>
                </div>

                {showSheetConfig && (
                  <div className="pt-2 border-t border-zinc-200 dark:border-zinc-800 space-y-2">
                    <div>
                      <label className="block text-[11px] font-mono font-bold uppercase text-zinc-500 dark:text-zinc-400 mb-1">
                        Google Sheet URL or Spreadsheet ID (Reads Reviews &amp; Solutions)
                      </label>
                      <input
                        type="text"
                        value={feedbackSheetUrl}
                        onChange={(e) => {
                          const val = e.target.value;
                          onChangeFeedbackSheetUrl(val);
                          if (user?.email === FEEDBACK_ADMIN_EMAIL) {
                            void saveSharedFeedbackSheetUrl(val);
                          }
                        }}
                        placeholder="https://docs.google.com/spreadsheets/d/..."
                        className="w-full px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs text-zinc-900 dark:text-white focus:outline-none focus:border-[var(--pl-accent)]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-mono font-bold uppercase text-zinc-500 dark:text-zinc-400 mb-1">
                        Apps Script Web App URL (Optional Zero-Login Write/Read Webhook)
                      </label>
                      <input
                        type="url"
                        value={feedbackWebhookUrl}
                        onChange={(e) => onChangeFeedbackWebhookUrl(e.target.value)}
                        placeholder="https://script.google.com/macros/s/.../exec"
                        className="w-full px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs text-zinc-900 dark:text-white focus:outline-none focus:border-[var(--pl-accent)]"
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                        Deploy Apps Script with <code className="font-mono">doPost + doGet</code> &amp; Access: &ldquo;Anyone&rdquo;.
                      </span>
                      <button
                        type="button"
                        onClick={handleCopyScript}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-zinc-200/80 dark:bg-zinc-800 text-[11px] font-bold text-zinc-800 dark:text-zinc-200 hover:bg-zinc-300 dark:hover:bg-zinc-700 cursor-pointer shrink-0"
                      >
                        {scriptCopied ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                        <span>{scriptCopied ? 'Copied!' : 'Copy 2-Way Script'}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
              )}

              <FeedbackSection
                variant="settings"
                userEmail={user?.email || ''}
                accessToken={accessToken}
                sheetUrl={feedbackSheetUrl}
                webhookUrl={feedbackWebhookUrl}
                neonGlowMode={neonGlowMode}
                onTaskComplete={onTaskComplete}
              />
            </div>
          ) : (
            <div className="space-y-3.5">
              {/* Group 1: Visual Theme Picker & Appearance */}
              <section className="rounded-2xl border border-zinc-200/90 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/45 p-3 space-y-2.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
                <div className="flex items-center justify-between gap-2 px-0.5">
                  <p className="text-[11px] font-mono font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 inline-flex items-center gap-1.5">
                    <Palette className="w-3 h-3 text-[var(--pl-accent-text)] dark:text-[var(--pl-accent)]" />
                    <span>Appearance</span>
                  </p>
                </div>

                {/* Interactive Theme Swatch Cards */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(
                    [
                      {
                        id: 'system' as const,
                        label: 'Auto',
                        sub: 'Match PC',
                        bg: '#f4f7fb',
                        surface: '#ffffff',
                        accent: '#2563eb',
                        ink: '#0f172a',
                        splitDarkBg: '#09090b',
                      },
                      {
                        id: 'studio' as const,
                        label: 'Studio',
                        sub: 'Cobalt Light',
                        bg: '#f4f7fb',
                        surface: '#ffffff',
                        accent: '#2563eb',
                        ink: '#0f172a',
                      },
                      {
                        id: 'light' as const,
                        label: 'Light',
                        sub: 'Marigold',
                        bg: '#fafaf9',
                        surface: '#ffffff',
                        accent: '#facc15',
                        ink: '#18181b',
                      },
                      {
                        id: 'dark' as const,
                        label: 'Dark',
                        sub: 'Cobalt Dark',
                        bg: '#09090b',
                        surface: '#18181b',
                        accent: '#2563eb',
                        ink: '#f4f4f5',
                      },
                    ]
                  ).map((swatch) => {
                    const active = normalizedTheme === swatch.id;
                    return (
                      <button
                        key={swatch.id}
                        type="button"
                        onClick={() => onChangeThemeMode(swatch.id)}
                        aria-pressed={active}
                        className={`group relative rounded-xl p-1.5 border text-left transition-all cursor-pointer ${
                          active
                            ? 'border-[var(--pl-accent)] ring-2 ring-[var(--pl-accent)]/25 bg-white dark:bg-zinc-900 shadow-sm'
                            : 'border-zinc-200 dark:border-zinc-800 bg-white/70 dark:bg-zinc-950/60 hover:border-zinc-300 dark:hover:border-zinc-700'
                        }`}
                      >
                        <div
                          className="h-10 rounded-lg p-1.5 flex flex-col justify-between border border-black/10 dark:border-white/10 overflow-hidden"
                          style={
                            'splitDarkBg' in swatch && swatch.splitDarkBg
                              ? {
                                  background: `linear-gradient(120deg, ${swatch.bg} 50%, ${swatch.splitDarkBg} 50%)`,
                                }
                              : { backgroundColor: swatch.bg }
                          }
                        >
                          <div className="flex items-center justify-between">
                            <span className="w-5 h-1.5 rounded-full" style={{ backgroundColor: swatch.accent }} />
                            <span className="w-2 h-2 rounded-full opacity-45" style={{ backgroundColor: swatch.ink }} />
                          </div>
                          <div
                            className="h-3.5 rounded-sm px-1 flex items-center gap-1"
                            style={{ backgroundColor: swatch.surface }}
                          >
                            <span className="w-6 h-1 rounded-full opacity-50" style={{ backgroundColor: swatch.ink }} />
                            <span className="w-3 h-1 rounded-full ml-auto" style={{ backgroundColor: swatch.accent }} />
                          </div>
                        </div>
                        <div className="flex items-center justify-between gap-1 mt-1.5 px-0.5">
                          <div className="min-w-0">
                            <p className="text-[11px] font-bold text-zinc-900 dark:text-white leading-tight truncate">
                              {swatch.label}
                            </p>
                            <p className="text-[11px] text-zinc-500 dark:text-zinc-400 leading-tight truncate">
                              {swatch.sub}
                            </p>
                          </div>
                          {active && (
                            <span className="w-4 h-4 rounded-full bg-[var(--pl-accent)] text-[var(--pl-cta-text)] flex items-center justify-center shrink-0">
                              <Check className="w-2.5 h-2.5 stroke-[3]" />
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="rounded-xl bg-white/90 dark:bg-zinc-950/75 border border-zinc-200/75 dark:border-zinc-800/80 px-2.5 divide-y divide-zinc-200/70 dark:divide-zinc-800/70">
                  <SettingRow
                    icon={<Sparkles className="w-3.5 h-3.5 text-cyan-500" />}
                    label="Glow"
                    control={
                      <CompactSegmented
                        value={neonGlowMode}
                        onChange={onChangeNeonGlowMode}
                        accent="cyan"
                        options={[
                          { id: 'full', label: 'Neon' },
                          { id: 'subtle', label: 'Crisp' },
                        ]}
                      />
                    }
                  />

                  <SettingRow
                    icon={<Type className="w-3.5 h-3.5 text-amber-600 dark:text-yellow-400" />}
                    label="Text Size"
                    control={
                      <CompactSegmented
                        value={textSize}
                        onChange={onChangeTextSize}
                        options={[
                          { id: 'small', label: 'S' },
                          { id: 'medium', label: 'M' },
                          { id: 'large', label: 'L' },
                        ]}
                      />
                    }
                  />

                  <SettingRow
                    icon={<Zap className="w-3.5 h-3.5 text-amber-600 dark:text-yellow-400" />}
                    label="Motion"
                    control={
                      <CompactSegmented
                        value={animationPace}
                        onChange={onChangeAnimationPace}
                        options={[
                          { id: 'smooth', label: 'Smooth' },
                          { id: 'fast', label: 'Fast' },
                          { id: 'off', label: 'Off' },
                        ]}
                      />
                    }
                  />
                </div>
              </section>

              {/* Group 2: Studio */}
              <section className="rounded-2xl border border-zinc-200/90 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/45 p-3 space-y-2 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
                <p className="px-0.5 text-[11px] font-mono font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 inline-flex items-center gap-1.5">
                  <FileText className="w-3 h-3 text-[var(--pl-accent-text)] dark:text-[var(--pl-accent)]" />
                  <span>Cover Studio</span>
                </p>
                <div className="rounded-xl bg-white/90 dark:bg-zinc-950/75 border border-zinc-200/75 dark:border-zinc-800/80 px-2.5 divide-y divide-zinc-200/70 dark:divide-zinc-800/70">
                  <SettingRow
                    icon={<FileText className="w-3.5 h-3.5 text-amber-600 dark:text-yellow-400" />}
                    label="Paper"
                    control={
                      <CompactSegmented
                        value={defaultPaperSize}
                        onChange={onChangeDefaultPaperSize}
                        options={[
                          { id: 'a4', label: 'A4' },
                          { id: 'letter', label: 'Letter' },
                        ]}
                      />
                    }
                  />

                  <SettingRow
                    icon={<QrCode className="w-3.5 h-3.5 text-amber-600 dark:text-yellow-400" />}
                    label="QR Corner"
                    control={
                      <CompactSegmented
                        value={defaultQrPosition}
                        onChange={onChangeDefaultQrPosition}
                        options={[
                          { id: 'bottom-left', label: 'Left' },
                          { id: 'bottom-center', label: 'Center' },
                          { id: 'bottom-right', label: 'Right' },
                        ]}
                      />
                    }
                  />

                  {onChangeDefaultIncludeQr && (
                    <SettingRow
                      icon={<QrCode className="w-3.5 h-3.5 text-cyan-500" />}
                      label="Default QR"
                      control={
                        <CompactSegmented
                          value={defaultIncludeQr ? 'on' : 'off'}
                          onChange={(v) => onChangeDefaultIncludeQr(v === 'on')}
                          accent="cyan"
                          options={[
                            { id: 'on', label: 'With QR' },
                            { id: 'off', label: 'Clean' },
                          ]}
                        />
                      }
                    />
                  )}
                </div>
              </section>

              {/* Group 3: PaperLink AI */}
              <section className="rounded-2xl border border-zinc-200/90 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/45 p-3 space-y-2 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
                <p className="px-0.5 text-[11px] font-mono font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 inline-flex items-center gap-1.5">
                  <Bot className="w-3 h-3 text-cyan-500" />
                  <span>PaperLink AI</span>
                </p>
                <div className="rounded-xl bg-white/90 dark:bg-zinc-950/75 border border-zinc-200/75 dark:border-zinc-800/80 px-2.5 divide-y divide-zinc-200/70 dark:divide-zinc-800/70">
                  <SettingRow
                    icon={<Bot className="w-3.5 h-3.5 text-cyan-500" />}
                    label="Engine"
                    control={
                      <CompactSegmented
                        value={aiDefaultSpeed}
                        onChange={onChangeAiDefaultSpeed}
                        accent="cyan"
                        options={[
                          { id: 'balanced', label: 'Smart' },
                          { id: 'fast', label: 'Fast' },
                        ]}
                      />
                    }
                  />

                  {onChangeChatbotStartMode && (
                    <SettingRow
                      icon={<PanelTop className="w-3.5 h-3.5 text-amber-600 dark:text-yellow-400" />}
                      label="Default Position"
                      control={
                        <CompactSegmented
                          value={chatbotStartMode}
                          onChange={onChangeChatbotStartMode}
                          options={[
                            { id: 'top-bar', label: 'Top Bar' },
                            { id: 'dock', label: 'Bottom' },
                          ]}
                        />
                      }
                    />
                  )}

                  {onChangeAiSoundEnabled && (
                    <SettingRow
                      icon={
                        aiSoundEnabled ? (
                          <Volume2 className="w-3.5 h-3.5 text-amber-600 dark:text-yellow-400" />
                        ) : (
                          <VolumeX className="w-3.5 h-3.5 text-zinc-400" />
                        )
                      }
                      label="Sound"
                      control={
                        <CompactSegmented
                          value={aiSoundEnabled ? 'on' : 'muted'}
                          onChange={(v) => onChangeAiSoundEnabled(v === 'on')}
                          options={[
                            { id: 'on', label: 'On' },
                            { id: 'muted', label: 'Mute' },
                          ]}
                        />
                      }
                    />
                  )}

                  {onChangeShowMiniRobot && (
                    <SettingRow
                      icon={<Bot className="w-3.5 h-3.5 text-amber-600 dark:text-yellow-400" />}
                      label="Top-Bar Bot"
                      control={
                        <CompactSegmented
                          value={showMiniRobot ? 'show' : 'hide'}
                          onChange={(v) => onChangeShowMiniRobot(v === 'show')}
                          options={[
                            { id: 'show', label: 'Show' },
                            { id: 'hide', label: 'Hide' },
                          ]}
                        />
                      }
                    />
                  )}
                </div>
              </section>

              {/* Group 4: Account & Google Drive */}
              <section className="rounded-2xl border border-zinc-200/90 dark:border-zinc-800 bg-gradient-to-br from-zinc-50/90 to-emerald-500/[0.04] dark:from-zinc-900/60 dark:to-emerald-500/[0.06] p-3 space-y-2.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
                <p className="px-0.5 text-[11px] font-mono font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 inline-flex items-center gap-1.5">
                  <HardDrive className="w-3 h-3 text-emerald-500" />
                  <span>Account &amp; Drive</span>
                </p>

                <div className="rounded-xl bg-white/95 dark:bg-zinc-950/80 border border-zinc-200/80 dark:border-zinc-800 p-2.5 flex items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {user?.photoURL ? (
                      <img
                        src={user.photoURL}
                        alt={user.displayName || 'Account'}
                        referrerPolicy="no-referrer"
                        className="w-8 h-8 rounded-xl object-cover border border-emerald-500/40 shrink-0"
                      />
                    ) : (
                      <span className="w-8 h-8 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-center shrink-0">
                        <HardDrive className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                      </span>
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-zinc-900 dark:text-white truncate">
                        {user ? user.email || user.displayName || 'Google Account' : 'Not signed in'}
                      </p>
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                        {user
                          ? accessToken
                            ? 'Google Drive connected'
                            : 'Signed in'
                          : 'Sign in to sync your profile & presets'}
                      </p>
                    </div>
                  </div>

                  {user ? (
                    <button
                      type="button"
                      onClick={onReconnectWithConsent}
                      disabled={isLoggingIn}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-zinc-100 dark:bg-zinc-900 hover:border-[var(--pl-accent)] border border-zinc-200 dark:border-zinc-700 text-[11px] font-bold text-zinc-800 dark:text-zinc-200 cursor-pointer whitespace-nowrap shrink-0 transition-colors disabled:opacity-50"
                    >
                      <RefreshCw className={`w-3 h-3 ${isLoggingIn ? 'animate-spin' : ''}`} />
                      <span>{accessToken ? 'Reconnect' : 'Connect Drive'}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={onLogin}
                      disabled={isLoggingIn}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[linear-gradient(180deg,var(--pl-cta-from),var(--pl-cta-to))] text-[var(--pl-cta-text)] text-[11px] font-bold cursor-pointer whitespace-nowrap shrink-0 shadow-xs hover:brightness-105 transition-all disabled:opacity-50"
                    >
                      <span>{isLoggingIn ? 'Signing in...' : 'Sign in'}</span>
                    </button>
                  )}
                </div>
              </section>

              {/* Quick Actions Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-0.5">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onStartTutorial();
                  }}
                  className="py-2 px-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/75 hover:border-[var(--pl-accent)] text-zinc-800 dark:text-zinc-200 text-[11px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all shadow-[0_1px_2px_rgba(0,0,0,0.03)] whitespace-nowrap"
                >
                  <GraduationCap className="w-3.5 h-3.5 text-amber-600 dark:text-yellow-400 shrink-0" />
                  <span>Guide</span>
                </button>

                {onClearDrafts && (
                  <button
                    type="button"
                    onClick={handleClearDraftsClick}
                    className="py-2 px-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/75 hover:border-amber-400 text-zinc-800 dark:text-zinc-200 text-[11px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all shadow-[0_1px_2px_rgba(0,0,0,0.03)] whitespace-nowrap"
                  >
                    {draftsCleared ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                        <span className="text-emerald-600 dark:text-emerald-400">Cleared</span>
                      </>
                    ) : (
                      <>
                        <Trash2 className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                        <span>Clear Draft</span>
                      </>
                    )}
                  </button>
                )}

                <button
                  type="button"
                  onClick={onResetPreferences}
                  className="py-2 px-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/75 hover:border-red-400 hover:text-red-600 dark:hover:text-red-400 text-zinc-700 dark:text-zinc-300 text-[11px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all shadow-[0_1px_2px_rgba(0,0,0,0.03)] whitespace-nowrap"
                >
                  <RotateCcw className="w-3 h-3 shrink-0" />
                  <span>Reset</span>
                </button>

                <a
                  href="https://chromewebstore.google.com/detail/paperlink-mini-pdf-image/hihihdajfamblhemnmboanfdfegfhocj"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="py-2 px-2.5 rounded-xl bg-[linear-gradient(180deg,var(--pl-cta-from),var(--pl-cta-to))] text-[var(--pl-cta-text)] text-[11px] font-bold inline-flex items-center justify-center gap-1 shadow-xs hover:brightness-105 transition-all whitespace-nowrap"
                >
                  <Puzzle className="w-3 h-3 shrink-0" />
                  <span>Extension</span>
                  <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                </a>
              </div>

              {onOpenConsentSettings && (
                <div className="pt-2 border-t border-zinc-200/80 dark:border-zinc-800/80 flex items-center justify-between gap-2 text-[11px] text-zinc-500 dark:text-zinc-400">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenConsentSettings();
                    }}
                    className="inline-flex items-center gap-1.5 font-semibold text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white underline-offset-2 hover:underline cursor-pointer transition-colors"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Cookie &amp; privacy settings</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
