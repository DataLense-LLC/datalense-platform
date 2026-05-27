import katex from 'katex';
import katexCssUrl from 'katex/dist/katex.min.css?url';
import html2canvas from 'html2canvas';
import { PDFDocument } from 'pdf-lib';
import type { CompileResult, LatexDiagnostic, LatexProject, LatexProjectFile } from './types';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

interface BibEntry {
  key: string;
  author: string;
  title: string;
  year: string;
  venue: string;
}

function parseBibtex(raw: string): Map<string, BibEntry> {
  const entries = new Map<string, BibEntry>();
  const entryRegex = /@\w+\s*\{\s*([^,\s]+)\s*,([\s\S]*?)\n\}/g;
  let match: RegExpExecArray | null;

  while ((match = entryRegex.exec(raw)) !== null) {
    const key = match[1].trim();
    const body = match[2];
    const readField = (field: string): string => {
      const m = body.match(new RegExp(`${field}\\s*=\\s*[\\{"]([\\s\\S]*?)[\\}"]`, 'i'));
      return m ? m[1].replace(/\s+/g, ' ').trim() : '';
    };
    entries.set(key, {
      key,
      author: readField('author'),
      title: readField('title'),
      year: readField('year'),
      venue: readField('journal') || readField('booktitle') || readField('publisher'),
    });
  }
  return entries;
}

function stripComments(tex: string): string {
  return tex
    .split('\n')
    .map((line) => {
      let escaped = false;
      for (let i = 0; i < line.length; i += 1) {
        if (line[i] === '\\') {
          escaped = !escaped;
          continue;
        }
        if (line[i] === '%' && !escaped) {
          return line.slice(0, i);
        }
        escaped = false;
      }
      return line;
    })
    .join('\n');
}

function extractCommandArg(source: string, command: string): string | null {
  const regex = new RegExp(`\\\\${command}\\s*\\{`);
  const match = regex.exec(source);
  if (!match) return null;
  let depth = 1;
  let i = match.index + match[0].length;
  const start = i;
  while (i < source.length && depth > 0) {
    if (source[i] === '{' && source[i - 1] !== '\\') depth += 1;
    else if (source[i] === '}' && source[i - 1] !== '\\') depth -= 1;
    i += 1;
  }
  return depth === 0 ? source.slice(start, i - 1).trim() : null;
}

function renderMathToHtml(
  expr: string,
  displayMode: boolean,
  diagnostics: LatexDiagnostic[],
  fileName: string
): string {
  try {
    return katex.renderToString(expr.trim(), {
      displayMode,
      throwOnError: true,
      output: 'html',
    });
  } catch (err) {
    diagnostics.push({
      level: 'warning',
      file: fileName,
      message: `Math rendering warning: ${err instanceof Error ? err.message : 'Invalid LaTeX math'}`,
    });
    return katex.renderToString(expr.trim(), {
      displayMode,
      throwOnError: false,
      output: 'html',
    });
  }
}

