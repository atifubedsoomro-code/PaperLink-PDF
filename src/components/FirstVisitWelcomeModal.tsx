import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Briefcase,
  Building2,
  Check,
  Code2,
  Compass,
  Eraser,
  FileSpreadsheet,
  FileText,
  Film,
  Globe,
  GraduationCap,
  HardDrive,
  Landmark,
  Palette,
  QrCode,
  Receipt,
  Search,
  Shield,
  Sparkles,
  UserCheck,
  UserRound,
  Users,
  Video,
  Wrench,
  X,
} from 'lucide-react';
import {
  DAILY_TOOL_OPTIONS,
  DISCOVERY_SOURCE_OPTIONS,
  VISITOR_ROLE_OPTIONS,
  VisitorDeviceType,
  WelcomeCardAction,
  WelcomeCardConfig,
} from '../types';
import {
  DEFAULT_WELCOME_CARD_CONFIG,
  submitVisitorEngagement,
} from '../firebase';
import { PaperLinkLogo } from './PaperLinkLogo';
import { prefersReducedMotion, useAccessibleModal } from '../hooks/useAccessibleModal';

export const WELCOME_SEEN_STORAGE_KEY = 'paperlink_welcome_seen_v1';

interface WelcomeCornerPromptProps {
  isOpen: boolean;
  config?: WelcomeCardConfig;
  isPreview?: boolean;
  onStartSetup: () => void;
  onDismiss: () => void;
}

interface FirstVisitWelcomeModalProps {
  isOpen: boolean;
  config?: WelcomeCardConfig;
  isPreview?: boolean;
  onExploreMarketing: () => void;
  onContinueToDocuments: () => void;
  onDismiss: () => void;
}

type OnboardingStep = 1 | 2 | 3 | 4;

const STEP_META: ReadonlyArray<{
  step: OnboardingStep;
  shortTitle: string;
  label: string;
}> = [
  { step: 1, shortTitle: 'Name', label: 'Your Name' },
  { step: 2, shortTitle: 'Role', label: 'Your Role' },
  { step: 3, shortTitle: 'Source', label: 'Where You Found Us' },
  { step: 4, shortTitle: 'Daily Tools', label: 'Daily Workflow' },
];

const ROLE_ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  Student: GraduationCap,
  Officer: Shield,
  Teacher: Award,
  Government: Landmark,
  'Office / Corporate': Building2,
  'Business / Freelancer': Briefcase,
  'Designer / Creator': Palette,
  'IT / Developer': Code2,
  'Prefer not to say': UserRound,
};

const SOURCE_ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  'Google Search': Search,
  YouTube: Video,
  LinkedIn: Briefcase,
  'Instagram / TikTok': Sparkles,
  'Friend / Colleague': Users,
  'GitHub / Product Hunt': Code2,
  'Website / Blog': Globe,
  Other: Compass,
};

const TOOL_ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  'QR Cover Studio': QrCode,
  'Invoices & 80mm Receipts': Receipt,
  'PDF Edit, Merge & Compress': FileText,
  'Word / Excel / PPT Converters': FileSpreadsheet,
  'Company Letterhead & CV': Building2,
  'BG Remover & Passport Photo': Eraser,
  'Video Watermark & HD Enhancer': Film,
  'AI Writing, OCR & Translator': Sparkles,
  'Google Drive Sync': HardDrive,
};

function detectDeviceType(): VisitorDeviceType {
  if (typeof window === 'undefined') return 'desktop';
  const width = window.innerWidth;
  if (width < 640) return 'mobile';
  if (width < 1024) return 'tablet';
  return 'desktop';
}

function buildPersonalizedGreeting(template: string, rawName: string): string {
  const safeTemplate = (template || DEFAULT_WELCOME_CARD_CONFIG.headlineTemplate).trim();
  const cleanName = rawName.trim();
  if (!safeTemplate.includes('{name}')) {
    return cleanName ? `${safeTemplate} — ${cleanName}` : safeTemplate;
  }
  if (cleanName) {
    return safeTemplate.replace(/\{name\}/g, cleanName);
  }
  return safeTemplate
    .replace(/,\s*\{name\}/g, '')
    .replace(/\{name\}/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function writeSeenCookieState(
  action: WelcomeCardAction,
  visitorName: string,
  role: string,
  dailyTools: string[] = []
) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      WELCOME_SEEN_STORAGE_KEY,
      JSON.stringify({
        seenAt: Date.now(),
        action,
        visitorName,
        role,
        dailyTools,
      })
    );
  } catch {
    // ignore storage quota errors
  }
}

