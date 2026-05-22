import type { ReactNode } from 'react';

function renderInline(text: string): ReactNode[] {
  const parts: ReactNode[] = [];
  const pattern = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      parts.push(
        <strong key={match.index} className="font-semibold text-[#111827]">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      parts.push(
        <em key={match.index} className="italic">
          {token.slice(1, -1)}
        </em>
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      parts.push(
        <code
          key={match.index}
          className="px-1 py-0.5 rounded bg-[#F1F5F9] text-[#0F172A] text-[12px] font-mono"
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }
  return parts;
}

export function MarkdownCellView({ source }: { source: string }) {
  const lines = source.split('\n');
  const blocks: ReactNode[] = [];
  let listItems: string[] = [];

  const flushList = (keyBase: number) => {
    if (listItems.length === 0) return;
    blocks.push(
      <ul key={`ul-${keyBase}`} className="list-disc pl-6 my-2 space-y-1 text-[13.5px] text-[#334155]">
        {listItems.map((item, idx) => (
          <li key={idx}>{renderInline(item)}</li>
        ))}
      </ul>
    );
    listItems = [];
  };

  lines.forEach((rawLine, idx) => {
    const line = rawLine.trim();
    if (line.startsWith('- ') || line.startsWith('* ')) {
      listItems.push(line.slice(2));
      return;
    }

    flushList(idx);
    if (!line) return;

    if (line.startsWith('### ')) {
      blocks.push(
        <h3 key={idx} className="text-[16px] font-semibold text-[#111827] mt-3 mb-1">
          {renderInline(line.slice(4))}
        </h3>
      );
    } else if (line.startsWith('## ')) {
      blocks.push(
        <h2 key={idx} className="text-[19px] font-bold text-[#111827] mt-3 mb-1.5">
          {renderInline(line.slice(3))}
        </h2>
      );
    } else if (line.startsWith('# ')) {
      blocks.push(
        <h1 key={idx} className="text-[23px] font-bold text-[#111827] mt-1 mb-2">
          {renderInline(line.slice(2))}
        </h1>
      );
    } else {
      blocks.push(
        <p key={idx} className="text-[13.5px] leading-relaxed text-[#334155] my-1.5">
          {renderInline(line)}
        </p>
      );
    }
  });

  flushList(lines.length);

  if (blocks.length === 0) {
    return (
      <p className="text-[12.5px] italic text-[#9CA3AF]">
        Double-click to edit markdown cell
      </p>
    );
  }

  return <div>{blocks}</div>;
}