export function compileLatexProject(
  project: LatexProject,
  entryFileName = 'main.tex'
): CompileResult {
  const start = performance.now();
  const diagnostics: LatexDiagnostic[] = [];
  const fileMap = new Map<string, LatexProjectFile>();
  for (const file of project.files) {
    fileMap.set(file.name, file);
  }

  const mainFile =
    fileMap.get(entryFileName) ??
    project.files.find((f) => f.name.endsWith('.tex')) ??
    project.files[0];

  if (!mainFile) {
    return {
      html: buildDocumentShell('<p>No .tex file found in project.</p>'),
      diagnostics: [{ level: 'error', file: entryFileName, message: 'No .tex file found.' }],
      compileMs: 0,
    };
  }

  // Parse all .bib files
  const bibMap = new Map<string, BibEntry>();
  for (const file of project.files) {
    if (file.name.toLowerCase().endsWith('.bib')) {
      for (const [k, v] of parseBibtex(file.content)) {
        bibMap.set(k, v);
      }
    }
  }

  // Recursively expand \input{} / \include{}
  const expandInputs = (tex: string, currentFile: string, depth = 0): string => {
    if (depth > 8) {
      diagnostics.push({
        level: 'error',
        file: currentFile,
        message: 'Maximum \\input recursion depth exceeded.',
      });
      return tex;
    }
    return stripComments(tex).replace(
      /\\(?:input|include)\s*\{([^}]+)\}/g,
      (_, rawPath: string) => {
        const clean = rawPath.trim();
        const resolved =
          fileMap.get(clean) ?? fileMap.get(`${clean}.tex`);
        if (!resolved) {
          diagnostics.push({
            level: 'warning',
            file: currentFile,
            message: `Included file "${clean}" not found in project.`,
          });
          return `% Missing include: ${clean}`;
        }
        return expandInputs(resolved.content, resolved.name, depth + 1);
      }
    );
  };

  const fullTex = expandInputs(mainFile.content, mainFile.name);

  // Validate basic balanced \begin{...} / \end{...}
  const envStack: string[] = [];
  const envRegex = /\\(begin|end)\s*\{([^}]+)\}/g;
  let envMatch: RegExpExecArray | null;
  while ((envMatch = envRegex.exec(fullTex)) !== null) {
    const kind = envMatch[1];
    const name = envMatch[2].trim();
    if (kind === 'begin') envStack.push(name);
    else {
      const last = envStack[envStack.length - 1];
      if (last === name) envStack.pop();
      else {
        diagnostics.push({
          level: 'error',
          file: mainFile.name,
          message: `Mismatched \\end{${name}}${last ? ` (expected \\end{${last}})` : ''}.`,
        });
      }
    }
  }
  for (const unclosed of envStack) {
    diagnostics.push({
      level: 'error',
      file: mainFile.name,
      message: `Unclosed environment \\begin{${unclosed}}.`,
    });
  }

  const title = extractCommandArg(fullTex, 'title') ?? '';
  const author = extractCommandArg(fullTex, 'author') ?? '';
  const date = extractCommandArg(fullTex, 'date') ?? '';

  // Extract body inside \begin{document} ... \end{document} if present
  const docMatch = fullTex.match(/\\begin\{document\}([\s\S]*?)\\end\{document\}/);
  let body = docMatch ? docMatch[1] : fullTex;

  // Track math placeholders so inline text transforms never corrupt LaTeX math
  const mathPlaceholders: string[] = [];
  const stashMath = (html: string): string => {
    const token = `@@MATH_${mathPlaceholders.length}@@`;
    mathPlaceholders.push(html);
    return token;
  };

  let eqCounter = 0;
  // Numbered equation environments
  body = body.replace(
    /\\begin\{(equation\*?|align\*?|gather\*?)\}([\s\S]*?)\\end\{\1\}/g,
    (_, envName: string, expr: string) => {
      const isNumbered = !envName.endsWith('*');
      const wrappedExpr = envName.startsWith('align')
        ? `\\begin{aligned}${expr.trim()}\\end{aligned}`
        : envName.startsWith('gather')
          ? `\\begin{gathered}${expr.trim()}\\end{gathered}`
          : expr.trim();
      const rendered = renderMathToHtml(wrappedExpr, true, diagnostics, mainFile.name);
      if (isNumbered) {
        eqCounter += 1;
        return stashMath(
          `<div class="eq-row"><div class="eq-math">${rendered}</div><span class="eq-num">(${eqCounter})</span></div>`
        );
      }
      return stashMath(`<div class="eq-row"><div class="eq-math">${rendered}</div></div>`);
    }
  );

  // Display math $$...$$ and \[...\]
  body = body.replace(/\$\$([\s\S]+?)\$\$/g, (_, expr: string) =>
    stashMath(renderMathToHtml(expr, true, diagnostics, mainFile.name))
  );
  body = body.replace(/\\\[([\s\S]+?)\\\]/g, (_, expr: string) =>
    stashMath(renderMathToHtml(expr, true, diagnostics, mainFile.name))
  );

  // Inline math $...$ and \(...\)
  body = body.replace(/\\\(([\s\S]+?)\\\)/g, (_, expr: string) =>
    stashMath(renderMathToHtml(expr, false, diagnostics, mainFile.name))
  );
  body = body.replace(/(?<!\\)\$([^$\n]+?)(?<!\\)\$/g, (_, expr: string) =>
    stashMath(renderMathToHtml(expr, false, diagnostics, mainFile.name))
  );

  // Citation resolution
  const citedKeys: string[] = [];
  const citeNumber = (key: string): number => {
    const idx = citedKeys.indexOf(key);
    if (idx !== -1) return idx + 1;
    citedKeys.push(key);
    return citedKeys.length;
  };

  const formatInline = (raw: string): string => {
    let text = escapeHtml(raw);
    text = text.replace(/\\textbf\{([^}]*)\}/g, '<strong>$1</strong>');
    text = text.replace(/\\(?:textit|emph)\{([^}]*)\}/g, '<em>$1</em>');
    text = text.replace(/\\underline\{([^}]*)\}/g, '<u>$1</u>');
    text = text.replace(/\\texttt\{([^}]*)\}/g, '<code>$1</code>');
    text = text.replace(/\\url\{([^}]*)\}/g, '<a href="$1" target="_blank" rel="noreferrer">$1</a>');
    text = text.replace(/\\href\{([^}]*)\}\{([^}]*)\}/g, '<a href="$1" target="_blank" rel="noreferrer">$2</a>');
    text = text.replace(/\\cite\{([^}]*)\}/g, (_, keysStr: string) => {
      const nums = keysStr
        .split(',')
        .map((k) => k.trim())
        .filter(Boolean)
        .map((k) => {
          if (!bibMap.has(k)) {
            diagnostics.push({
              level: 'warning',
              file: mainFile.name,
              message: `Citation key "${k}" not found in .bib files.`,
            });
            return '?';
          }
          return String(citeNumber(k));
        });
      return `[${nums.join(', ')}]`;
    });
    text = text
      .replace(/\\%/g, '%')
      .replace(/\\&amp;/g, '&amp;')
      .replace(/\\\$/g, '$')
      .replace(/\\_/g, '_')
      .replace(/\\\\/g, '<br/>')
      .replace(/~/g, '&nbsp;');
    return text;
  };

  // Replace \maketitle
  const maketitleHtml = title
    ? `<header class="doc-title">
        <h1>${formatInline(title)}</h1>
        ${author ? `<div class="doc-author">${formatInline(author)}</div>` : ''}
        ${date ? `<div class="doc-date">${formatInline(date)}</div>` : ''}
      </header>`
    : '';

  body = body.replace(/\\maketitle/g, () => stashMath(maketitleHtml));

  // Environments: abstract, quote, itemize, enumerate, tabular
  body = body.replace(
    /\\begin\{abstract\}([\s\S]*?)\\end\{abstract\}/g,
    (_, inner: string) =>
      stashMath(
        `<div class="abstract"><div class="abstract-title">Abstract</div><p>${formatInline(inner.trim())}</p></div>`
      )
  );

  body = body.replace(
    /\\begin\{quote\}([\s\S]*?)\\end\{quote\}/g,
    (_, inner: string) => stashMath(`<blockquote>${formatInline(inner.trim())}</blockquote>`)
  );

  body = body.replace(
    /\\begin\{(itemize|enumerate)\}([\s\S]*?)\\end\{\1\}/g,
    (_, listType: string, inner: string) => {
      const tag = listType === 'enumerate' ? 'ol' : 'ul';
      const items = inner
        .split(/\\item\s+/)
        .map((s) => s.trim())
        .filter(Boolean)
        .map((item) => `<li>${formatInline(item)}</li>`)
        .join('');
      return stashMath(`<${tag}>${items}</${tag}>`);
    }
  );

  body = body.replace(
    /\\begin\{tabular\}\{[^}]*\}([\s\S]*?)\\end\{tabular\}/g,
    (_, inner: string) => {
      const rows = inner
        .replace(/\\hline/g, '')
        .split('\\\\')
        .map((r) => r.trim())
        .filter(Boolean);
      const rowsHtml = rows
        .map((row, rIdx) => {
          const cells = row.split('&').map((c) => formatInline(c.trim()));
          const cellTag = rIdx === 0 ? 'th' : 'td';
          return `<tr>${cells.map((c) => `<${cellTag}>${c}</${cellTag}>`).join('')}</tr>`;
        })
        .join('');
      return stashMath(`<table class="latex-table"><tbody>${rowsHtml}</tbody></table>`);
    }
  );

  // Bibliography section
  const renderRefs = (): string => {
    const keysToShow = citedKeys.length > 0 ? citedKeys : Array.from(bibMap.keys());
    if (keysToShow.length === 0) return '';
    const listHtml = keysToShow
      .map((key, idx) => {
        const entry = bibMap.get(key);
        if (!entry) return `<li>[${idx + 1}] Missing entry: ${escapeHtml(key)}</li>`;
        return `<li><span class="ref-num">[${idx + 1}]</span> ${escapeHtml(entry.author)}. <em>${escapeHtml(entry.title)}</em>. ${escapeHtml(entry.venue)}${entry.year ? `, ${escapeHtml(entry.year)}` : ''}.</li>`;
      })
      .join('');
    return `<section class="references"><h2>References</h2><ul class="ref-list">${listHtml}</ul></section>`;
  };

  body = body.replace(/\\bibliography\{[^}]*\}/g, () => stashMath(renderRefs()));

  // Sections with auto-numbering
  let secNum = 0;
  let subNum = 0;
  let subSubNum = 0;

  const blockLines = body
    .split(/\n{2,}/)
    .map((chunk) => chunk.trim())
    .filter(Boolean);

  const renderedBlocks = blockLines.map((chunk) => {
    const lines = chunk.split('\n');
    const out: string[] = [];
    let paraBuffer: string[] = [];

    const flushPara = () => {
      if (paraBuffer.length === 0) return;
      const joined = paraBuffer.join(' ').trim();
      if (joined) out.push(`<p>${formatInline(joined)}</p>`);
      paraBuffer = [];
    };

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) continue;

      if (/^@@MATH_\d+@@$/.test(line)) {
        flushPara();
        out.push(line);
        continue;
      }

      const secMatch = line.match(/^\\(section|subsection|subsubsection)(\*)?\{([^}]*)\}$/);
      if (secMatch) {
        flushPara();
        const level = secMatch[1];
        const starred = Boolean(secMatch[2]);
        const headingText = formatInline(secMatch[3]);
        if (level === 'section') {
          if (!starred) {
            secNum += 1;
            subNum = 0;
            subSubNum = 0;
          }
          out.push(
            `<h2>${starred ? '' : `<span class="sec-num">${secNum}</span>`}${headingText}</h2>`
          );
        } else if (level === 'subsection') {
          if (!starred) {
            subNum += 1;
            subSubNum = 0;
          }
          out.push(
            `<h3>${starred ? '' : `<span class="sec-num">${secNum}.${subNum}</span>`}${headingText}</h3>`
          );
        } else {
          if (!starred) subSubNum += 1;
          out.push(
            `<h4>${starred ? '' : `<span class="sec-num">${secNum}.${subNum}.${subSubNum}</span>`}${headingText}</h4>`
          );
        }
        continue;
      }

      paraBuffer.push(line);
    }
    flushPara();
    return out.join('\n');
  });

  let finalBody = renderedBlocks.join('\n');
  // Restore stashed math & environments (iterate to support nested tokens)
  for (let pass = 0; pass < 3; pass += 1) {
    finalBody = finalBody.replace(/@@MATH_(\d+)@@/g, (_, idx) => mathPlaceholders[Number(idx)] ?? '');
  }

  return {
    html: buildDocumentShell(finalBody),
    diagnostics,
    compileMs: Math.round(performance.now() - start),
  };
}

