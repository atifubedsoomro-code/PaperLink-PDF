import React from 'react';
import { Eye, Loader2 } from 'lucide-react';

interface FieldPreviewButtonProps {
  visible?: boolean;
  loading?: boolean;
  disabled?: boolean;
  title?: string;
  onClick: () => void;
}

export const FieldPreviewButton: React.FC<FieldPreviewButtonProps> = ({
  visible = true,
  loading = false,
  disabled = false,
  title = 'Preview your change',
  onClick,
}) => {
  if (!visible) return null;
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      disabled={disabled || loading}
      title={title}
      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-cyan-500/45 bg-cyan-50 dark:bg-cyan-950/45 hover:bg-cyan-100 dark:hover:bg-cyan-900/55 text-[10px] font-bold text-cyan-700 dark:text-cyan-300 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
    >
      {loading ? (
        <Loader2 className="w-3 h-3 animate-spin shrink-0" />
      ) : (
        <Eye className="w-3 h-3 shrink-0" />
      )}
      <span>Preview</span>
    </button>
  );
};
