import React from 'react';

interface ToolEmptyHintProps {
  title?: string;
  steps: [string, string, string];
  note?: string;
}

export const ToolEmptyHint: React.FC<ToolEmptyHintProps> = ({
  title = 'How it works',
  steps,
  note = 'Runs 100% locally in your browser — files never leave your device.',
}) => {
  return (
    <div
      data-tool-empty-hint="true"
      className="rounded-xl border border-zinc-200/90 dark:border-zinc-800 bg-zinc-50/80 dark:bg-zinc-950/60 p-3.5 sm:p-4 space-y-2.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[11px] font-mono font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-400">
          {title}
        </p>
        <p className="text-[11px] text-zinc-500 dark:text-zinc-400">{note}</p>
      </div>
      <ol className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        {steps.map((step, idx) => (
          <li
            key={idx}
            className="flex items-start gap-2.5 rounded-lg bg-white dark:bg-zinc-900/80 border border-zinc-200/70 dark:border-zinc-800/80 px-3 py-2"
          >
            <span className="w-5 h-5 rounded-md bg-yellow-400/20 border border-yellow-400/40 text-amber-800 dark:text-yellow-300 font-mono text-[11px] font-extrabold flex items-center justify-center shrink-0 mt-0.5">
              {idx + 1}
            </span>
            <span className="text-xs text-zinc-700 dark:text-zinc-300 leading-snug">{step}</span>
          </li>
        ))}
      </ol>
    </div>
  );
};
