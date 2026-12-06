import React from 'react';
import { Loader2 } from 'lucide-react';

interface ToolLoadingFallbackProps {
  label?: string;
  compact?: boolean;
}

export const ToolLoadingFallback: React.FC<ToolLoadingFallbackProps> = ({
  label = 'Loading workspace…',
  compact = false,
}) => (
  <div
    role="status"
    aria-live="polite"
    className={`w-full rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-white/70 dark:bg-zinc-900/50 backdrop-blur-sm flex flex-col items-center justify-center gap-3 ${
      compact ? 'min-h-[220px] p-6' : 'min-h-[380px] p-8 my-2'
    }`}
  >
    <div className="w-10 h-10 rounded-xl bg-amber-400/15 border border-amber-400/35 flex items-center justify-center text-amber-600 dark:text-yellow-400">
      <Loader2 className="w-5 h-5 animate-spin motion-reduce:animate-none" />
    </div>
    <p className="text-xs sm:text-sm font-semibold text-zinc-700 dark:text-zinc-300">{label}</p>
    <div className="w-full max-w-md space-y-2 opacity-60">
      <div className="h-2.5 rounded-full bg-zinc-200 dark:bg-zinc-800 animate-pulse motion-reduce:animate-none w-3/4 mx-auto" />
      <div className="h-2.5 rounded-full bg-zinc-200 dark:bg-zinc-800 animate-pulse motion-reduce:animate-none w-1/2 mx-auto" />
    </div>
  </div>
);
