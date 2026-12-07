import React from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  Baby,
  CheckCircle2,
  Database,
  Download,
  Eye,
  KeyRound,
  Lock,
  Mail,
  Puzzle,
  ShieldCheck,
  SlidersHorizontal,
  WifiOff,
} from 'lucide-react';
import { MiniAiRobot } from './MiniAiRobot';
import { LiquidCrystalCard } from './LiquidCrystal';
import { BILLING_ENABLED } from '../services/subscriptionService';

interface ExtensionPolicyPageProps {
  onBack: () => void;
  onSwitchLegal: (page: 'privacy' | 'terms' | 'refund') => void;
}

const EASE_OUT = [0.22, 1, 0.36, 1] as const;

const PERMISSIONS = [
  {
    name: 'storage',
    purpose: 'Keeps your saved details, settings, trusted sites, and remembered field choices locally in your browser via chrome.storage.local.',
  },
  {
    name: 'activeTab & scripting',
    purpose: 'Let the extension read form field labels and fill approved values on the current tab — only after you click in the popup or press the shortcut.',
  },
  {
    name: 'paperlink-pdf.vercel.app',
    purpose: 'Lets the launcher open PaperLink tools and its chat, and lets you import your locally saved profile when you click "Import from PaperLink".',
  },
];

export const ExtensionPolicyPage: React.FC<ExtensionPolicyPageProps> = ({
  onBack,
  onSwitchLegal,
}) => {
  const legalTabs = [
    { id: 'privacy' as const, label: 'Privacy Policy' },
    { id: 'terms' as const, label: 'Terms of Service' },
    ...(BILLING_ENABLED ? [{ id: 'refund' as const, label: 'Refund Policy' }] : []),
    { id: 'extensionpolicy' as const, label: 'Extension Policy' },
  ];

  return (
    <div className="max-w-4xl mx-auto py-6 sm:py-8 space-y-5">
      {/* Top Action & Tab Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[44px] inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[var(--pl-surface)] text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white hover:border-[var(--pl-accent)] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Back to PaperLink</span>
        </button>

        <div
          role="navigation"
          aria-label="Legal and policy pages"
          className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800"
        >
          {legalTabs.map((tab) => {
            const active = tab.id === 'extensionpolicy';
            return (
              <button
                key={tab.id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => {
                  if (tab.id !== 'extensionpolicy') onSwitchLegal(tab.id);
                }}
                className={`relative min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
                  active
                    ? 'bg-[linear-gradient(180deg,var(--pl-cta-from),var(--pl-cta-to))] text-[var(--pl-cta-text)] shadow-xs'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Hero Header Card */}
      <LiquidCrystalCard accentGlow="yellow" className="rounded-2xl p-5 sm:p-7">
        <div className="flex flex-col sm:flex-row items-center gap-5">
          <div className="relative flex flex-col items-center shrink-0">
            <motion.div
              animate={{ y: [0, -4, 0] }}
              transition={{ duration: 2.8, repeat: Infinity, ease: 'easeInOut' }}
            >
              <MiniAiRobot
                variant="hero"
                expressionOverride="wink"
                sizeClassName="w-20 h-20 overflow-visible drop-shadow-[0_10px_18px_rgba(15,23,42,0.18)]"
              />
            </motion.div>
            <span className="mt-1 px-2.5 py-0.5 rounded-full bg-slate-900 dark:bg-yellow-400 text-white dark:text-zinc-950 text-[11px] font-bold shadow-xs">
              Chrome Web Store
            </span>
          </div>

          <div className="flex-1 text-center sm:text-left space-y-2.5">
            <div className="inline-flex items-center gap-2 text-xs font-mono font-bold text-blue-700 dark:text-yellow-400 uppercase tracking-wider">
              <Puzzle className="w-4 h-4" aria-hidden="true" />
              <span>Chrome Extension Privacy Policy</span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold text-zinc-950 dark:text-white tracking-tight">
              PaperLink Mini: Privacy Policy
            </h1>

            <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed max-w-2xl">
              PaperLink Mini is a Chrome extension that opens tools on the PaperLink website and can fill web forms with details you save in the extension. This page explains what it handles and what it does not.
            </p>

            <p className="text-xs text-zinc-500 dark:text-zinc-400 font-medium">
              Last updated: December 2026 · Operated by Team Terminators (PaperLink)
            </p>

            {/* Quick Summary Trust Badges */}
            <div className="flex flex-wrap justify-center sm:justify-start gap-2 pt-1">
              {[
                { label: 'No Server · No Tracking', icon: WifiOff },
                { label: 'chrome.storage.local Only', icon: Lock },
                { label: 'User-Triggered Autofill', icon: CheckCircle2 },
                { label: 'No Ads or Data Selling', icon: ShieldCheck },
              ].map((badge) => {
                const Icon = badge.icon;
                return (
                  <span
                    key={badge.label}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-[11px] font-semibold text-zinc-700 dark:text-zinc-300"
                  >
                    <Icon className="w-3 h-3 text-blue-600 dark:text-yellow-400" aria-hidden="true" />
                    <span>{badge.label}</span>
                  </span>
                );
              })}
            </div>
          </div>
        </div>
      </LiquidCrystalCard>

      {/* Policy Sections Grid */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, ease: EASE_OUT }}
        className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed"
      >
        {/* 1. What the extension stores */}
        <section className="md:col-span-2 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[var(--pl-surface)] p-5 sm:p-6 space-y-2.5 shadow-xs">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-500/12 dark:bg-yellow-400/15 text-blue-700 dark:text-yellow-400 flex items-center justify-center shrink-0">
              <Database className="w-4 h-4" aria-hidden="true" />
            </div>
            <h2 className="text-base font-bold text-zinc-950 dark:text-white">
              1. What the extension stores
            </h2>
          </div>
          <p className="text-xs sm:text-sm">
            Only what you give it: the details you type into the Autofill tab (for example first name, surname, father&apos;s name, date of birth, email, phone, address, city, organization, job title, and optionally a national ID or passport number), your settings, a list of websites you marked as trusted, and field choices you asked it to remember for a site. This data is kept in the browser on your device using{' '}
            <code className="px-1.5 py-0.5 rounded-md bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-[12px] font-mono text-zinc-900 dark:text-yellow-300">
              chrome.storage.local
            </code>
            . The extension does not add its own encryption, so it is protected the same way as the rest of your browser profile. ID and passport numbers are off by default.
          </p>
        </section>

        {/* 2. Where the data goes */}
        <section className="rounded-2xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/60 dark:bg-emerald-950/20 p-5 space-y-2.5 shadow-xs">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <WifiOff className="w-4 h-4" aria-hidden="true" />
            </div>
            <h2 className="text-base font-bold text-zinc-950 dark:text-white">
              2. Where the data goes
            </h2>
          </div>
          <p className="text-xs sm:text-sm">
            <strong className="font-bold text-emerald-800 dark:text-emerald-300">Nowhere.</strong> The extension has no server, no account system, no analytics and no advertising. It does not send your details to the developer or to any third party. We do not sell or share your data.
          </p>
        </section>

        {/* 3. When the extension reads a web page */}
        <section className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[var(--pl-surface)] p-5 space-y-2.5 shadow-xs">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-500/12 dark:bg-yellow-400/15 text-blue-700 dark:text-yellow-400 flex items-center justify-center shrink-0">
              <Eye className="w-4 h-4" aria-hidden="true" />
            </div>
            <h2 className="text-base font-bold text-zinc-950 dark:text-white">
              3. When the extension reads a web page
            </h2>
          </div>
          <p className="text-xs sm:text-sm">
            Only on the tab you are using, and only after you press a button in the popup (or use its keyboard shortcut). It reads the labels and types of form fields so it can match them to your saved details, then writes the values you approve into those fields. It does not read page content, passwords, payment details, or pages you did not choose, and it does not run in the background on the sites you visit.
          </p>
        </section>

        {/* 4. Importing from PaperLink */}
        <section className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[var(--pl-surface)] p-5 space-y-2.5 shadow-xs">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-500/12 dark:bg-yellow-400/15 text-blue-700 dark:text-yellow-400 flex items-center justify-center shrink-0">
              <Download className="w-4 h-4" aria-hidden="true" />
            </div>
            <h2 className="text-base font-bold text-zinc-950 dark:text-white">
              4. Importing from PaperLink
            </h2>
          </div>
          <p className="text-xs sm:text-sm">
            If you press &ldquo;Import from PaperLink&rdquo;, the extension reads the profile that the PaperLink website has already saved in your browser on{' '}
            <code className="px-1.5 py-0.5 rounded-md bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-[12px] font-mono text-zinc-900 dark:text-yellow-300">
              paperlink-pdf.vercel.app
            </code>{' '}
            and copies the text details (not images) into the extension. Nothing is uploaded.
          </p>
        </section>

        {/* 5. Your control */}
        <section className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[var(--pl-surface)] p-5 space-y-2.5 shadow-xs">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-500/12 dark:bg-yellow-400/15 text-blue-700 dark:text-yellow-400 flex items-center justify-center shrink-0">
              <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
            </div>
            <h2 className="text-base font-bold text-zinc-950 dark:text-white">
              5. Your control
            </h2>
          </div>
          <p className="text-xs sm:text-sm">
            You can edit or switch off any detail, turn the preview step on or off, remove trusted sites, and erase everything with &ldquo;Clear saved data&rdquo; in Privacy and control. Removing the extension also removes its stored data.
          </p>
        </section>

        {/* 6. Permissions */}
        <section className="md:col-span-2 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[var(--pl-surface)] p-5 sm:p-6 space-y-4 shadow-xs">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-500/12 dark:bg-yellow-400/15 text-blue-700 dark:text-yellow-400 flex items-center justify-center shrink-0">
              <KeyRound className="w-4 h-4" aria-hidden="true" />
            </div>
            <h2 className="text-base font-bold text-zinc-950 dark:text-white">
              6. Permissions
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {PERMISSIONS.map((perm) => (
              <div
                key={perm.name}
                className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60 p-3.5 space-y-1.5"
              >
                <code className="inline-block px-2 py-0.5 rounded-md bg-blue-500/10 dark:bg-yellow-400/15 text-[11px] font-mono font-bold text-blue-800 dark:text-yellow-300">
                  {perm.name}
                </code>
                <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed">
                  {perm.purpose}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* 7. Children */}
        <section className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[var(--pl-surface)] p-5 space-y-2.5 shadow-xs">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-500/12 dark:bg-yellow-400/15 text-blue-700 dark:text-yellow-400 flex items-center justify-center shrink-0">
              <Baby className="w-4 h-4" aria-hidden="true" />
            </div>
            <h2 className="text-base font-bold text-zinc-950 dark:text-white">
              7. Children
            </h2>
          </div>
          <p className="text-xs sm:text-sm">
            The extension is not directed at children and does not knowingly collect their information.
          </p>
        </section>

        {/* 8. Changes and contact */}
        <section className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[var(--pl-surface)] p-5 space-y-2.5 shadow-xs">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-500/12 dark:bg-yellow-400/15 text-blue-700 dark:text-yellow-400 flex items-center justify-center shrink-0">
              <Mail className="w-4 h-4" aria-hidden="true" />
            </div>
            <h2 className="text-base font-bold text-zinc-950 dark:text-white">
              8. Changes and contact
            </h2>
          </div>
          <p className="text-xs sm:text-sm">
            If this policy changes, the date above will change. Questions:{' '}
            <a
              href="mailto:atifubedsoomro@gmail.com?subject=PaperLink%20Mini%20Privacy%20Policy"
              className="font-bold text-blue-700 dark:text-yellow-400 underline underline-offset-4 hover:opacity-80 break-all"
            >
              atifubedsoomro@gmail.com
            </a>
          </p>
        </section>
      </motion.div>
    </div>
  );
};
