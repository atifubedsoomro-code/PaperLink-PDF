import React, { useState } from 'react';
import { useAccessibleModal } from '../hooks/useAccessibleModal';
import { User } from 'firebase/auth';
import {
  X,
  GraduationCap,
  RotateCcw,
  Puzzle,
  ExternalLink,
  Trash2,
  Check,
  HardDrive,
  RefreshCw,
  Copy,
  ShieldCheck,
} from 'lucide-react';
import type { ConsentChoice } from '../services/consent';
import { AnimatePresence, motion } from 'motion/react';
import { FeedbackSection } from './FeedbackSection';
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
}

function MinimalSegmented<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: SegmentedOption<T>[];
  onChange: (val: T) => void;
}) {
  return (
    <div className="inline-flex items-center p-0.5 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 shrink-0">
      {options.map((opt) => {
        const active = value === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => onChange(opt.id)}
            aria-pressed={active}
            className={`px-2.5 py-1 rounded-md text-[11px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
              active
                ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-xs font-semibold'
                : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

function MinimalRow({
  label,
  hint,
  control,
}: {
  label: string;
  hint?: string;
  control: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-3">
      <div className="min-w-0">
        <p className="text-[13px] font-medium text-zinc-900 dark:text-zinc-100 truncate">
          {label}
        </p>
        {hint && (
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
            {hint}
          </p>
        )}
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
          transition={{ duration: 0.16 }}
          className="no-print fixed inset-x-0 top-14 sm:top-16 bottom-0 z-50 bg-black/40 backdrop-blur-[2px] flex justify-end"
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
            transition={{ type: 'spring', damping: 34, stiffness: 360 }}
            className={`w-full h-full bg-white dark:bg-zinc-950 border-l border-zinc-200/80 dark:border-zinc-800/90 flex flex-col overflow-hidden transition-[max-width] duration-200 ${
              activeTab === 'feedback' ? 'max-w-md sm:max-w-xl lg:max-w-2xl' : 'max-w-md sm:max-w-[460px]'
            }`}
          >
            {/* Minimal Editorial Drawer Header */}
            <div className="px-6 py-4 border-b border-zinc-200/80 dark:border-zinc-800/80 shrink-0 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <h2
                  id="settings-modal-title"
                  className="font-display text-base font-semibold tracking-tight text-zinc-950 dark:text-white truncate"
                >
                  {activeTab === 'feedback' ? 'Reviews & Updates' : 'Settings'}
                </h2>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                  {activeTab === 'feedback'
                    ? 'Community ratings and live status'
                    : 'Interface, studio defaults, and sync'}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <div className="inline-flex p-0.5 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800">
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
                        className={`px-2.5 py-1 rounded-md text-[11px] font-medium cursor-pointer transition-colors whitespace-nowrap ${
                          isActive
                            ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-xs font-semibold'
                            : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                        }`}
                      >
                        {t.label}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close settings"
                  className="p-2 rounded-lg text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="px-6 py-6 overflow-y-auto flex-1">
              {activeTab === 'feedback' ? (
                <div className="space-y-5">
                  {user?.email?.toLowerCase() === FEEDBACK_ADMIN_EMAIL.toLowerCase() && (
                    <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/50 p-4 space-y-3">
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <p className="text-xs font-semibold text-zinc-900 dark:text-white">
                            Google Sheet Two-Way Sync
                          </p>
                          <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                            Connect your Google Sheet or Apps Script endpoint to sync live reviews.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setShowSheetConfig((s) => !s)}
                          className="px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-[11px] font-medium text-zinc-800 dark:text-zinc-200 hover:border-zinc-400 cursor-pointer shrink-0"
                        >
                          {showSheetConfig ? 'Hide setup' : 'Configure'}
                        </button>
                      </div>

                      {showSheetConfig && (
                        <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800 space-y-2.5">
                          <div>
                            <label className="block text-[10px] font-mono uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-1">
                              Google Sheet URL or Spreadsheet ID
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
                              className="w-full px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-xs text-zinc-900 dark:text-white focus:outline-none focus:border-zinc-900 dark:focus:border-white"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] font-mono uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-1">
                              Apps Script Web App URL (Optional)
                            </label>
                            <input
                              type="url"
                              value={feedbackWebhookUrl}
                              onChange={(e) => onChangeFeedbackWebhookUrl(e.target.value)}
                              placeholder="https://script.google.com/macros/s/.../exec"
                              className="w-full px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-xs text-zinc-900 dark:text-white focus:outline-none focus:border-zinc-900 dark:focus:border-white"
                            />
                          </div>
                          <div className="flex items-center justify-between gap-2 pt-0.5">
                            <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                              Deploy Apps Script with <code className="font-mono">doPost + doGet</code>.
                            </span>
                            <button
                              type="button"
                              onClick={handleCopyScript}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-[11px] font-medium text-zinc-700 dark:text-zinc-200 hover:border-zinc-400 cursor-pointer shrink-0"
                            >
                              {scriptCopied ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                              <span>{scriptCopied ? 'Copied' : 'Copy Script'}</span>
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
                <div className="space-y-7">
                  {/* Section 1: Theme & Appearance */}
                  <section className="space-y-4">
                    <h3 className="text-[10px] font-mono uppercase tracking-[0.16em] text-zinc-400 dark:text-zinc-500 font-semibold">
                      Appearance
                    </h3>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {(
                        [
                          {
                            id: 'system' as const,
                            label: 'Auto',
                            sub: 'System',
                            bg: '#f4f7fb',
                            surface: '#ffffff',
                            accent: '#2563eb',
                            ink: '#0f172a',
                            splitDarkBg: '#09090b',
                          },
                          {
                            id: 'studio' as const,
                            label: 'Studio',
                            sub: 'Cobalt',
                            bg: '#f4f7fb',
                            surface: '#ffffff',
                            accent: '#2563eb',
                            ink: '#0f172a',
                          },
                          {
                            id: 'light' as const,
                            label: 'Light',
                            sub: 'Ivory',
                            bg: '#fafaf9',
                            surface: '#ffffff',
                            accent: '#f59e0b',
                            ink: '#18181b',
                          },
                          {
                            id: 'dark' as const,
                            label: 'Dark',
                            sub: 'Obsidian',
                            bg: '#09090b',
                            surface: '#18181b',
                            accent: '#3b82f6',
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
                            className={`rounded-xl p-1.5 border text-left transition-all cursor-pointer ${
                              active
                                ? 'border-zinc-950 dark:border-white bg-zinc-50/70 dark:bg-zinc-900'
                                : 'border-zinc-200/80 dark:border-zinc-800/80 bg-transparent hover:border-zinc-300 dark:hover:border-zinc-700'
                            }`}
                          >
                            <div
                              className="h-9 rounded-lg p-1.5 flex flex-col justify-between border border-black/5 dark:border-white/10"
                              style={
                                'splitDarkBg' in swatch && swatch.splitDarkBg
                                  ? {
                                      background: `linear-gradient(120deg, ${swatch.bg} 50%, ${swatch.splitDarkBg} 50%)`,
                                    }
                                  : { backgroundColor: swatch.bg }
                              }
                            >
                              <div className="flex items-center justify-between">
                                <span className="w-4 h-1 rounded-full" style={{ backgroundColor: swatch.accent }} />
                                <span className="w-1.5 h-1.5 rounded-full opacity-40" style={{ backgroundColor: swatch.ink }} />
                              </div>
                              <div
                                className="h-3 rounded-sm px-1 flex items-center"
                                style={{ backgroundColor: swatch.surface }}
                              >
                                <span className="w-5 h-0.5 rounded-full opacity-45" style={{ backgroundColor: swatch.ink }} />
                              </div>
                            </div>
                            <div className="flex items-center justify-between gap-1 mt-1.5 px-0.5">
                              <div className="min-w-0">
                                <p className="text-[11px] font-semibold text-zinc-900 dark:text-white leading-tight truncate">
                                  {swatch.label}
                                </p>
                                <p className="text-[10px] text-zinc-500 dark:text-zinc-400 leading-tight truncate">
                                  {swatch.sub}
                                </p>
                              </div>
                              {active && <Check className="w-3 h-3 text-zinc-900 dark:text-white shrink-0" />}
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    <div className="divide-y divide-zinc-200/70 dark:divide-zinc-800/70 border-t border-b border-zinc-200/70 dark:border-zinc-800/70">
                      <MinimalRow
                        label="Lighting Intensity"
                        control={
                          <MinimalSegmented
                            value={neonGlowMode}
                            onChange={onChangeNeonGlowMode}
                            options={[
                              { id: 'full', label: 'Ambient' },
                              { id: 'subtle', label: 'Minimal' },
                            ]}
                          />
                        }
                      />
                      <MinimalRow
                        label="Text Scale"
                        control={
                          <MinimalSegmented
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
                      <MinimalRow
                        label="Motion"
                        control={
                          <MinimalSegmented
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

                  {/* Section 2: Cover Studio Defaults */}
                  <section className="space-y-2">
                    <h3 className="text-[10px] font-mono uppercase tracking-[0.16em] text-zinc-400 dark:text-zinc-500 font-semibold">
                      Cover Studio Defaults
                    </h3>
                    <div className="divide-y divide-zinc-200/70 dark:divide-zinc-800/70 border-t border-b border-zinc-200/70 dark:border-zinc-800/70">
                      <MinimalRow
                        label="Paper Size"
                        control={
                          <MinimalSegmented
                            value={defaultPaperSize}
                            onChange={onChangeDefaultPaperSize}
                            options={[
                              { id: 'a4', label: 'A4' },
                              { id: 'letter', label: 'Letter' },
                            ]}
                          />
                        }
                      />
                      <MinimalRow
                        label="QR Placement"
                        control={
                          <MinimalSegmented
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
                        <MinimalRow
                          label="Default Mode"
                          control={
                            <MinimalSegmented
                              value={defaultIncludeQr ? 'on' : 'off'}
                              onChange={(v) => onChangeDefaultIncludeQr(v === 'on')}
                              options={[
                                { id: 'on', label: 'QR Linked' },
                                { id: 'off', label: 'Clean Cover' },
                              ]}
                            />
                          }
                        />
                      )}
                    </div>
                  </section>

                  {/* Section 3: PaperLink AI & Audio */}
                  <section className="space-y-2">
                    <h3 className="text-[10px] font-mono uppercase tracking-[0.16em] text-zinc-400 dark:text-zinc-500 font-semibold">
                      Assistant &amp; Audio
                    </h3>
                    <div className="divide-y divide-zinc-200/70 dark:divide-zinc-800/70 border-t border-b border-zinc-200/70 dark:border-zinc-800/70">
                      <MinimalRow
                        label="Assistant Engine"
                        control={
                          <MinimalSegmented
                            value={aiDefaultSpeed}
                            onChange={onChangeAiDefaultSpeed}
                            options={[
                              { id: 'balanced', label: 'Smart' },
                              { id: 'fast', label: 'Fast' },
                            ]}
                          />
                        }
                      />
                      {onChangeChatbotStartMode && (
                        <MinimalRow
                          label="Dock Position"
                          control={
                            <MinimalSegmented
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
                        <MinimalRow
                          label="UI & Intro Sound"
                          control={
                            <MinimalSegmented
                              value={aiSoundEnabled ? 'on' : 'muted'}
                              onChange={(v) => onChangeAiSoundEnabled(v === 'on')}
                              options={[
                                { id: 'on', label: 'On' },
                                { id: 'muted', label: 'Muted' },
                              ]}
                            />
                          }
                        />
                      )}
                      {onChangeShowMiniRobot && (
                        <MinimalRow
                          label="Top-Bar Companion"
                          control={
                            <MinimalSegmented
                              value={showMiniRobot ? 'show' : 'hide'}
                              onChange={(v) => onChangeShowMiniRobot(v === 'show')}
                              options={[
                                { id: 'show', label: 'Visible' },
                                { id: 'hide', label: 'Hidden' },
                              ]}
                            />
                          }
                        />
                      )}
                    </div>
                  </section>

                  {/* Section 4: Account & Drive */}
                  <section className="space-y-2.5">
                    <h3 className="text-[10px] font-mono uppercase tracking-[0.16em] text-zinc-400 dark:text-zinc-500 font-semibold">
                      Account &amp; Google Drive
                    </h3>

                    <div className="rounded-xl border border-zinc-200/80 dark:border-zinc-800 p-3 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        {user?.photoURL ? (
                          <img
                            src={user.photoURL}
                            alt={user.displayName || 'Account'}
                            referrerPolicy="no-referrer"
                            className="w-8 h-8 rounded-full object-cover border border-zinc-200 dark:border-zinc-700 shrink-0"
                          />
                        ) : (
                          <span className="w-8 h-8 rounded-full bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex items-center justify-center shrink-0">
                            <HardDrive className="w-3.5 h-3.5 text-zinc-500 dark:text-zinc-400" />
                          </span>
                        )}
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-zinc-900 dark:text-white truncate">
                            {user ? user.email || user.displayName || 'Google Account' : 'Not signed in'}
                          </p>
                          <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                            {user
                              ? accessToken
                                ? 'Drive connected'
                                : 'Drive permission not granted'
                              : 'Sign in to sync profile & presets'}
                          </p>
                        </div>
                      </div>

                      {user ? (
                        <button
                          type="button"
                          onClick={onReconnectWithConsent}
                          disabled={isLoggingIn}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 hover:border-zinc-400 text-[11px] font-medium text-zinc-800 dark:text-zinc-200 cursor-pointer whitespace-nowrap shrink-0 transition-colors disabled:opacity-50"
                        >
                          <RefreshCw className={`w-3 h-3 ${isLoggingIn ? 'animate-spin' : ''}`} />
                          <span>{accessToken ? 'Reconnect' : 'Connect'}</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={onLogin}
                          disabled={isLoggingIn}
                          className="px-3.5 py-1.5 rounded-lg bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-[11px] font-semibold cursor-pointer whitespace-nowrap shrink-0 hover:opacity-90 transition-opacity disabled:opacity-50"
                        >
                          {isLoggingIn ? 'Signing in...' : 'Sign in'}
                        </button>
                      )}
                    </div>
                  </section>

                  {/* Quiet Footer Actions */}
                  <section className="pt-2 border-t border-zinc-200/70 dark:border-zinc-800/70 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onStartTutorial();
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 text-[11px] font-medium text-zinc-700 dark:text-zinc-300 hover:border-zinc-400 cursor-pointer transition-colors"
                    >
                      <GraduationCap className="w-3.5 h-3.5" />
                      <span>Guide</span>
                    </button>

                    {onClearDrafts && (
                      <button
                        type="button"
                        onClick={handleClearDraftsClick}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 text-[11px] font-medium text-zinc-700 dark:text-zinc-300 hover:border-zinc-400 cursor-pointer transition-colors"
                      >
                        {draftsCleared ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-500" />
                            <span>Cleared</span>
                          </>
                        ) : (
                          <>
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Clear Draft</span>
                          </>
                        )}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={onResetPreferences}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 text-[11px] font-medium text-zinc-600 dark:text-zinc-400 hover:text-red-600 hover:border-red-300 dark:hover:border-red-800 cursor-pointer transition-colors"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Reset</span>
                    </button>

                    <a
                      href="https://chromewebstore.google.com/detail/paperlink-mini-pdf-image/hihihdajfamblhemnmboanfdfegfhocj"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="ml-auto inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-[11px] font-medium hover:opacity-90 transition-opacity"
                    >
                      <Puzzle className="w-3 h-3" />
                      <span>Chrome Extension</span>
                      <ExternalLink className="w-2.5 h-2.5" />
                    </a>

                    {onOpenConsentSettings && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenConsentSettings();
                        }}
                        className="w-full pt-2 inline-flex items-center gap-1.5 text-[11px] text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white cursor-pointer transition-colors"
                      >
                        <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>Cookie &amp; privacy settings</span>
                      </button>
                    )}
                  </section>
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