/**
 * Compact, non-blocking top-left arrival prompt.
 * Never obscures landing page content; invites the visitor to launch the full-screen 4-step setup.
 */
export const WelcomeCornerPrompt: React.FC<WelcomeCornerPromptProps> = ({
  isOpen,
  config = DEFAULT_WELCOME_CARD_CONFIG,
  isPreview = false,
  onStartSetup,
  onDismiss,
}) => {
  const reducedMotion = prefersReducedMotion();

  const handleDismiss = () => {
    if (!isPreview) {
      writeSeenCookieState('dismissed', 'Guest', 'Prefer not to say', []);
      void submitVisitorEngagement({
        visitorName: 'Guest',
        sourceCategory: 'Direct / Unspecified',
        sourceDetail: 'Dismissed top-left corner prompt',
        role: 'Prefer not to say',
        dailyTools: [],
        dailyToolsNote: '',
        action: 'dismissed',
        deviceType: detectDeviceType(),
        entryPath: typeof window !== 'undefined' ? window.location.pathname || '/' : '/',
      });
    }
    onDismiss();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.aside
          key="welcome-corner-prompt"
          role="region"
          aria-label="Set up PaperLink personal welcome"
          data-welcome-corner-prompt="true"
          initial={reducedMotion ? { opacity: 1 } : { opacity: 0, x: -16, y: -8 }}
          animate={{ opacity: 1, x: 0, y: 0 }}
          exit={reducedMotion ? { opacity: 0 } : { opacity: 0, x: -12, y: -6 }}
          transition={{ duration: reducedMotion ? 0.01 : 0.24, ease: [0.22, 1, 0.36, 1] }}
          className="no-print fixed top-[68px] sm:top-[78px] left-2.5 sm:left-5 z-40 w-[calc(100vw-1.25rem)] max-w-[332px] rounded-2xl border border-blue-200/90 dark:border-sky-400/25 bg-white/95 dark:bg-[#0b101d]/95 backdrop-blur-xl shadow-[0_18px_40px_-14px_rgba(15,23,42,0.28)] dark:shadow-[0_22px_52px_-16px_rgba(0,0,0,0.8)] overflow-hidden"
        >
          <div
            aria-hidden="true"
            className="h-1 w-full bg-[linear-gradient(90deg,#2563eb,#38bdf8,#6366f1)]"
          />

          <div className="p-3 sm:p-3.5 flex items-start gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-blue-600/10 dark:bg-sky-400/15 border border-blue-500/20 dark:border-sky-400/25 flex items-center justify-center shrink-0 mt-0.5">
              <PaperLinkLogo size="xs" />
            </div>

            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-extrabold tracking-tight text-slate-950 dark:text-white leading-snug">
                    {config.requireName
                      ? 'Set up your PaperLink workspace'
                      : 'Will you introduce yourself?'}
                  </p>
                  <p className="text-[11px] text-slate-600 dark:text-zinc-300 leading-snug mt-0.5">
                    Quick 4-step PaperLink setup — takes 20 seconds.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleDismiss}
                  aria-label="Dismiss PaperLink setup prompt"
                  className="w-7 h-7 -mr-1 -mt-0.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:text-zinc-400 dark:hover:text-white dark:hover:bg-white/10 inline-flex items-center justify-center transition-colors cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onStartSetup}
                  className="min-h-[34px] flex-1 px-3 py-1.5 rounded-xl bg-[linear-gradient(135deg,#2563eb,#1d4ed8)] hover:brightness-110 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shadow-[0_8px_20px_-8px_rgba(37,99,235,0.65)] transition-all cursor-pointer"
                >
                  <span>Set Up PaperLink</span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                </button>
                <button
                  type="button"
                  onClick={handleDismiss}
                  className="min-h-[34px] px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-white/12 bg-slate-50 hover:bg-slate-100 dark:bg-white/5 dark:hover:bg-white/10 text-slate-600 dark:text-zinc-300 text-xs font-semibold transition-colors cursor-pointer shrink-0"
                >
                  Later
                </button>
              </div>
            </div>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
};

/**
 * Full-Screen 4-Step Professional Onboarding Wizard
 * Step 1: Name
 * Step 2: Role?
 * Step 3: Where did you hear about us?
 * Step 4: What tools do you use in your daily life? -> Continue or Explore /marketing
 */
