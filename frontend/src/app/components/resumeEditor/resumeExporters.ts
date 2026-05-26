import html2canvas from 'html2canvas';
import { PDFDocument } from 'pdf-lib';
import {
  AlignmentType,
  BorderStyle,
  Document,
  Packer,
  Paragraph,
  TabStopPosition,
  TabStopType,
  TextRun,
} from 'docx';
import type { ExperienceEntry, HarvardResumeData } from './types';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function fileSlug(name: string): string {
  const cleaned = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return cleaned || 'harvard_resume';
}

function renderEntryHtml(entry: ExperienceEntry): string {
  const bulletsHtml = entry.bullets
    .map((b) => b.trim())
    .filter(Boolean)
    .map((b) => `<li>${escapeHtml(b)}</li>`)
    .join('');

  return `
    <div class="entry">
      <div class="entry-row">
        <span class="bold">${escapeHtml(entry.organization)}</span>
        <span class="right">${escapeHtml(entry.location)}</span>
      </div>
      <div class="entry-row">
        <span class="italic">${escapeHtml(entry.role)}</span>
        <span class="italic right">${escapeHtml(entry.date)}</span>
      </div>
      ${bulletsHtml ? `<ul>${bulletsHtml}</ul>` : ''}
    </div>
  `;
}

export function buildHarvardResumeHtml(data: HarvardResumeData): string {
  const contactParts = [data.location, data.phone, data.email, data.links]
    .map((s) => s.trim())
    .filter(Boolean)
    .map(escapeHtml);

  const educationHtml =
    data.education.length > 0
      ? `
    <section>
      <h2>Education</h2>
      ${data.education
        .map(
          (edu) => `
        <div class="entry">
          <div class="entry-row">
            <span class="bold">${escapeHtml(edu.institution)}</span>
            <span class="right">${escapeHtml(edu.location)}</span>
          </div>
          <div class="entry-row">
            <span class="italic">${escapeHtml(edu.degree)}</span>
            <span class="italic right">${escapeHtml(edu.date)}</span>
          </div>
          ${edu.details
            .map((d) => d.trim())
            .filter(Boolean)
            .map((d) => `<div class="detail-line">${escapeHtml(d)}</div>`)
            .join('')}
        </div>
      `
        )
        .join('')}
    </section>`
      : '';

  const experienceHtml =
    data.experience.length > 0
      ? `
    <section>
      <h2>Experience</h2>
      ${data.experience.map(renderEntryHtml).join('')}
    </section>`
      : '';

  const projectsHtml =
    data.projects.length > 0
      ? `
    <section>
      <h2>Projects &amp; Leadership</h2>
      ${data.projects.map(renderEntryHtml).join('')}
    </section>`
      : '';

  const skillsHtml =
    data.skills.length > 0
      ? `
    <section>
      <h2>Skills &amp; Interests</h2>
      ${data.skills
        .filter((s) => s.label.trim() || s.items.trim())
        .map(
          (s) =>
            `<div class="skill-line"><span class="bold">${escapeHtml(s.label)}:</span> ${escapeHtml(s.items)}</div>`
        )
        .join('')}
    </section>`
      : '';

  const bodySections =
    data.style.sectionOrder === 'experience-first'
      ? `${experienceHtml}${educationHtml}${projectsHtml}${skillsHtml}`
      : `${educationHtml}${experienceHtml}${projectsHtml}${skillsHtml}`;

  const fontSize = data.style.fontSizePt;
  const marginIn = data.style.marginIn;

  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<style>
  @page {
    size: letter;
    margin: 0;
  }
  * {
    box-sizing: border-box;
  }
  html, body {
    margin: 0;
    padding: 0;
    background: #ffffff;
    color: #111111;
    font-family: Georgia, "Times New Roman", Times, serif;
    font-size: ${fontSize}pt;
    line-height: 1.32;
    -webkit-print-color-adjust: exact;
  }
  .page {
    width: 8.5in;
    min-height: 11in;
    padding: ${marginIn}in;
    margin: 0 auto;
    background: #ffffff;
  }
  header {
    text-align: center;
    margin-bottom: 10pt;
  }
  h1 {
    margin: 0 0 3pt 0;
    font-size: ${fontSize + 9.5}pt;
    font-weight: 700;
    letter-spacing: 0.04em;
    color: #000000;
  }
  .contact {
    font-size: ${fontSize - 0.5}pt;
    color: #222222;
  }
  section {
    margin-top: 9pt;
  }
  h2 {
    margin: 0 0 4pt 0;
    padding-bottom: 1.5pt;
    border-bottom: 1px solid #000000;
    font-size: ${fontSize + 0.5}pt;
    font-weight: 700;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    color: #000000;
  }
  .entry {
    margin-bottom: 6pt;
  }
  .entry-row {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 12pt;
  }
  .bold {
    font-weight: 700;
  }
  .italic {
    font-style: italic;
  }
  .right {
    text-align: right;
    white-space: nowrap;
  }
  .detail-line {
    margin-top: 1pt;
    font-size: ${fontSize - 0.2}pt;
  }
  ul {
    margin: 2pt 0 0 0;
    padding-left: 16pt;
  }
  li {
    margin-bottom: 1.5pt;
    text-align: left;
  }
  .skill-line {
    margin-bottom: 2pt;
  }
</style>
</head>
<body>
  <div class="page">
    <header>
      <h1>${escapeHtml(data.fullName || 'YOUR NAME')}</h1>
      <div class="contact">${contactParts.join(' &nbsp;•&nbsp; ')}</div>
    </header>
    ${bodySections}
  </div>
</body>
</html>`;
}

export async function downloadResumePdf(data: HarvardResumeData): Promise<void> {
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
    doc.write(buildHarvardResumeHtml(data));
    doc.close();

    await new Promise((resolve) => window.setTimeout(resolve, 80));
    const pageEl = doc.querySelector('.page') as HTMLElement | null;
    if (!pageEl) throw new Error('Resume preview failed to render.');

    const canvas = await html2canvas(pageEl, {
      scale: 2.5,
      backgroundColor: '#ffffff',
      logging: false,
      windowWidth: 816,
    });

    const pdfDoc = await PDFDocument.create();
    const pageW = 612; // 8.5in in pt
    const pageH = 792; // 11in in pt
    const pxPerPt = canvas.width / pageW;
    const sliceHeightPx = Math.floor(pageH * pxPerPt);

    let offsetY = 0;
    while (offsetY < canvas.height) {
      const bandH = Math.min(sliceHeightPx, canvas.height - offsetY);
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
      const pdfPage = pdfDoc.addPage([pageW, pageH]);
      pdfPage.drawImage(png, {
        x: 0,
        y: pageH - drawnH,
        width: pageW,
        height: drawnH,
      });
      offsetY += bandH;
    }

    const bytes = await pdfDoc.save();
    const copy = new Uint8Array(bytes.length);
    copy.set(bytes);
    const blob = new Blob([copy], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${fileSlug(data.fullName)}_resume.pdf`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  } finally {
    iframe.remove();
  }
}

