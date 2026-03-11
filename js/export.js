/* ── export.js ────────────────────────────────────────────────────────────── */

async function fetchThemeCSS(themeName) {
  try {
    const res = await fetch(`css/themes/${themeName}.css`);
    const raw = await res.text();
    // Strip app-only blocks (preview-scroll background, etc.)
    return raw.replace(/\/\* APP ONLY[^*]*\*\/[\s\S]*?\/\* \/APP ONLY[^*]*\*\//g, '');
  } catch {
    return '';
  }
}

function buildStandaloneHTML(innerHtml, themeName, themeCSS) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Resume — ${themeName}</title>
  <style>
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
    body { background: #fff; }
    ${themeCSS}
    .resume-preview { min-height: unset; }
    @media print {
      @page { margin: 0.5in; }
      body { background: transparent; }
      .resume-preview { padding: 0; max-width: 100%; }
    }
  </style>
</head>
<body>
  <div class="resume-preview">
    ${innerHtml}
  </div>
</body>
</html>`;
}

async function copyHTML() {
  const btn = document.getElementById('btn-copy');
  const themeCSS  = await fetchThemeCSS(currentTheme);
  const innerHtml = document.getElementById('preview').innerHTML;
  const html = buildStandaloneHTML(innerHtml, currentTheme, themeCSS);

  try {
    await navigator.clipboard.writeText(html);
    btn.textContent = '✓ copied!';
    setTimeout(() => { btn.textContent = '⎘ copy html'; }, 2200);
  } catch {
    alert('Clipboard write failed — try downloading instead.');
  }
}

async function downloadHTML() {
  const themeCSS  = await fetchThemeCSS(currentTheme);
  const innerHtml = document.getElementById('preview').innerHTML;
  const html = buildStandaloneHTML(innerHtml, currentTheme, themeCSS);

  const blob = new Blob([html], { type: 'text/html' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href     = url;
  a.download = `resume-${currentTheme}.html`;
  a.click();
  URL.revokeObjectURL(url);
}

async function exportPDF() {
  const themeCSS  = await fetchThemeCSS(currentTheme);
  const innerHtml = document.getElementById('preview').innerHTML;
  const html = buildStandaloneHTML(innerHtml, currentTheme, themeCSS);

  // Inject auto-print script into the standalone HTML
  const printHTML = html.replace(
    '</body>',
    `<script>window.onload = function () { window.print(); }<\/script>\n</body>`
  );

  const win = window.open('', '_blank');
  if (!win) { alert('Pop-up blocked — please allow pop-ups for this site.'); return; }
  win.document.write(printHTML);
  win.document.close();
}