function buildDocumentShell(bodyHtml: string): string {
  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<link rel="stylesheet" href="${katexCssUrl}" />
<style>
  @page { size: letter; margin: 0.75in; }
  * { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: 0;
    background: #ffffff;
    color: #111827;
    font-family: Georgia, "Times New Roman", Times, serif;
    font-size: 10.5pt;
    line-height: 1.5;
  }
  .paper {
    width: 8.5in;
    min-height: 11in;
    padding: 0.75in 0.85in;
    margin: 0 auto;
    background: #ffffff;
  }
  .doc-title {
    text-align: center;
    margin-bottom: 18pt;
  }
  .doc-title h1 {
    font-size: 19pt;
    font-weight: 700;
    margin: 0 0 6pt 0;
    line-height: 1.25;
  }
  .doc-author {
    font-size: 11pt;
    margin-bottom: 3pt;
    color: #1f2937;
  }
  .doc-date {
    font-size: 10.5pt;
    color: #4b5563;
  }
  .abstract {
    margin: 14pt 26pt 18pt;
    font-size: 9.8pt;
    line-height: 1.45;
  }
  .abstract-title {
    text-align: center;
    font-weight: 700;
    margin-bottom: 4pt;
    font-size: 10pt;
  }
  .abstract p {
    margin: 0;
    text-align: justify;
  }
  h2 {
    font-size: 13.5pt;
    font-weight: 700;
    margin: 18pt 0 7pt 0;
    color: #000000;
  }
  h3 {
    font-size: 11.5pt;
    font-weight: 700;
    margin: 14pt 0 5pt 0;
  }
  h4 {
    font-size: 10.5pt;
    font-weight: 700;
    margin: 10pt 0 4pt 0;
  }
  .sec-num {
    margin-right: 8pt;
  }
  p {
    margin: 0 0 9pt 0;
    text-align: justify;
  }
  ul, ol {
    margin: 6pt 0 10pt 0;
    padding-left: 22pt;
  }
  li {
    margin-bottom: 3pt;
  }
  blockquote {
    margin: 10pt 24pt;
    padding-left: 12pt;
    border-left: 2px solid #cbd5e1;
    color: #374151;
    font-style: italic;
  }
  code {
    font-family: "Courier New", Courier, monospace;
    font-size: 9.5pt;
    background: #f1f5f9;
    padding: 0 3px;
    border-radius: 2px;
  }
  .eq-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin: 10pt 0;
    gap: 12pt;
  }
  .eq-math {
    flex: 1;
    text-align: center;
    overflow-x: auto;
  }
  .eq-num {
    font-size: 10pt;
    color: #374151;
    white-space: nowrap;
  }
  .latex-table {
    margin: 12pt auto;
    border-collapse: collapse;
    font-size: 9.8pt;
  }
  .latex-table th, .latex-table td {
    padding: 5pt 12pt;
    border-bottom: 0.75px solid #cbd5e1;
    text-align: left;
  }
  .latex-table th {
    border-top: 1.5px solid #000000;
    border-bottom: 1px solid #000000;
    font-weight: 700;
  }
  .latex-table tr:last-child td {
    border-bottom: 1.5px solid #000000;
  }
  .references {
    margin-top: 20pt;
  }
  .ref-list {
    list-style: none;
    padding-left: 0;
    font-size: 9.6pt;
  }
  .ref-list li {
    margin-bottom: 5pt;
    padding-left: 22pt;
    text-indent: -22pt;
  }
  .ref-num {
    font-weight: 600;
    margin-right: 4pt;
  }
  a {
    color: #1d4ed8;
    text-decoration: none;
  }
