import React from 'react';

interface ToolEmptyHintProps {
  title?: string;
  steps: [string, string, string];
  note?: string;
}

/**
 * Minimal, distraction-free inline workflow guide (zero nested cards or yellow badges).
 * Shows the core steps in one clean row so users focus directly on upload → run → download.
 */
export const ToolEmptyHint: React.FC<ToolEmptyHintProps> = ({
  steps,
  note = 'Private · Runs locally in your browser',
}) => {
  return (
    <div
      data-tool-empty-hint="true"
      className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-3 py-2 rounded-lg bg-zinc-50/80 dark:bg-zinc-900/50 border border-zinc-200/70 dark:border-zinc-800/80 text-[11px] text-zinc-600 dark:text-zinc-400"
    >
      <ol className="flex flex-wrap items-center gap-x-2 gap-y-1">
        {steps.map((step, idx) => (
          <li key={idx} className="inline-flex items-center gap-1.5">
            <span className="font-mono font-semibold text-blue-600 dark:text-blue-400 tabular-nums">
              {idx + 1}.
            </span>
            <span className="leading-snug">{step}</span>
            {idx < steps.length - 1 && (
              <span aria-hidden="true" className="text-zinc-300 dark:text-zinc-700 ml-0.5">
                →
              </span>
            )}
          </li>
        ))}
      </ol>
      {note && (
        <span className="text-[11px] text-zinc-400 dark:text-zinc-500 shrink-0 whitespace-nowrap">
          {note}
        </span>
      )}
    </div>
  );
};