export async function downloadResumeDocx(data: HarvardResumeData): Promise<void> {
  const halfPts = Math.round(data.style.fontSizePt * 2);
  const marginTwips = Math.round(data.style.marginIn * 1440);
  const tabPos = TabStopPosition.MAX - marginTwips * 2;

  const makeSectionHeader = (title: string) =>
    new Paragraph({
      spacing: { before: 160, after: 60 },
      border: {
        bottom: { style: BorderStyle.SINGLE, size: 6, color: '000000', space: 1 },
      },
      children: [
        new TextRun({
          text: title.toUpperCase(),
          bold: true,
          font: 'Georgia',
          size: halfPts + 1,
        }),
      ],
    });

  const makeSplitLine = (
    left: string,
    right: string,
    opts: { bold?: boolean; italics?: boolean; before?: number } = {}
  ) =>
    new Paragraph({
      spacing: { before: opts.before ?? 0, after: 20 },
      tabStops: [{ type: TabStopType.RIGHT, position: tabPos }],
      children: [
        new TextRun({
          text: left,
          bold: opts.bold,
          italics: opts.italics,
          font: 'Georgia',
          size: halfPts,
        }),
        new TextRun({
          text: `\t${right}`,
          italics: opts.italics,
          font: 'Georgia',
          size: halfPts,
        }),
      ],
    });

  const buildEducationParas = (): Paragraph[] => {
    if (data.education.length === 0) return [];
    const paras: Paragraph[] = [makeSectionHeader('Education')];
    for (const edu of data.education) {
      paras.push(makeSplitLine(edu.institution, edu.location, { bold: true, before: 60 }));
      paras.push(makeSplitLine(edu.degree, edu.date, { italics: true }));
      for (const detail of edu.details.filter((d) => d.trim())) {
        paras.push(
          new Paragraph({
            spacing: { after: 20 },
            children: [
              new TextRun({ text: detail, font: 'Georgia', size: halfPts - 1 }),
            ],
          })
        );
      }
    }
    return paras;
  };

  const buildEntriesParas = (heading: string, entries: ExperienceEntry[]): Paragraph[] => {
    if (entries.length === 0) return [];
    const paras: Paragraph[] = [makeSectionHeader(heading)];
    for (const entry of entries) {
      paras.push(
        makeSplitLine(entry.organization, entry.location, { bold: true, before: 60 })
      );
      paras.push(makeSplitLine(entry.role, entry.date, { italics: true }));
      for (const bullet of entry.bullets.filter((b) => b.trim())) {
        paras.push(
          new Paragraph({
            bullet: { level: 0 },
            spacing: { after: 20 },
            children: [
              new TextRun({ text: bullet, font: 'Georgia', size: halfPts }),
            ],
          })
        );
      }
    }
    return paras;
  };

  const buildSkillsParas = (): Paragraph[] => {
    const valid = data.skills.filter((s) => s.label.trim() || s.items.trim());
    if (valid.length === 0) return [];
    return [
      makeSectionHeader('Skills & Interests'),
      ...valid.map(
        (s) =>
          new Paragraph({
            spacing: { after: 30 },
            children: [
              new TextRun({ text: `${s.label}: `, bold: true, font: 'Georgia', size: halfPts }),
              new TextRun({ text: s.items, font: 'Georgia', size: halfPts }),
            ],
          })
      ),
    ];
  };

  const contactText = [data.location, data.phone, data.email, data.links]
    .map((s) => s.trim())
    .filter(Boolean)
    .join('  •  ');

  const orderedSections =
    data.style.sectionOrder === 'experience-first'
      ? [
          ...buildEntriesParas('Experience', data.experience),
          ...buildEducationParas(),
        ]
      : [
          ...buildEducationParas(),
          ...buildEntriesParas('Experience', data.experience),
        ];

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: marginTwips,
              bottom: marginTwips,
              left: marginTwips,
              right: marginTwips,
            },
          },
        },
        children: [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 40 },
            children: [
              new TextRun({
                text: data.fullName || 'YOUR NAME',
                bold: true,
                font: 'Georgia',
                size: halfPts + 18,
              }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 120 },
            children: [
              new TextRun({
                text: contactText,
                font: 'Georgia',
                size: halfPts - 1,
              }),
            ],
          }),
          ...orderedSections,
          ...buildEntriesParas('Projects & Leadership', data.projects),
          ...buildSkillsParas(),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${fileSlug(data.fullName)}_resume.docx`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
