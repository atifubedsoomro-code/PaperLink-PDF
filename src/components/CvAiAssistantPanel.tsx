import React, { useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Crown,
  Loader2,
  Lock,
  Sparkles,
  Target,
  Wand2,
} from 'lucide-react';
import type { CvData } from '../services/cvService';
import { callAiPro } from '../services/aiProClient';
import { triggerRobotToast } from '../services/robotToast';

interface CvAiAssistantPanelProps {
  cv: CvData;
  isPro: boolean;
  onRequestUpgrade?: (title: string, description: string) => void;
  onUpdateSummary: (nextSummary: string) => void;
  onUpdateExperienceBullets: (expId: string, nextBullets: string[]) => void;
}

function serializeCvForAts(cv: CvData): string {
  const parts: string[] = [];
  parts.push(`Name: ${cv.personal.fullName}`);
  parts.push(`Job Title: ${cv.personal.jobTitle}`);
  if (cv.personal.summary) parts.push(`Summary:\n${cv.personal.summary}`);
  if (cv.experience.length > 0) {
    parts.push(
      'Experience:\n' +
        cv.experience
          .map(
            (e) =>
              `${e.role} at ${e.company} (${e.startDate} - ${e.current ? 'Present' : e.endDate})\n` +
              e.bullets.filter(Boolean).map((b) => `- ${b}`).join('\n')
          )
          .join('\n\n')
    );
  }
  if (cv.education.length > 0) {
    parts.push(
      'Education:\n' +
        cv.education
          .map((ed) => `${ed.degree} — ${ed.institution} (${ed.startDate} - ${ed.endDate}) ${ed.gpa || ''}`)
          .join('\n')
    );
  }
  if (cv.skills.length > 0) {
    parts.push('Skills: ' + cv.skills.map((s) => s.name).filter(Boolean).join(', '));
  }
  if (cv.projects.length > 0) {
    parts.push(
      'Projects:\n' +
        cv.projects.map((p) => `${p.name} (${p.tech}): ${p.description}`).join('\n')
    );
  }
  return parts.join('\n\n').trim();
}

