import { BuilderSection, BuilderTheme } from './types';

function esc(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderSectionHtml(section: BuilderSection, theme: BuilderTheme, interactive: boolean): string {
  const attrs = interactive
    ? `data-section-id="${esc(section.id)}" class="wb-sec wb-sec-${section.type}"`
    : `class="wb-sec wb-sec-${section.type}"`;
  const style = `background:${esc(section.bgColor)};color:${esc(section.textColor)};padding:${section.paddingY}px 24px;`;
  const items = section.items ?? [];

  switch (section.type) {
    case 'navbar':
      return `  <header ${attrs} style="${style}padding:${Math.max(14, Math.round(section.paddingY * 0.45))}px 24px;border-bottom:1px solid rgba(148,163,184,0.22);">
    <div class="wb-container wb-nav">
      <div class="wb-brand">
        <span class="wb-dot" style="background:${esc(theme.accent)}"></span>
        <strong>${esc(section.heading)}</strong>
      </div>
      <nav class="wb-links">
        ${items.map((it) => `<a href="#${esc(it.title.toLowerCase().replace(/\s+/g, '-'))}">${esc(it.title)}</a>`).join('')}
      </nav>
      ${section.primaryCta ? `<a class="wb-btn wb-btn-sm" href="#cta" style="background:${esc(theme.accent)};border-radius:${theme.borderRadius}px;">${esc(section.primaryCta)}</a>` : ''}
    </div>
  </header>`;

    case 'hero':
      return `  <section ${attrs} style="${style}">
    <div class="wb-container wb-hero">
      ${section.secondaryCta && items[0]?.meta ? `<span class="wb-badge" style="color:${esc(theme.accent)};border-color:${esc(theme.accent)}44;background:${esc(theme.accent)}14;">${esc(items[0].meta)}</span>` : ''}
      <h1>${esc(section.heading)}</h1>
      <p class="wb-lead">${esc(section.subheading)}</p>
      <div class="wb-actions">
        ${section.primaryCta ? `<a class="wb-btn" href="#cta" style="background:${esc(theme.accent)};border-radius:${theme.borderRadius}px;">${esc(section.primaryCta)}</a>` : ''}
        ${section.secondaryCta ? `<a class="wb-btn wb-btn-ghost" href="#features" style="border-radius:${theme.borderRadius}px;color:${esc(section.textColor)};border-color:currentColor;">${esc(section.secondaryCta)}</a>` : ''}
      </div>
    </div>
  </section>`;

    case 'features':
      return `  <section id="features" ${attrs} style="${style}">
    <div class="wb-container">
      <div class="wb-sec-head">
        <h2>${esc(section.heading)}</h2>
        ${section.subheading ? `<p>${esc(section.subheading)}</p>` : ''}
      </div>
      <div class="wb-grid wb-grid-3">
        ${items
          .map(
            (it) => `<article class="wb-card" style="border-radius:${theme.borderRadius}px;">
          <div class="wb-card-bar" style="background:${esc(theme.accent)}"></div>
          ${it.meta ? `<span class="wb-meta" style="color:${esc(theme.accent)}">${esc(it.meta)}</span>` : ''}
          <h3>${esc(it.title)}</h3>
          <p>${esc(it.body)}</p>
        </article>`
          )
          .join('\n        ')}
      </div>
    </div>
  </section>`;

    case 'cards':
      return `  <section ${attrs} style="${style}">
    <div class="wb-container">
      <div class="wb-sec-head">
        <h2>${esc(section.heading)}</h2>
        ${section.subheading ? `<p>${esc(section.subheading)}</p>` : ''}
      </div>
      <div class="wb-grid wb-grid-3">
        ${items
          .map(
            (it, idx) => `<article class="wb-showcase" style="border-radius:${theme.borderRadius}px;">
          <div class="wb-thumb" style="background:linear-gradient(135deg, ${esc(theme.accent)}${idx % 2 === 0 ? 'dd' : '88'}, #0f172a);border-radius:${Math.max(4, theme.borderRadius - 2)}px;">
            ${it.meta ? `<span>${esc(it.meta)}</span>` : ''}
          </div>
          <h3>${esc(it.title)}</h3>
          <p>${esc(it.body)}</p>
        </article>`
          )
          .join('\n        ')}
      </div>
    </div>
  </section>`;

    case 'stats':
      return `  <section ${attrs} style="${style}">
    <div class="wb-container">
      ${section.heading ? `<div class="wb-sec-head"><h2>${esc(section.heading)}</h2></div>` : ''}
      <div class="wb-grid wb-grid-4">
        ${items
          .map(
            (it) => `<div class="wb-stat">
          <div class="wb-stat-val" style="color:${esc(theme.accent)}">${esc(it.title)}</div>
          <div class="wb-stat-lbl">${esc(it.body)}</div>
        </div>`
          )
          .join('\n        ')}
      </div>
    </div>
  </section>`;

    case 'pricing':
      return `  <section ${attrs} style="${style}">
    <div class="wb-container">
      <div class="wb-sec-head">
        <h2>${esc(section.heading)}</h2>
        ${section.subheading ? `<p>${esc(section.subheading)}</p>` : ''}
      </div>
      <div class="wb-grid wb-grid-3">
        ${items
          .map(
            (it, i) => `<article class="wb-price${i === 1 ? ' wb-price-featured' : ''}" style="border-radius:${theme.borderRadius}px;${i === 1 ? `border-color:${esc(theme.accent)};box-shadow:0 16px 36px ${esc(theme.accent)}24;` : ''}">
          <h3>${esc(it.title)}</h3>
          <div class="wb-price-val" style="color:${esc(theme.accent)}">${esc(it.meta ?? '$0')}</div>
          <p>${esc(it.body)}</p>
          <a class="wb-btn wb-btn-block" href="#contact" style="background:${i === 1 ? esc(theme.accent) : 'rgba(148,163,184,0.22)'};color:${i === 1 ? '#ffffff' : esc(section.textColor)};border-radius:${theme.borderRadius}px;">${esc(section.primaryCta ?? 'Choose Plan')}</a>
        </article>`
          )
          .join('\n        ')}
      </div>
    </div>
  </section>`;

    case 'testimonial':
      return `  <section ${attrs} style="${style}">
    <div class="wb-container wb-quote">
      <blockquote>&ldquo;${esc(section.heading)}&rdquo;</blockquote>
      <cite>&mdash; ${esc(section.subheading)}</cite>
    </div>
  </section>`;

    case 'cta':
      return `  <section id="cta" ${attrs} style="${style}">
    <div class="wb-container wb-cta-box" style="border-radius:${theme.borderRadius + 4}px;background:${esc(theme.accent)};color:#ffffff;">
      <h2>${esc(section.heading)}</h2>
      <p>${esc(section.subheading)}</p>
      ${section.primaryCta ? `<a class="wb-btn wb-btn-white" href="#contact" style="color:${esc(theme.accent)};border-radius:${theme.borderRadius}px;">${esc(section.primaryCta)}</a>` : ''}
    </div>
  </section>`;

    case 'contact':
      return `  <section id="contact" ${attrs} style="${style}">
    <div class="wb-container wb-contact">
      <div class="wb-sec-head">
        <h2>${esc(section.heading)}</h2>
        <p>${esc(section.subheading)}</p>
      </div>
      <form class="wb-form" onsubmit="event.preventDefault();this.querySelector('button').textContent='Message Sent ✓';">
        <input type="text" placeholder="Your name" required style="border-radius:${theme.borderRadius}px;" />
        <input type="email" placeholder="you@company.com" required style="border-radius:${theme.borderRadius}px;" />
        <textarea rows="3" placeholder="Tell us about your project..." style="border-radius:${theme.borderRadius}px;"></textarea>
        <button type="submit" class="wb-btn" style="background:${esc(theme.accent)};border-radius:${theme.borderRadius}px;">${esc(section.primaryCta ?? 'Send Message')}</button>
      </form>
    </div>
  </section>`;

    case 'footer':
      return `  <footer ${attrs} style="${style}padding:${Math.max(24, Math.round(section.paddingY * 0.6))}px 24px;border-top:1px solid rgba(148,163,184,0.2);">
    <div class="wb-container wb-footer">
      <strong>${esc(section.heading)}</strong>
      <span>${esc(section.subheading)}</span>
    </div>
  </footer>`;
  }
}

export function compileSiteHtml(
  title: string,
  sections: BuilderSection[],
  theme: BuilderTheme,
  options?: { interactive?: boolean; selectedId?: string | null }
): string {
  const interactive = options?.interactive ?? false;
  const selectedId = options?.selectedId ?? null;
  const cardBg = theme.dark ? 'rgba(30,41,59,0.72)' : 'rgba(255,255,255,0.88)';
  const cardBorder = theme.dark ? 'rgba(148,163,184,0.2)' : 'rgba(15,23,42,0.09)';

  const body = sections.map((s) => renderSectionHtml(s, theme, interactive)).join('\n\n');

  const interactiveCss = interactive
    ? `
    .wb-sec { position: relative; cursor: pointer; transition: outline-color .15s ease; outline: 2px solid transparent; outline-offset: -2px; }
    .wb-sec:hover { outline-color: ${theme.accent}99; }
    .wb-sec.wb-selected { outline: 2px solid ${theme.accent}; outline-offset: -2px; }
    `
    : '';

  const interactiveJs = interactive
    ? `<script>
    (function() {
      var selected = ${JSON.stringify(selectedId)};
      if (selected) {
        var el = document.querySelector('[data-section-id="' + selected + '"]');
        if (el) el.classList.add('wb-selected');
      }
      document.addEventListener('click', function(e) {
        var sec = e.target.closest('[data-section-id]');
        if (!sec) return;
        e.preventDefault();
        window.parent.postMessage({ type: 'wb-select', id: sec.getAttribute('data-section-id') }, '*');
      });
    })();
  </script>`
    : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${esc(title)}</title>
  <style>
    *, *::before, *::after { box-sizing: border-box; }
    html, body { margin: 0; padding: 0; font-family: ${theme.fontFamily}; line-height: 1.55; -webkit-font-smoothing: antialiased; }
    a { color: inherit; text-decoration: none; }
    .wb-container { max-width: 1120px; margin: 0 auto; }
    .wb-nav { display: flex; align-items: center; justify-content: space-between; gap: 18px; flex-wrap: wrap; }
    .wb-brand { display: flex; align-items: center; gap: 9px; font-size: 16px; letter-spacing: -0.02em; }
    .wb-dot { width: 10px; height: 10px; border-radius: 999px; display: inline-block; }
    .wb-links { display: flex; align-items: center; gap: 22px; font-size: 14px; opacity: 0.8; flex-wrap: wrap; }
    .wb-links a:hover { opacity: 1; }
    .wb-hero { text-align: center; max-width: 780px; margin: 0 auto; }
    .wb-badge { display: inline-block; font-size: 12px; font-weight: 600; padding: 5px 12px; border-radius: 999px; border: 1px solid; margin-bottom: 18px; }
    .wb-hero h1 { font-size: clamp(32px, 5vw, 58px); line-height: 1.08; letter-spacing: -0.03em; margin: 0 0 18px; }
    .wb-lead { font-size: clamp(16px, 2vw, 19px); opacity: 0.78; margin: 0 auto 28px; max-width: 620px; }
    .wb-actions { display: flex; gap: 12px; justify-content: center; flex-wrap: wrap; }
    .wb-btn { display: inline-flex; align-items: center; justify-content: center; padding: 12px 22px; font-size: 14px; font-weight: 600; color: #ffffff; border: none; cursor: pointer; transition: transform .15s ease, opacity .15s ease; }
    .wb-btn:hover { opacity: 0.92; transform: translateY(-1px); }
    .wb-btn-sm { padding: 8px 16px; font-size: 13px; }
    .wb-btn-ghost { background: transparent; border: 1px solid; opacity: 0.88; }
    .wb-btn-white { background: #ffffff; }
    .wb-btn-block { width: 100%; margin-top: 16px; }
    .wb-sec-head { text-align: center; max-width: 660px; margin: 0 auto 38px; }
    .wb-sec-head h2 { font-size: clamp(24px, 3.2vw, 38px); letter-spacing: -0.025em; margin: 0 0 10px; line-height: 1.15; }
    .wb-sec-head p { margin: 0; opacity: 0.75; font-size: 16px; }
    .wb-grid { display: grid; gap: 20px; }
    .wb-grid-3 { grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); }
    .wb-grid-4 { grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); }
    .wb-card, .wb-price, .wb-showcase { background: ${cardBg}; border: 1px solid ${cardBorder}; padding: 24px; }
    .wb-card-bar { width: 34px; height: 4px; border-radius: 99px; margin-bottom: 14px; }
    .wb-meta { display: block; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; margin-bottom: 8px; }
    .wb-card h3, .wb-price h3, .wb-showcase h3 { margin: 0 0 8px; font-size: 18px; letter-spacing: -0.01em; }
    .wb-card p, .wb-price p, .wb-showcase p { margin: 0; font-size: 14px; opacity: 0.76; }
    .wb-thumb { height: 140px; margin-bottom: 14px; display: flex; align-items: flex-end; padding: 12px; color: #fff; font-size: 12px; font-weight: 600; letter-spacing: 0.04em; }
    .wb-stat { text-align: center; padding: 14px 8px; }
    .wb-stat-val { font-size: clamp(28px, 4vw, 42px); font-weight: 800; letter-spacing: -0.03em; line-height: 1.1; }
    .wb-stat-lbl { font-size: 13px; opacity: 0.72; margin-top: 6px; }
    .wb-price-val { font-size: 32px; font-weight: 800; margin: 10px 0 12px; letter-spacing: -0.02em; }
    .wb-quote { max-width: 760px; margin: 0 auto; text-align: center; }
    .wb-quote blockquote { font-size: clamp(20px, 2.8vw, 30px); font-weight: 600; line-height: 1.35; margin: 0 0 14px; letter-spacing: -0.02em; }
    .wb-quote cite { font-style: normal; opacity: 0.7; font-size: 14px; }
    .wb-cta-box { text-align: center; padding: 54px 28px; }
    .wb-cta-box h2 { font-size: clamp(26px, 3.6vw, 40px); margin: 0 0 12px; letter-spacing: -0.025em; }
    .wb-cta-box p { margin: 0 auto 24px; max-width: 560px; opacity: 0.92; font-size: 16px; }
    .wb-contact { max-width: 560px; }
    .wb-form { display: flex; flex-direction: column; gap: 12px; }
    .wb-form input, .wb-form textarea { width: 100%; padding: 12px 14px; font-family: inherit; font-size: 14px; border: 1px solid rgba(148,163,184,0.35); background: ${theme.dark ? 'rgba(15,23,42,0.6)' : '#ffffff'}; color: inherit; outline: none; }
    .wb-footer { display: flex; justify-content: space-between; align-items: center; gap: 12px; font-size: 13px; opacity: 0.78; flex-wrap: wrap; }
    ${interactiveCss}
  </style>
</head>
<body>
${body}
  ${interactiveJs}
</body>
</html>`;
}
