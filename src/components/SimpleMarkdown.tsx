import React from 'react';

function renderInline(text: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  const regex = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\(https?:\/\/[^)]+\))/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      parts.push(
        <strong key={match.index} className="font-semibold">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      parts.push(
        <code
          key={match.index}
          className="px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-slate-800 font-mono text-[0.88em]"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('[')) {
      const linkMatch = token.match(/^\[([^\]]+)\]\((https?:\/\/[^)]+)\)$/);
      if (linkMatch) {
        parts.push(
          <a
            key={match.index}
            href={linkMatch[2]}
            target="_blank"
            rel="noreferrer"
            className="text-sky-600 dark:text-sky-300 underline underline-offset-2 hover:opacity-80"
          >
            {linkMatch[1]}
          </a>
        );
      } else {
        parts.push(token);
      }
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }
  return parts;
}

export const SimpleMarkdown: React.FC<{ content: string; className?: string }> = ({
  content,
  className = '',
}) => {
  const lines = content.split('\n');
  const elements: React.ReactNode[] = [];
  let inCode = false;
  let codeLines: string[] = [];

  lines.forEach((line, idx) => {
    if (line.trim().startsWith('```')) {
      if (!inCode) {
        inCode = true;
        codeLines = [];
      } else {
        inCode = false;
        elements.push(
          <pre
            key={`code-${idx}`}
            className="my-2 p-3 rounded-xl bg-slate-900 text-sky-100 font-mono text-xs overflow-x-auto"
          >
            <code>{codeLines.join('\n')}</code>
          </pre>
        );
      }
      return;
    }

    if (inCode) {
      codeLines.push(line);
      return;
    }

    const trimmed = line.trim();
    if (!trimmed) {
      elements.push(<div key={`sp-${idx}`} className="h-2" />);
    } else if (trimmed === '---') {
      elements.push(<hr key={`hr-${idx}`} className="my-3 border-slate-200 dark:border-slate-800" />);
    } else if (trimmed.startsWith('### ')) {
      elements.push(
        <h4 key={`h3-${idx}`} className="font-display font-bold text-sm mt-3 mb-1">
          {renderInline(trimmed.slice(4))}
        </h4>
      );
    } else if (trimmed.startsWith('## ')) {
      elements.push(
        <h3 key={`h2-${idx}`} className="font-display font-bold text-base mt-3 mb-1.5">
          {renderInline(trimmed.slice(3))}
        </h3>
      );
    } else if (trimmed.startsWith('# ')) {
      elements.push(
        <h2 key={`h1-${idx}`} className="font-display font-bold text-lg mt-2 mb-2">
          {renderInline(trimmed.slice(2))}
        </h2>
      );
    } else if (/^[-*•]\s+/.test(trimmed)) {
      elements.push(
        <div key={`li-${idx}`} className="flex items-start gap-2 pl-1 my-0.5">
          <span className="text-sky-500 mt-0.5">•</span>
          <div className="flex-1">{renderInline(trimmed.replace(/^[-*•]\s+/, ''))}</div>
        </div>
      );
    } else if (/^\d+\.\s+/.test(trimmed)) {
      const numMatch = trimmed.match(/^(\d+\.)\s+(.*)$/);
      elements.push(
        <div key={`ol-${idx}`} className="flex items-start gap-2 pl-1 my-0.5">
          <span className="font-mono text-xs text-sky-600 dark:text-sky-300 mt-0.5 shrink-0">
            {numMatch?.[1]}
          </span>
          <div className="flex-1">{renderInline(numMatch?.[2] || trimmed)}</div>
        </div>
      );
    } else {
      elements.push(
        <p key={`p-${idx}`} className="leading-relaxed my-0.5">
          {renderInline(line)}
        </p>
      );
    }
  });

  return <div className={`text-sm ${className}`}>{elements}</div>;
};