</style>
</head>
<body>
  <article class="paper">${bodyHtml}</article>
</body>
</html>`;
}

export async function downloadLatexPdf(
  compiledHtml: string,
  title: string
): Promise<void> {
  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.style.position = 'fixed';
  iframe.style.left = '-10000px';
  iframe.style.top = '0';
  iframe.style.width = '816px';
  iframe.style.height = '1056px';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  try {
    const doc = iframe.contentDocument;
    if (!doc) throw new Error('Unable to initialize PDF renderer.');
    doc.open();
    doc.write(compiledHtml);
    doc.close();

    await new Promise((resolve) => window.setTimeout(resolve, 250));
    const paper = doc.querySelector('.paper') as HTMLElement | null;
    if (!paper) throw new Error('Compiled paper element missing.');

    const canvas = await html2canvas(paper, {
      scale: 2,
      backgroundColor: '#ffffff',
      logging: false,
      windowWidth: 816,
    });

    const pdfDoc = await PDFDocument.create();
    const pageW = 612;
    const pageH = 792;
    const pxPerPt = canvas.width / pageW;
    const sliceH = Math.floor(pageH * pxPerPt);

    let offsetY = 0;
    while (offsetY < canvas.height) {
      const bandH = Math.min(sliceH, canvas.height - offsetY);
      const slice = document.createElement('canvas');
      slice.width = canvas.width;
      slice.height = bandH;
      const ctx = slice.getContext('2d');
      if (!ctx) break;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, slice.width, slice.height);
      ctx.drawImage(canvas, 0, offsetY, canvas.width, bandH, 0, 0, canvas.width, bandH);

      const pngBytes = await fetch(slice.toDataURL('image/png')).then((r) =>
        r.arrayBuffer()
      );
      const png = await pdfDoc.embedPng(pngBytes);
      const drawnH = bandH / pxPerPt;
      const page = pdfDoc.addPage([pageW, pageH]);
      page.drawImage(png, { x: 0, y: pageH - drawnH, width: pageW, height: drawnH });
      offsetY += bandH;
    }

    const bytes = await pdfDoc.save();
    const copy = new Uint8Array(bytes.length);
    copy.set(bytes);
    const blob = new Blob([copy], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'latex_document';
    link.download = `${slug}.pdf`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  } finally {
    iframe.remove();
  }
}
