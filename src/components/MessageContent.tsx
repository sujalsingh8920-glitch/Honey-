import { Check, Copy } from 'lucide-react';
import { Fragment, useState, type ReactNode } from 'react';

function renderInline(text: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const regex = /(`[^`]+`|\*\*[^*]+\*\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code
          key={`${match.index}-code`}
          className="px-1.5 py-0.5 rounded bg-white/[0.08] text-sky-200 font-mono text-[0.86em]"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(
        <strong key={`${match.index}-bold`} className="font-semibold text-white">
          {token.slice(2, -2)}
        </strong>
      );
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }
  return nodes;
}

function CodeBlock({ language, code }: { language: string; code: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div className="my-3 rounded-xl overflow-hidden bg-[#06080D] border border-white/10">
      <div className="flex items-center justify-between px-3.5 py-2 border-b border-white/[0.07] bg-white/[0.02]">
        <span className="text-xs font-mono text-slate-400">{language || 'code'}</span>
        <button
          type="button"
          onClick={() => void handleCopy()}
          className="inline-flex items-center gap-1.5 text-xs text-slate-300 hover:text-white transition-colors min-h-[32px] px-2 rounded-md hover:bg-white/[0.06]"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-sky-400" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <pre className="p-3.5 overflow-x-auto text-[13px] leading-relaxed font-mono text-slate-200">
        <code>{code}</code>
      </pre>
    </div>
  );
}

export function MessageContent({ content }: { content: string }) {
  const parts = content.split(/(```[\s\S]*?```)/g);

  return (
    <div className="space-y-2.5 text-[15px] leading-[1.65] text-slate-100 break-words">
      {parts.map((part, idx) => {
        if (part.startsWith('```') && part.endsWith('```')) {
          const inner = part.slice(3, -3);
          const firstNewline = inner.indexOf('\n');
          const lang = firstNewline >= 0 ? inner.slice(0, firstNewline).trim() : '';
          const code = firstNewline >= 0 ? inner.slice(firstNewline + 1) : inner;
          return <CodeBlock key={`code-${idx}`} language={lang} code={code.trimEnd()} />;
        }

        const lines = part.split('\n');
        return (
          <Fragment key={`text-${idx}`}>
            {lines.map((line, lineIdx) => {
              const trimmed = line.trim();
              if (!trimmed) return null;

              if (trimmed.startsWith('### ')) {
                return (
                  <h4
                    key={`h3-${lineIdx}`}
                    className="text-sm font-semibold text-white pt-1.5"
                  >
                    {renderInline(trimmed.slice(4))}
                  </h4>
                );
              }
              if (trimmed.startsWith('## ')) {
                return (
                  <h3
                    key={`h2-${lineIdx}`}
                    className="text-base font-semibold text-white pt-1.5"
                  >
                    {renderInline(trimmed.slice(3))}
                  </h3>
                );
              }
              if (trimmed.startsWith('# ')) {
                return (
                  <h2
                    key={`h1-${lineIdx}`}
                    className="text-lg font-semibold text-white pt-1.5"
                  >
                    {renderInline(trimmed.slice(2))}
                  </h2>
                );
              }
              if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
                return (
                  <div key={`ul-${lineIdx}`} className="flex items-start gap-2.5 pl-1">
                    <span className="text-sky-400 select-none mt-[2px]" aria-hidden="true">
                      •
                    </span>
                    <span className="flex-1">{renderInline(trimmed.slice(2))}</span>
                  </div>
                );
              }
              const orderedMatch = /^(\d+)\.\s+(.*)$/.exec(trimmed);
              if (orderedMatch) {
                return (
                  <div key={`ol-${lineIdx}`} className="flex items-start gap-2.5 pl-1">
                    <span className="text-sky-400 font-mono text-xs tabular-nums mt-1 select-none">
                      {orderedMatch[1]}.
                    </span>
                    <span className="flex-1">{renderInline(orderedMatch[2])}</span>
                  </div>
                );
              }

              return <p key={`p-${lineIdx}`}>{renderInline(trimmed)}</p>;
            })}
          </Fragment>
        );
      })}
    </div>
  );
}
