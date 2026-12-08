import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';

interface ChatMarkdownProps {
  content: string;
  isUser?: boolean;
  /** Optional explicit surface polarity when rendered inside an independently themed container (e.g. /ai). */
  dark?: boolean;
}

const CodeBlock: React.FC<{ code: string; language?: string }> = ({ code, language }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    try {
      void navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Ignore clipboard restrictions
    }
  };

  return (
    <div className="rounded-xl overflow-hidden bg-zinc-950 border border-zinc-800 shadow-xs my-1">
      <div className="flex items-center justify-between px-2.5 py-1 bg-zinc-900/95 border-b border-zinc-800/90 text-[11px] font-mono text-zinc-300">
        <span className="uppercase tracking-wider text-zinc-400 font-semibold">
          {language?.trim() || 'code'}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          aria-label="Copy code snippet"
          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded hover:bg-white/10 text-zinc-300 hover:text-yellow-300 cursor-pointer transition-colors"
        >
          {copied ? (
            <>
              <Check className="w-3 h-3 text-emerald-400" />
              <span className="text-emerald-400 font-semibold">Copied</span>
            </>
          ) : (
            <>
              <Copy className="w-3 h-3" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className="p-2.5 text-yellow-200 font-mono text-[11px] leading-relaxed overflow-x-auto">
        <code>{code}</code>
      </pre>
    </div>
  );
};

function renderInlineTokens(text: string, isUser: boolean, dark?: boolean): React.ReactNode[] {
  // Match inline code, markdown links, bold (**..** / __..__), italic (*..*), or bare http(s) URLs
  const pattern =
    /(`[^`]+`|\[[^\]]+\]\(https?:\/\/[^\s)]+\)|\*\*\*[^*\n]+\*\*\*|\*\*[^*\n]+\*\*|__[^_\n]+__|\*[^*\s][^*\n]*?\*|https?:\/\/[^\s)]+)/g;

  const isDark = dark === true;
  const isLight = dark === false;

  const codeClass = isUser
    ? isDark
      ? 'px-1.5 py-0.5 rounded bg-white/20 text-white font-mono text-[12px] font-semibold'
      : isLight
        ? 'px-1.5 py-0.5 rounded bg-slate-900/10 text-slate-950 font-mono text-[12px] font-semibold'
        : 'px-1.5 py-0.5 rounded bg-black/15 dark:bg-white/20 text-current dark:text-white font-mono text-[11px] font-semibold'
    : isDark
      ? 'px-1.5 py-0.5 rounded bg-white/[0.12] text-[#fde047] border border-white/[0.08] font-mono text-[12px] font-semibold'
      : isLight
        ? 'px-1.5 py-0.5 rounded bg-blue-600/10 text-blue-800 border border-blue-600/15 font-mono text-[12px] font-semibold'
        : 'px-1.5 py-0.5 rounded bg-black/[0.06] dark:bg-white/[0.12] text-amber-800 dark:text-yellow-300 font-mono text-[11px] font-semibold';

  const linkClass = isUser
    ? isDark
      ? 'underline font-bold text-[#fef08a] hover:opacity-85'
      : isLight
        ? 'underline font-bold text-blue-700 hover:opacity-85'
        : 'underline font-bold text-current dark:text-yellow-100 hover:opacity-85'
    : isDark
      ? 'underline decoration-sky-400/70 text-sky-300 font-semibold hover:text-sky-200'
      : isLight
        ? 'underline decoration-blue-600/60 text-blue-700 font-semibold hover:text-blue-600'
        : 'underline decoration-amber-500/70 text-amber-700 dark:text-yellow-300 font-semibold hover:text-amber-600 dark:hover:text-yellow-200';

  const strongClass = isUser
    ? isDark
      ? 'font-extrabold text-white'
      : isLight
        ? 'font-extrabold text-slate-950'
        : 'font-extrabold text-current dark:text-white'
    : isDark
      ? 'font-bold text-white'
      : isLight
        ? 'font-bold text-slate-950'
        : 'font-bold text-zinc-950 dark:text-white';

  const nodes: React.ReactNode[] = [];
  let lastIdx = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIdx) {
      nodes.push(text.slice(lastIdx, match.index));
    }

    const token = match[0];

    if (token.startsWith('`') && token.endsWith('`') && token.length >= 2) {
      nodes.push(
        <code key={`c_${keyIdx++}`} className={codeClass}>
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('[')) {
      const linkMatch = /^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/.exec(token);
      if (linkMatch) {
        nodes.push(
          <a
            key={`l_${keyIdx++}`}
            href={linkMatch[2]}
            target="_blank"
            rel="noopener noreferrer"
            className={linkClass}
          >
            {linkMatch[1]}
          </a>
        );
      } else {
        nodes.push(token);
      }
    } else if (token.startsWith('***') && token.endsWith('***') && token.length > 6) {
      nodes.push(
        <strong key={`bi_${keyIdx++}`} className={`italic ${strongClass}`}>
          {token.slice(3, -3)}
        </strong>
      );
    } else if (
      ((token.startsWith('**') && token.endsWith('**')) ||
        (token.startsWith('__') && token.endsWith('__'))) &&
      token.length > 4
    ) {
      nodes.push(
        <strong key={`b_${keyIdx++}`} className={strongClass}>
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('*') && token.endsWith('*') && token.length > 2) {
      nodes.push(
        <em key={`i_${keyIdx++}`} className="italic opacity-95">
          {token.slice(1, -1)}
        </em>
      );
    } else if (token.startsWith('http://') || token.startsWith('https://')) {
      nodes.push(
        <a
          key={`u_${keyIdx++}`}
          href={token}
          target="_blank"
          rel="noopener noreferrer"
          className={`${linkClass} break-all`}
        >
          {token}
        </a>
      );
    } else {
      nodes.push(token);
    }

    lastIdx = pattern.lastIndex;
  }

  if (lastIdx < text.length) {
    nodes.push(text.slice(lastIdx));
  }

  return nodes;
}

function splitTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  return trimmed.split('|').map((cell) => cell.trim());
}

function isTableSeparatorLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes('|')) return false;
  const cells = splitTableRow(trimmed);
  return cells.length > 0 && cells.every((c) => /^:?-{2,}:?$/.test(c));
}

export const ChatMarkdown: React.FC<ChatMarkdownProps> = ({ content, isUser = false, dark }) => {
  const isDark = dark === true;
  const isLight = dark === false;
  const lines = content.replace(/\r\n/g, '\n').split('\n');
  const blocks: React.ReactNode[] = [];
  let i = 0;
  let blockKey = 0;

  while (i < lines.length) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // Fenced code block ```lang
    if (trimmed.startsWith('```')) {
      const lang = trimmed.slice(3).trim();
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i += 1;
      }
      i += 1;
      blocks.push(
        <CodeBlock
          key={`code_${blockKey++}`}
          code={codeLines.join('\n')}
          language={lang}
        />
      );
      continue;
    }

    // Markdown Table (| col1 | col2 | followed by | --- | --- |)
    if (
      trimmed.includes('|') &&
      i + 1 < lines.length &&
      isTableSeparatorLine(lines[i + 1])
    ) {
      const headers = splitTableRow(trimmed);
      i += 2; // Skip header + separator
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().includes('|') && !lines[i].trim().startsWith('```')) {
        const row = splitTableRow(lines[i]);
        if (row.some((c) => c.length > 0)) {
          rows.push(row);
        }
        i += 1;
      }

      blocks.push(
        <div
          key={`tbl_${blockKey++}`}
          className={`my-2 rounded-xl border overflow-x-auto ${
            isDark
              ? 'border-white/[0.14] bg-[#0d1320]'
              : isLight
                ? 'border-slate-200 bg-white'
                : 'border-zinc-200/90 dark:border-white/[0.14] bg-white/80 dark:bg-zinc-950/60'
          }`}
        >
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr
                className={
                  isDark
                    ? 'bg-sky-500/15 border-b border-white/[0.12]'
                    : isLight
                      ? 'bg-blue-50 border-b border-slate-200'
                      : 'bg-yellow-400/16 dark:bg-yellow-400/[0.12] border-b border-zinc-200 dark:border-white/[0.12]'
                }
              >
                {headers.map((h, hIdx) => (
                  <th
                    key={hIdx}
                    className={`px-3 py-2 font-bold whitespace-nowrap ${
                      isDark
                        ? 'text-white'
                        : isLight
                          ? 'text-slate-900'
                          : 'text-zinc-950 dark:text-yellow-100'
                    }`}
                  >
                    {renderInlineTokens(h, isUser, dark)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, rIdx) => (
                <tr
                  key={rIdx}
                  className={
                    isDark
                      ? `${rIdx % 2 === 1 ? 'bg-white/[0.03]' : ''} border-b border-white/[0.08] last:border-b-0`
                      : isLight
                        ? `${rIdx % 2 === 1 ? 'bg-slate-50' : ''} border-b border-slate-200/70 last:border-b-0`
                        : rIdx % 2 === 1
                          ? 'bg-zinc-50/75 dark:bg-white/[0.03] border-b border-zinc-200/60 dark:border-white/[0.07] last:border-b-0'
                          : 'border-b border-zinc-200/60 dark:border-white/[0.07] last:border-b-0'
                  }
                >
                  {headers.map((_, cIdx) => (
                    <td
                      key={cIdx}
                      className={`px-3 py-2 align-top leading-snug ${
                        isDark
                          ? 'text-slate-200'
                          : isLight
                            ? 'text-slate-800'
                            : 'text-zinc-800 dark:text-zinc-200'
                      }`}
                    >
                      {renderInlineTokens(row[cIdx] ?? '', isUser, dark)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,})$/.test(trimmed)) {
      blocks.push(
        <hr
          key={`hr_${blockKey++}`}
          className={`border-t my-2 ${
            isDark
              ? 'border-white/[0.12]'
              : isLight
                ? 'border-slate-200'
                : 'border-zinc-200/80 dark:border-zinc-700/70'
          }`}
        />
      );
      i += 1;
      continue;
    }

    // Headings # ## ### ####
    const headingMatch = /^(#{1,4})\s+(.+)$/.exec(trimmed);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const text = headingMatch[2];
      blocks.push(
        <h4
          key={`h_${blockKey++}`}
          className={`${
            level <= 2 ? 'text-[15px]' : 'text-[13.5px]'
          } font-bold tracking-tight ${
            isUser
              ? isDark
                ? 'text-white'
                : isLight
                  ? 'text-slate-950'
                  : 'text-current dark:text-white'
              : isDark
                ? 'text-white'
                : isLight
                  ? 'text-slate-950'
                  : 'text-zinc-950 dark:text-white'
          } pt-2 first:pt-0`}
        >
          {renderInlineTokens(text, isUser, dark)}
        </h4>
      );
      i += 1;
      continue;
    }

    // Unordered bullet list (* , - , • ) including task checklists (- [x] / - [ ])
    if (/^\s*([*\-•])\s+/.test(rawLine)) {
      const items: Array<{ indent: number; text: string; checked?: boolean }> = [];
      while (i < lines.length) {
        const m = /^(\s*)([*\-•])\s+(.*)$/.exec(lines[i]);
        if (!m) break;
        const taskMatch = /^\[([ xX])\]\s+(.*)$/.exec(m[3]);
        items.push({
          indent: m[1].length >= 2 ? 1 : 0,
          text: taskMatch ? taskMatch[2] : m[3],
          checked: taskMatch ? taskMatch[1].toLowerCase() === 'x' : undefined,
        });
        i += 1;
      }
      blocks.push(
        <ul key={`ul_${blockKey++}`} className="space-y-1.5 my-0.5">
          {items.map((item, idx) => (
            <li
              key={idx}
              className={`flex items-start gap-2 ${item.indent ? 'pl-4' : ''}`}
            >
              {typeof item.checked === 'boolean' ? (
                <span
                  aria-hidden="true"
                  className={`mt-0.5 w-3.5 h-3.5 rounded-[4px] border inline-flex items-center justify-center shrink-0 ${
                    item.checked
                      ? 'bg-emerald-500 border-emerald-500 text-white'
                      : 'border-zinc-400 dark:border-zinc-500 bg-transparent'
                  }`}
                >
                  {item.checked && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                </span>
              ) : (
                <span
                  aria-hidden="true"
                  className={`mt-2 w-1.5 h-1.5 rounded-full shrink-0 ${
                    isUser
                      ? isDark
                        ? 'bg-[#fef08a]'
                        : isLight
                          ? 'bg-blue-700'
                          : 'bg-current opacity-85 dark:bg-yellow-200'
                      : isDark
                        ? item.indent
                          ? 'border border-[#fde047]'
                          : 'bg-[#facc15]'
                        : isLight
                          ? item.indent
                            ? 'border border-blue-600'
                            : 'bg-blue-600'
                          : item.indent
                            ? 'border border-amber-500 dark:border-yellow-300'
                            : 'bg-amber-500 dark:bg-yellow-400'
                  }`}
                />
              )}
              <span className="flex-1 min-w-0 leading-relaxed">
                {renderInlineTokens(item.text, isUser, dark)}
              </span>
            </li>
          ))}
        </ul>
      );
      continue;
    }

    // Ordered list (1. , 2. , etc.)
    if (/^\s*\d+\.\s+/.test(rawLine)) {
      const items: Array<{ num: string; text: string }> = [];
      while (i < lines.length) {
        const m = /^\s*(\d+)\.\s+(.*)$/.exec(lines[i]);
        if (!m) break;
        items.push({ num: m[1], text: m[2] });
        i += 1;
      }
      blocks.push(
        <ol key={`ol_${blockKey++}`} className="space-y-1.5 my-0.5">
          {items.map((item, idx) => (
            <li key={idx} className="flex items-start gap-2">
              <span
                className={`mt-1 min-w-[1.25rem] h-4 px-1 rounded text-[11px] font-mono font-bold inline-flex items-center justify-center shrink-0 tabular-nums ${
                  isUser
                    ? isDark
                      ? 'bg-white/20 text-white'
                      : isLight
                        ? 'bg-slate-900/10 text-slate-950'
                        : 'bg-black/15 dark:bg-white/20 text-current dark:text-white'
                    : isDark
                      ? 'bg-sky-500/20 text-sky-300 border border-sky-400/40'
                      : isLight
                        ? 'bg-blue-600/12 text-blue-700 border border-blue-600/30'
                        : 'bg-yellow-400/20 text-amber-800 dark:text-yellow-300 border border-yellow-400/45'
                }`}
              >
                {item.num}
              </span>
              <span className="flex-1 min-w-0 leading-relaxed">
                {renderInlineTokens(item.text, isUser, dark)}
              </span>
            </li>
          ))}
        </ol>
      );
      continue;
    }

    // Blockquote
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i += 1;
      }
      blocks.push(
        <div
          key={`q_${blockKey++}`}
          className={`px-3 py-2 rounded-lg border-l-2 italic text-xs leading-relaxed ${
            isDark
              ? 'bg-white/[0.06] border-sky-400/60 text-slate-200'
              : isLight
                ? 'bg-slate-100 border-blue-600/60 text-slate-700'
                : 'bg-zinc-200/50 dark:bg-zinc-800/50 border-zinc-400 text-zinc-700 dark:text-zinc-300'
          }`}
        >
          {renderInlineTokens(quoteLines.join(' '), isUser, dark)}
        </div>
      );
      continue;
    }

    // Regular paragraph (group contiguous non-empty, non-block lines)
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !lines[i].trim().startsWith('```') &&
      !lines[i].trim().startsWith('>') &&
      !/^(#{1,4})\s+/.test(lines[i].trim()) &&
      !/^\s*([*\-•])\s+/.test(lines[i]) &&
      !/^\s*\d+\.\s+/.test(lines[i]) &&
      !/^(-{3,}|\*{3,})$/.test(lines[i].trim()) &&
      !(
        lines[i].trim().includes('|') &&
        i + 1 < lines.length &&
        isTableSeparatorLine(lines[i + 1])
      )
    ) {
      paraLines.push(lines[i].trim());
      i += 1;
    }

    blocks.push(
      <p key={`p_${blockKey++}`} className="leading-relaxed">
        {renderInlineTokens(paraLines.join(' '), isUser, dark)}
      </p>
    );
  }

  return <div className="space-y-2">{blocks}</div>;
};