export const CvAiAssistantPanel: React.FC<CvAiAssistantPanelProps> = ({
  cv,
  isPro,
  onRequestUpgrade,
  onUpdateSummary,
  onUpdateExperienceBullets,
}) => {
  const [targetRole, setTargetRole] = useState(cv.personal.jobTitle || '');
  const [jobDescription, setJobDescription] = useState('');
  const [rewritingSummary, setRewritingSummary] = useState(false);
  const [rewritingExpId, setRewritingExpId] = useState<string | null>(null);
  const [checkingAts, setCheckingAts] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [atsResult, setAtsResult] = useState<any>(null);
  const [appliedSummary, setAppliedSummary] = useState(false);
  const [appliedExpIds, setAppliedExpIds] = useState<Record<string, boolean>>({});

  const ensurePro = (title: string, desc: string): boolean => {
    if (isPro) return true;
    onRequestUpgrade?.(title, desc);
    return false;
  };

  const handleRewriteSummary = async () => {
    if (
      !ensurePro(
        'AI CV Summary & Bullet Rewriter (Pro)',
        'Upgrade to PaperLink Pro ($2/year) to rewrite your CV summary and experience bullets with one click.'
      )
    ) {
      return;
    }
    const base = cv.personal.summary.trim();
    if (!base) {
      setError('Write a draft summary in the Personal tab first so AI can polish it.');
      return;
    }
    setRewritingSummary(true);
    setError(null);
    try {
      const res = await callAiPro({
        action: 'cv-rewrite',
        text: base,
        secondaryText: targetRole || cv.personal.jobTitle,
        tone: 'executive',
      });
      if (res.rewrittenSummary) {
        onUpdateSummary(res.rewrittenSummary);
        setAppliedSummary(true);
        window.setTimeout(() => setAppliedSummary(false), 2500);
        triggerRobotToast({
          message: 'Professional summary upgraded!',
          subText: 'Applied directly to your live CV preview.',
          expression: 'happy',
          durationMs: 2600,
        });
      }
    } catch (err: any) {
      setError(err?.message || 'Could not rewrite summary.');
    } finally {
      setRewritingSummary(false);
    }
  };

  const handleRewriteExperience = async (expId: string, role: string, bullets: string[]) => {
    if (
      !ensurePro(
        'AI CV Bullet Rewriter (Pro)',
        'Upgrade to PaperLink Pro ($2/year) to turn passive resume lines into punchy STAR-format achievements.'
      )
    ) {
      return;
    }
    const clean = bullets.map((b) => b.trim()).filter(Boolean);
    if (clean.length === 0) {
      setError(`Add at least one bullet point under "${role || 'Experience'}" first.`);
      return;
    }
    setRewritingExpId(expId);
    setError(null);
    try {
      const res = await callAiPro({
        action: 'cv-rewrite',
        bullets: clean,
        secondaryText: `${role} · Target: ${targetRole || cv.personal.jobTitle}`,
        tone: 'executive',
      });
      if (Array.isArray(res.rewrittenBullets) && res.rewrittenBullets.length > 0) {
        onUpdateExperienceBullets(expId, res.rewrittenBullets);
        setAppliedExpIds((prev) => ({ ...prev, [expId]: true }));
        window.setTimeout(
          () => setAppliedExpIds((prev) => ({ ...prev, [expId]: false })),
          2500
        );
        triggerRobotToast({
          message: `Rewrote ${res.rewrittenBullets.length} bullets!`,
          subText: `Updated "${role || 'Experience'}" in your live CV.`,
          expression: 'thumbs-up',
          durationMs: 2600,
        });
      }
    } catch (err: any) {
      setError(err?.message || 'Could not rewrite bullets.');
    } finally {
      setRewritingExpId(null);
    }
  };

  const handleCheckAts = async () => {
    if (
      !ensurePro(
        'AI ATS Score Checker (Pro)',
        'Upgrade to PaperLink Pro ($2/year) to score your CV against real job descriptions and find missing keywords.'
      )
    ) {
      return;
    }
    const serialized = serializeCvForAts(cv);
    if (serialized.length < 40) {
      setError('Fill out some CV details before running the ATS checker.');
      return;
    }
    setCheckingAts(true);
    setError(null);
    try {
      const res = await callAiPro({
        action: 'cv-ats',
        text: serialized,
        secondaryText: jobDescription,
      });
      setAtsResult(res);
    } catch (err: any) {
      setError(err?.message || 'ATS analysis failed.');
    } finally {
      setCheckingAts(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-amber-400/35 bg-amber-50/70 dark:bg-amber-950/25 p-3.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-amber-400/20 text-amber-700 dark:text-yellow-400 flex items-center justify-center shrink-0">
            <Crown className="w-4 h-4" />
          </div>
          <div>
            <p className="text-xs font-extrabold text-slate-900 dark:text-white">
              AI CV Bullet Rewriter &amp; ATS Score Checker
            </p>
            <p className="text-[11px] text-slate-600 dark:text-slate-300">
              {isPro
                ? 'Pro unlocked — rewrite bullets into STAR achievements and score your CV against any job description.'
                : 'PaperLink Pro feature ($2/year). Click any tool to preview upgrade.'}
            </p>
          </div>
        </div>
        {!isPro && (
          <button
            type="button"
            onClick={() =>
              onRequestUpgrade?.(
                'AI CV Power Pack (Pro)',
                'Unlock one-click AI bullet rewriting and ATS score checking inside CV Designer for $2/year.'
              )
            }
            className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[linear-gradient(180deg,var(--pl-cta-from),var(--pl-cta-to))] text-[var(--pl-cta-text)] text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer"
          >
            <Lock className="w-3 h-3" />
            <span>Unlock Pro</span>
          </button>
        )}
      </div>

      {error && (
        <div role="alert" className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-700 text-xs text-rose-700 dark:text-rose-200 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* One-Click Rewriter Section */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50 p-3.5 space-y-3">
        <div className="flex items-center gap-2">
          <Wand2 className="w-4 h-4 text-blue-600 dark:text-yellow-400" />
          <h3 className="text-xs font-extrabold text-slate-900 dark:text-white uppercase tracking-wider">
            1. One-Click AI Rewriter
          </h3>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
            Target Role (used to tailor action verbs)
          </label>
          <input
            type="text"
            value={targetRole}
            onChange={(e) => setTargetRole(e.target.value)}
            placeholder="e.g., Senior Software Engineer, Financial Analyst"
            className="w-full min-h-[38px] rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-xs text-slate-900 dark:text-slate-100"
          />
        </div>

        <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
          <div className="min-w-0">
            <p className="text-xs font-bold text-slate-900 dark:text-white">Professional Summary</p>
            <p className="text-[11px] text-slate-500 truncate">
              {cv.personal.summary ? `${cv.personal.summary.slice(0, 70)}…` : 'Empty summary'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleRewriteSummary()}
            disabled={rewritingSummary}
            className="min-h-[38px] px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 dark:bg-yellow-400 dark:hover:bg-yellow-300 text-white dark:text-zinc-950 text-[11px] font-extrabold inline-flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50"
          >
            {rewritingSummary ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : appliedSummary ? (
              <Check className="w-3.5 h-3.5" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            <span>{appliedSummary ? 'Updated!' : 'Rewrite Summary'}</span>
          </button>
        </div>

        <div className="space-y-2">
          <p className="text-[11px] font-bold text-slate-600 dark:text-slate-400">
            Experience Roles ({cv.experience.length})
          </p>
          {cv.experience.length === 0 ? (
            <p className="text-xs text-slate-500">Add experience entries in the Experience tab to rewrite their bullets.</p>
          ) : (
            cv.experience.map((exp) => {
              const busy = rewritingExpId === exp.id;
              const done = appliedExpIds[exp.id];
              return (
                <div
                  key={exp.id}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      {exp.role || 'Untitled Role'} {exp.company ? `· ${exp.company}` : ''}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {exp.bullets.filter(Boolean).length} bullet point(s)
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleRewriteExperience(exp.id, exp.role, exp.bullets)}
                    disabled={busy}
                    className="min-h-[38px] px-3 py-1.5 rounded-lg border border-blue-500/40 dark:border-yellow-400/40 bg-blue-500/10 dark:bg-yellow-400/15 text-blue-700 dark:text-yellow-300 text-[11px] font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50"
                  >
                    {busy ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : done ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : (
                      <Wand2 className="w-3.5 h-3.5" />
                    )}
                    <span>{done ? 'Applied!' : 'Rewrite Bullets'}</span>
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* ATS Score Checker Section */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50 p-3.5 space-y-3">
        <div className="flex items-center gap-2">
          <Target className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          <h3 className="text-xs font-extrabold text-slate-900 dark:text-white uppercase tracking-wider">
            2. ATS Score Checker
          </h3>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
            Paste Target Job Description (optional, improves keyword match)
          </label>
          <textarea
            rows={4}
            value={jobDescription}
            onChange={(e) => setJobDescription(e.target.value)}
            placeholder="Paste the job posting requirements here to measure exact ATS keyword coverage…"
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-2.5 text-xs text-slate-900 dark:text-slate-100"
          />
        </div>

        <button
          type="button"
          onClick={() => void handleCheckAts()}
          disabled={checkingAts}
          className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-[linear-gradient(180deg,var(--pl-cta-from),var(--pl-cta-to))] text-[var(--pl-cta-text)] text-xs font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
        >
          {checkingAts ? <Loader2 className="w-4 h-4 animate-spin" /> : <Target className="w-4 h-4" />}
          <span>{checkingAts ? 'Scanning CV with ATS Engine…' : 'Check My ATS Score'}</span>
        </button>

        {atsResult && (
          <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800 text-xs">
            <div className="grid grid-cols-5 gap-1.5 text-center">
              {[
                { label: 'Overall', val: atsResult.overallScore },
                { label: 'Keywords', val: atsResult.keywordScore },
                { label: 'Impact', val: atsResult.impactScore },
                { label: 'Format', val: atsResult.formattingScore },
                { label: 'Clarity', val: atsResult.clarityScore },
              ].map((s) => (
                <div
                  key={s.label}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-2"
                >
                  <p className="text-base font-black text-blue-700 dark:text-yellow-400">{s.val}</p>
                  <p className="text-[10px] font-semibold text-slate-500">{s.label}</p>
                </div>
              ))}
            </div>

            <p className="font-medium text-slate-800 dark:text-slate-200">{atsResult.verdict}</p>

            {(atsResult.missingKeywords || []).length > 0 && (
              <div>
                <p className="text-[11px] font-bold text-rose-600 dark:text-rose-400 mb-1">
                  Missing Keywords to Add
                </p>
                <div className="flex flex-wrap gap-1">
                  {atsResult.missingKeywords.map((kw: string) => (
                    <span
                      key={kw}
                      className="px-2 py-0.5 rounded bg-rose-500/10 border border-rose-500/25 text-rose-700 dark:text-rose-300 text-[11px] font-semibold"
                    >
                      + {kw}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {(atsResult.matchedKeywords || []).length > 0 && (
              <div>
                <p className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 mb-1">
                  Matched Keywords
                </p>
                <div className="flex flex-wrap gap-1">
                  {atsResult.matchedKeywords.map((kw: string) => (
                    <span
                      key={kw}
                      className="px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/25 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold"
                    >
                      ✓ {kw}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {(atsResult.fixes || []).length > 0 && (
              <div className="rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-2.5 space-y-1">
                <p className="font-bold text-slate-900 dark:text-white flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 dark:text-yellow-400" />
                  <span>Priority Fixes</span>
                </p>
                <ul className="list-disc pl-4 space-y-0.5 text-slate-700 dark:text-slate-300">
                  {atsResult.fixes.map((f: string, i: number) => (
                    <li key={i}>{f}</li>
                  ))}
                </ul>
              </div>
            )}

            {atsResult.suggestedSummary && (
              <div className="rounded-lg bg-blue-50/70 dark:bg-yellow-400/10 border border-blue-200 dark:border-yellow-400/30 p-2.5 space-y-2">
                <p className="font-bold text-slate-900 dark:text-white">
                  ATS-Optimized Summary Suggestion
                </p>
                <p className="text-slate-700 dark:text-slate-200 leading-relaxed">
                  {atsResult.suggestedSummary}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    onUpdateSummary(atsResult.suggestedSummary);
                    triggerRobotToast({
                      message: 'Applied ATS summary!',
                      expression: 'thumbs-up',
                      durationMs: 2200,
                    });
                  }}
                  className="min-h-[36px] px-3 py-1 rounded-lg bg-blue-600 dark:bg-yellow-400 text-white dark:text-zinc-950 text-[11px] font-extrabold cursor-pointer"
                >
                  Apply to My CV
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