export const FirstVisitWelcomeModal: React.FC<FirstVisitWelcomeModalProps> = ({
  isOpen,
  config = DEFAULT_WELCOME_CARD_CONFIG,
  isPreview = false,
  onExploreMarketing,
  onContinueToDocuments,
  onDismiss,
}) => {
  const [step, setStep] = useState<OnboardingStep>(1);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [visitorName, setVisitorName] = useState('');
  const [role, setRole] = useState<string>('');
  const [sourceCategory, setSourceCategory] = useState<string>('');
  const [sourceDetail, setSourceDetail] = useState('');
  const [dailyTools, setDailyTools] = useState<string[]>([]);
  const [dailyToolsNote, setDailyToolsNote] = useState('');
  const [nameError, setNameError] = useState<string | null>(null);
  const [submittingAction, setSubmittingAction] = useState<WelcomeCardAction | null>(null);

  const reducedMotion = prefersReducedMotion();

  const handleCloseWizard = () => {
    if (submittingAction) return;
    if (!isPreview) {
      const cleanName = visitorName.trim() || 'Guest';
      const resolvedRole = role || 'Prefer not to say';
      writeSeenCookieState('dismissed', cleanName, resolvedRole, dailyTools);
      void submitVisitorEngagement({
        visitorName: cleanName,
        sourceCategory:
          sourceCategory || (sourceDetail.trim() ? 'Website / Blog' : 'Direct / Unspecified'),
        sourceDetail: sourceDetail.trim(),
        role: resolvedRole,
        dailyTools,
        dailyToolsNote: dailyToolsNote.trim(),
        action: 'dismissed',
        deviceType: detectDeviceType(),
        entryPath: typeof window !== 'undefined' ? window.location.pathname || '/' : '/',
      });
    }
    onDismiss();
  };

  const modalRef = useAccessibleModal(isOpen, handleCloseWizard, { autoFocus: true });

  useEffect(() => {
    if (isOpen) {
      setStep(1);
      setDirection(1);
      setNameError(null);
      setSubmittingAction(null);
    }
  }, [isOpen]);

  const greetingText = useMemo(
    () => buildPersonalizedGreeting(config.headlineTemplate, visitorName),
    [config.headlineTemplate, visitorName]
  );

  const selectedSourceOption = useMemo(
    () => DISCOVERY_SOURCE_OPTIONS.find((opt) => opt.id === sourceCategory),
    [sourceCategory]
  );

  const goToStep = (next: OnboardingStep) => {
    if (next > 1 && config.requireName && !visitorName.trim()) {
      setNameError('Please enter your name before continuing.');
      setDirection(-1);
      setStep(1);
      return;
    }
    setNameError(null);
    setDirection(next >= step ? 1 : -1);
    setStep(next);
  };

  const handleNext = () => {
    if (step === 1 && config.requireName && !visitorName.trim()) {
      setNameError('Please enter your name to continue.');
      return;
    }
    setNameError(null);
    if (step < 4) {
      setDirection(1);
      setStep((step + 1) as OnboardingStep);
    }
  };

  const handleBack = () => {
    if (step > 1) {
      setNameError(null);
      setDirection(-1);
      setStep((step - 1) as OnboardingStep);
    }
  };

  const toggleDailyTool = (toolId: string) => {
    setDailyTools((prev) =>
      prev.includes(toolId)
        ? prev.filter((item) => item !== toolId)
        : prev.length < 15
          ? [...prev, toolId]
          : prev
    );
  };

  const handleFinish = async (action: 'explore-marketing' | 'continue-docs') => {
    const trimmedName = visitorName.trim();
    if (config.requireName && !trimmedName) {
      setNameError('Please enter your name to finish setup.');
      setDirection(-1);
      setStep(1);
      return;
    }

    setNameError(null);
    setSubmittingAction(action);

    const resolvedName = trimmedName || 'Guest';
    const resolvedSourceCategory =
      sourceCategory || (sourceDetail.trim() ? 'Website / Blog' : 'Direct / Unspecified');
    const resolvedRole = role || 'Prefer not to say';

    if (!isPreview) {
      writeSeenCookieState(action, resolvedName, resolvedRole, dailyTools);
      try {
        await submitVisitorEngagement({
          visitorName: resolvedName,
          sourceCategory: resolvedSourceCategory,
          sourceDetail: sourceDetail.trim(),
          role: resolvedRole,
          dailyTools,
          dailyToolsNote: dailyToolsNote.trim(),
          action,
          deviceType: detectDeviceType(),
          entryPath: typeof window !== 'undefined' ? window.location.pathname || '/' : '/',
        });
      } catch {
        // Non-blocking: local copy & user route continue smoothly
      }
    }

    setSubmittingAction(null);
    if (action === 'explore-marketing') {
      onExploreMarketing();
    } else {
      onContinueToDocuments();
    }
  };

  const progressPct = (step / 4) * 100;

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="fullscreen-onboarding-wizard"
          ref={modalRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="paperlink-wizard-title"
          aria-describedby="paperlink-wizard-desc"
          tabIndex={-1}
          data-welcome-card="true"
          initial={reducedMotion ? { opacity: 1 } : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={reducedMotion ? { opacity: 0 } : { opacity: 0 }}
          transition={{ duration: reducedMotion ? 0.01 : 0.22 }}
          className="no-print fixed inset-0 z-[80] bg-slate-50 dark:bg-[#050811] text-slate-900 dark:text-zinc-100 flex flex-col overflow-hidden focus:outline-none"
        >
          {/* Ambient Top Grid + Subtle Cobalt Halo */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-[0.4] dark:opacity-[0.22]"
            style={{
              backgroundImage:
                'linear-gradient(to right, rgba(148,163,184,0.12) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.12) 1px, transparent 1px)',
              backgroundSize: '48px 48px',
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 -top-28 w-[680px] h-[360px] -translate-x-1/2 rounded-full blur-3xl opacity-25 dark:opacity-30"
            style={{
              background:
                'radial-gradient(circle, rgba(37,99,235,0.42) 0%, rgba(56,189,248,0.2) 50%, transparent 72%)',
            }}
          />

          {/* Top Progress Bar */}
          <div className="relative z-10 h-1.5 w-full bg-slate-200/80 dark:bg-white/8 shrink-0">
            <motion.div
              className="h-full bg-[linear-gradient(90deg,#2563eb,#38bdf8,#6366f1)]"
              initial={false}
              animate={{ width: `${progressPct}%` }}
              transition={{ duration: reducedMotion ? 0.01 : 0.28, ease: [0.22, 1, 0.36, 1] }}
            />
          </div>

          {/* Full-Screen Header Rail */}
          <header className="relative z-10 border-b border-slate-200/85 dark:border-white/10 bg-white/85 dark:bg-[#080c18]/85 backdrop-blur-xl px-4 sm:px-8 py-3.5 shrink-0">
            <div className="max-w-5xl mx-auto flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <PaperLinkLogo size="md" showWordmark />
                <span className="hidden sm:inline-block h-4 w-px bg-slate-200 dark:bg-white/15" />
                <span className="hidden sm:inline text-xs font-semibold text-blue-600 dark:text-sky-400 whitespace-nowrap">
                  {isPreview ? 'Admin Live Preview · 4-Step Onboarding' : 'Personalize Your Workspace'}
                </span>
              </div>

              {/* Clickable Desktop Stepper */}
              <nav aria-label="Onboarding steps" className="hidden md:flex items-center gap-1.5">
                {STEP_META.map((item) => {
                  const active = step === item.step;
                  const done = step > item.step;
                  return (
                    <button
                      key={item.step}
                      type="button"
                      onClick={() => goToStep(item.step)}
                      aria-current={active ? 'step' : undefined}
                      className={`px-3 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                        active
                          ? 'border-blue-600 bg-blue-600 text-white dark:border-sky-400 dark:bg-sky-400 dark:text-slate-950 shadow-xs'
                          : done
                            ? 'border-emerald-300/80 dark:border-emerald-500/35 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300'
                            : 'border-slate-200 dark:border-white/10 bg-white/70 dark:bg-white/5 text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      <span className="tabular-nums font-mono text-[11px]">
                        {done ? '✓' : item.step}
                      </span>
                      <span>{item.shortTitle}</span>
                    </button>
                  );
                })}
              </nav>

              <div className="flex items-center gap-2 shrink-0">
                <span className="md:hidden text-xs font-mono font-bold text-blue-600 dark:text-sky-400 tabular-nums">
                  Step {step}/4
                </span>
                <button
                  type="button"
                  onClick={handleCloseWizard}
                  aria-label="Skip onboarding and return to documents"
                  className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-white/12 bg-white dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10 text-slate-600 dark:text-zinc-300 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <span className="hidden sm:inline">Skip Setup</span>
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          </header>

          {/* Center Scrollable Step Stage */}
          <main className="relative z-10 flex-1 overflow-y-auto px-4 sm:px-8 py-6 sm:py-10 flex flex-col">
            <div className="max-w-4xl w-full mx-auto my-auto">
              <AnimatePresence mode="wait" custom={direction}>
                {step === 1 && (
                  <motion.section
                    key="wizard-step-1"
                    custom={direction}
                    initial={reducedMotion ? { opacity: 1 } : { opacity: 0, x: direction * 28 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={reducedMotion ? { opacity: 0 } : { opacity: 0, x: direction * -28 }}
                    transition={{ duration: reducedMotion ? 0.01 : 0.22, ease: [0.22, 1, 0.36, 1] }}
                    className="rounded-3xl border border-slate-200/95 dark:border-white/12 bg-white/95 dark:bg-[#0b101d]/95 p-6 sm:p-10 shadow-[0_24px_70px_-24px_rgba(15,23,42,0.2)] space-y-6"
                  >
                    <div className="space-y-2">
                      <p className="text-xs font-mono font-bold uppercase tracking-widest text-blue-600 dark:text-sky-400">
                        Step 1 of 4 · Introduction
                      </p>
                      <h2
                        id="paperlink-wizard-title"
                        className="text-2xl sm:text-4xl font-extrabold tracking-tight text-slate-950 dark:text-white leading-tight"
                      >
                        {greetingText}
                      </h2>
                      <p
                        id="paperlink-wizard-desc"
                        className="text-sm sm:text-base text-slate-600 dark:text-zinc-300 leading-relaxed max-w-2xl"
                      >
                        {config.subtext || DEFAULT_WELCOME_CARD_CONFIG.subtext}
                      </p>
                    </div>

                    <div className="space-y-3 pt-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label
                          htmlFor="wizard-visitor-name"
                          className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-zinc-200"
                        >
                          What should we call you?{' '}
                          <span className="font-normal normal-case text-slate-500 dark:text-zinc-400">
                            {config.requireName ? '(required)' : '(optional)'}
                          </span>
                        </label>
                        {visitorName.trim() && (
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-600 dark:text-sky-400">
                            <UserCheck className="w-4 h-4" />
                            <span>Hi {visitorName.trim()}! Nice to meet you.</span>
                          </span>
                        )}
                      </div>

                      <input
                        id="wizard-visitor-name"
                        type="text"
                        maxLength={80}
                        value={visitorName}
                        onChange={(e) => {
                          setVisitorName(e.target.value);
                          if (nameError) setNameError(null);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleNext();
                          }
                        }}
                        placeholder="Enter your name (e.g., Ayesha, Hamza, Dr. Khan)..."
                        className={`w-full px-4 py-3.5 rounded-2xl border text-base sm:text-lg font-medium bg-slate-50/80 dark:bg-[#070912] text-slate-950 dark:text-white placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:ring-2 transition-all ${
                          nameError
                            ? 'border-rose-500 focus:ring-rose-500/30'
                            : 'border-slate-200 dark:border-white/12 focus:border-blue-500 focus:ring-blue-500/25'
                        }`}
                      />
                      {nameError && (
                        <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                          {nameError}
                        </p>
                      )}
                    </div>
                  </motion.section>
                )}

                {step === 2 && (
                  <motion.section
                    key="wizard-step-2"
                    custom={direction}
                    initial={reducedMotion ? { opacity: 1 } : { opacity: 0, x: direction * 28 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={reducedMotion ? { opacity: 0 } : { opacity: 0, x: direction * -28 }}
                    transition={{ duration: reducedMotion ? 0.01 : 0.22, ease: [0.22, 1, 0.36, 1] }}
                    className="rounded-3xl border border-slate-200/95 dark:border-white/12 bg-white/95 dark:bg-[#0b101d]/95 p-6 sm:p-9 shadow-[0_24px_70px_-24px_rgba(15,23,42,0.2)] space-y-5"
                  >
                    <div className="space-y-1.5">
                      <p className="text-xs font-mono font-bold uppercase tracking-widest text-blue-600 dark:text-sky-400">
                        Step 2 of 4 · Your Role
                      </p>
                      <h2
                        id="paperlink-wizard-title"
                        className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-950 dark:text-white"
                      >
                        {visitorName.trim()
                          ? `What best describes your role, ${visitorName.trim()}?`
                          : 'What is your role?'}
                      </h2>
                      <p
                        id="paperlink-wizard-desc"
                        className="text-sm text-slate-600 dark:text-zinc-300"
                      >
                        Choose the option that matches how you prepare, sign, or share documents.
                      </p>
                    </div>

                    <div
                      role="group"
                      aria-label="Visitor role options"
                      className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3"
                    >
                      {VISITOR_ROLE_OPTIONS.map((opt) => {
                        const selected = role === opt.id;
                        const Icon = ROLE_ICON_MAP[opt.id] || UserRound;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            aria-pressed={selected}
                            onClick={() => setRole(selected ? '' : opt.id)}
                            className={`group text-left p-4 rounded-2xl border transition-all cursor-pointer flex items-start gap-3 ${
                              selected
                                ? 'border-blue-600 bg-blue-50/90 dark:border-sky-400 dark:bg-sky-950/35 ring-2 ring-blue-500/20'
                                : 'border-slate-200 dark:border-white/10 bg-slate-50/70 hover:bg-slate-100/80 dark:bg-[#070912] dark:hover:bg-white/[0.04]'
                            }`}
                          >
                            <div
                              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border transition-colors ${
                                selected
                                  ? 'bg-blue-600 border-blue-600 text-white dark:bg-sky-400 dark:border-sky-400 dark:text-slate-950'
                                  : 'bg-white dark:bg-white/5 border-slate-200 dark:border-white/10 text-slate-600 dark:text-zinc-300'
                              }`}
                            >
                              <Icon className="w-4 h-4" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-sm font-bold text-slate-950 dark:text-white truncate">
                                  {opt.label}
                                </span>
                                {selected && (
                                  <Check className="w-4 h-4 text-blue-600 dark:text-sky-400 shrink-0" />
                                )}
                              </div>
                              {opt.subtitle && (
                                <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5 leading-snug">
                                  {opt.subtitle}
                                </p>
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </motion.section>
                )}

                {step === 3 && (
                  <motion.section
                    key="wizard-step-3"
                    custom={direction}
                    initial={reducedMotion ? { opacity: 1 } : { opacity: 0, x: direction * 28 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={reducedMotion ? { opacity: 0 } : { opacity: 0, x: direction * -28 }}
                    transition={{ duration: reducedMotion ? 0.01 : 0.22, ease: [0.22, 1, 0.36, 1] }}
                    className="rounded-3xl border border-slate-200/95 dark:border-white/12 bg-white/95 dark:bg-[#0b101d]/95 p-6 sm:p-9 shadow-[0_24px_70px_-24px_rgba(15,23,42,0.2)] space-y-5"
                  >
                    <div className="space-y-1.5">
                      <p className="text-xs font-mono font-bold uppercase tracking-widest text-blue-600 dark:text-sky-400">
                        Step 3 of 4 · Discovery
                      </p>
                      <h2
                        id="paperlink-wizard-title"
                        className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-950 dark:text-white"
                      >
                        Where did you hear about us?
                      </h2>
                      <p
                        id="paperlink-wizard-desc"
                        className="text-sm text-slate-600 dark:text-zinc-300"
                      >
                        Select the search engine, website, social post, or person who introduced you to PaperLink.
                      </p>
                    </div>

                    <div
                      role="group"
                      aria-label="Discovery source options"
                      className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5"
                    >
                      {DISCOVERY_SOURCE_OPTIONS.map((opt) => {
                        const selected = sourceCategory === opt.id;
                        const Icon = SOURCE_ICON_MAP[opt.id] || Globe;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            aria-pressed={selected}
                            onClick={() => setSourceCategory(selected ? '' : opt.id)}
                            className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer flex items-center gap-2.5 ${
                              selected
                                ? 'border-blue-600 bg-blue-50/90 dark:border-sky-400 dark:bg-sky-950/35 ring-2 ring-blue-500/20'
                                : 'border-slate-200 dark:border-white/10 bg-slate-50/70 hover:bg-slate-100/80 dark:bg-[#070912] dark:hover:bg-white/[0.04]'
                            }`}
                          >
                            <Icon
                              className={`w-4 h-4 shrink-0 ${
                                selected
                                  ? 'text-blue-600 dark:text-sky-400'
                                  : 'text-slate-500 dark:text-zinc-400'
                              }`}
                            />
                            <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white flex-1 truncate">
                              {opt.label}
                            </span>
                            {selected && (
                              <Check className="w-4 h-4 text-blue-600 dark:text-sky-400 shrink-0" />
                            )}
                          </button>
                        );
                      })}
                    </div>

                    <div className="space-y-1.5 pt-1">
                      <label
                        htmlFor="wizard-source-detail"
                        className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-zinc-200"
                      >
                        Exact Website URL, Video, or Note{' '}
                        <span className="font-normal normal-case text-slate-500 dark:text-zinc-400">
                          (optional)
                        </span>
                      </label>
                      <input
                        id="wizard-source-detail"
                        type="text"
                        maxLength={240}
                        value={sourceDetail}
                        onChange={(e) => setSourceDetail(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleNext();
                          }
                        }}
                        placeholder={
                          selectedSourceOption?.placeholder ||
                          'Paste website URL, blog name, channel, or referral note...'
                        }
                        className="w-full px-4 py-3 rounded-2xl border border-slate-200 dark:border-white/12 bg-slate-50/80 dark:bg-[#070912] text-sm text-slate-950 dark:text-white placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/25 transition-all"
                      />
                    </div>
                  </motion.section>
                )}

                {step === 4 && (
                  <motion.section
                    key="wizard-step-4"
                    custom={direction}
                    initial={reducedMotion ? { opacity: 1 } : { opacity: 0, x: direction * 28 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={reducedMotion ? { opacity: 0 } : { opacity: 0, x: direction * -28 }}
                    transition={{ duration: reducedMotion ? 0.01 : 0.22, ease: [0.22, 1, 0.36, 1] }}
                    className="rounded-3xl border border-slate-200/95 dark:border-white/12 bg-white/95 dark:bg-[#0b101d]/95 p-6 sm:p-9 shadow-[0_24px_70px_-24px_rgba(15,23,42,0.2)] space-y-5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1.5">
                        <p className="text-xs font-mono font-bold uppercase tracking-widest text-blue-600 dark:text-sky-400">
                          Step 4 of 4 · Daily Workflow
                        </p>
                        <h2
                          id="paperlink-wizard-title"
                          className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-950 dark:text-white"
                        >
                          What tools do you use in your daily life?
                        </h2>
                        <p
                          id="paperlink-wizard-desc"
                          className="text-sm text-slate-600 dark:text-zinc-300"
                        >
                          Pick everything you handle regularly so we can tailor PaperLink around your work.
                        </p>
                      </div>
                      <span className="text-xs font-mono font-bold text-blue-600 dark:text-sky-400 tabular-nums pt-1">
                        {dailyTools.length} selected
                      </span>
                    </div>

                    <div
                      role="group"
                      aria-label="Daily workflow tools"
                      className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5"
                    >
                      {DAILY_TOOL_OPTIONS.map((tool) => {
                        const selected = dailyTools.includes(tool.id);
                        const Icon = TOOL_ICON_MAP[tool.id] || Wrench;
                        return (
                          <button
                            key={tool.id}
                            type="button"
                            aria-pressed={selected}
                            onClick={() => toggleDailyTool(tool.id)}
                            className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer flex items-start gap-3 ${
                              selected
                                ? 'border-blue-600 bg-blue-50/90 dark:border-sky-400 dark:bg-sky-950/35 ring-2 ring-blue-500/20'
                                : 'border-slate-200 dark:border-white/10 bg-slate-50/70 hover:bg-slate-100/80 dark:bg-[#070912] dark:hover:bg-white/[0.04]'
                            }`}
                          >
                            <div
                              className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 border ${
                                selected
                                  ? 'bg-blue-600 border-blue-600 text-white dark:bg-sky-400 dark:border-sky-400 dark:text-slate-950'
                                  : 'bg-white dark:bg-white/5 border-slate-200 dark:border-white/10 text-slate-600 dark:text-zinc-300'
                              }`}
                            >
                              <Icon className="w-4 h-4" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-start justify-between gap-1.5">
                                <span className="text-xs sm:text-sm font-bold text-slate-950 dark:text-white leading-snug">
                                  {tool.label}
                                </span>
                                <span
                                  aria-hidden="true"
                                  className={`w-4 h-4 rounded-md border flex items-center justify-center shrink-0 mt-0.5 ${
                                    selected
                                      ? 'border-blue-600 bg-blue-600 text-white dark:border-sky-400 dark:bg-sky-400 dark:text-slate-950'
                                      : 'border-slate-300 dark:border-white/20'
                                  }`}
                                >
                                  {selected && <Check className="w-3 h-3" />}
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5">
                                {tool.category}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="wizard-daily-tools-note"
                        className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-zinc-200"
                      >
                        Other software or daily tools you rely on{' '}
                        <span className="font-normal normal-case text-slate-500 dark:text-zinc-400">
                          (optional)
                        </span>
                      </label>
                      <input
                        id="wizard-daily-tools-note"
                        type="text"
                        maxLength={200}
                        value={dailyToolsNote}
                        onChange={(e) => setDailyToolsNote(e.target.value)}
                        placeholder="e.g., WhatsApp Business, Word, Excel billing sheets, Canva, Adobe Acrobat..."
                        className="w-full px-4 py-2.5 rounded-2xl border border-slate-200 dark:border-white/12 bg-slate-50/80 dark:bg-[#070912] text-sm text-slate-950 dark:text-white placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/25 transition-all"
                      />
                    </div>

                    {/* Concise Live Recap Before Choosing Destination */}
                    <div className="rounded-2xl border border-slate-200/85 dark:border-white/10 bg-slate-50/80 dark:bg-[#070912] px-4 py-3 text-xs text-slate-600 dark:text-zinc-300 flex flex-wrap items-center gap-x-4 gap-y-1">
                      <span>
                        <strong className="text-slate-900 dark:text-white">Name:</strong>{' '}
                        {visitorName.trim() || 'Guest'}
                      </span>
                      <span>
                        <strong className="text-slate-900 dark:text-white">Role:</strong>{' '}
                        {role || 'Prefer not to say'}
                      </span>
                      <span>
                        <strong className="text-slate-900 dark:text-white">Found via:</strong>{' '}
                        {sourceCategory || 'Direct / Unspecified'}
                      </span>
                      <span>
                        <strong className="text-slate-900 dark:text-white">Daily tools:</strong>{' '}
                        {dailyTools.length > 0 ? dailyTools.slice(0, 3).join(', ') : 'General'}
                        {dailyTools.length > 3 ? ` +${dailyTools.length - 3}` : ''}
                      </span>
                    </div>
                  </motion.section>
                )}
              </AnimatePresence>
            </div>
          </main>

          {/* Bottom Persistent Navigation Bar */}
          <footer className="relative z-10 border-t border-slate-200/85 dark:border-white/10 bg-white/90 dark:bg-[#080c18]/90 backdrop-blur-xl px-4 sm:px-8 py-3.5 shrink-0">
            <div className="max-w-4xl mx-auto flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
              <div>
                {step > 1 ? (
                  <button
                    type="button"
                    onClick={handleBack}
                    disabled={submittingAction !== null}
                    className="w-full sm:w-auto min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 hover:bg-slate-100 dark:bg-white/5 dark:hover:bg-white/10 text-slate-800 dark:text-zinc-100 text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4 shrink-0" />
                    <span>Back</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleCloseWizard}
                    disabled={submittingAction !== null}
                    className="w-full sm:w-auto min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 hover:bg-slate-100 dark:bg-white/5 dark:hover:bg-white/10 text-slate-700 dark:text-zinc-200 text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <span>No, Continue to Documents</span>
                  </button>
                )}
              </div>

              {step < 4 ? (
                <button
                  type="button"
                  onClick={handleNext}
                  className="min-h-[44px] px-6 py-2.5 rounded-xl bg-[linear-gradient(135deg,#2563eb,#1d4ed8)] hover:brightness-110 text-white text-xs sm:text-sm font-bold shadow-[0_12px_28px_-10px_rgba(37,99,235,0.65)] inline-flex items-center justify-center gap-2 transition-all cursor-pointer"
                >
                  <span>Next: {STEP_META[step].shortTitle}</span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </button>
              ) : (
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                  <button
                    type="button"
                    disabled={submittingAction !== null}
                    onClick={() => void handleFinish('continue-docs')}
                    className="min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 hover:bg-slate-100 dark:bg-white/5 dark:hover:bg-white/10 text-slate-800 dark:text-zinc-100 text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
                  >
                    <FileText className="w-4 h-4 text-slate-500 dark:text-zinc-400 shrink-0" />
                    <span>No, Continue to Work on Documents</span>
                  </button>

                  <button
                    type="button"
                    disabled={submittingAction !== null}
                    onClick={() => void handleFinish('explore-marketing')}
                    className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[linear-gradient(135deg,#2563eb,#1d4ed8)] hover:brightness-110 text-white text-xs sm:text-sm font-bold shadow-[0_12px_28px_-10px_rgba(37,99,235,0.65)] inline-flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-60"
                  >
                    <Compass className="w-4 h-4 shrink-0" />
                    <span>Explore What is PaperLink</span>
                    <ArrowRight className="w-4 h-4 shrink-0" />
                  </button>
                </div>
              )}
            </div>
          </footer>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
