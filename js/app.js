/* ── app.js ───────────────────────────────────────────────────────────────── */

const SAMPLE = `# Jane Doe
**Full-Stack Engineer** · jane@example.com · github.com/janedoe · San Francisco, CA

---

## Experience

### Senior Software Engineer — Acme Corp
*Jan 2022 – Present*

- Built distributed systems processing 10M+ daily requests
- Led migration from monolith to microservices, cutting deploy time by 70%
- Mentored 4 junior engineers; established team code review culture

### Software Engineer — StartupXYZ
*Jun 2019 – Dec 2021*

- Developed React frontend serving 50K+ active users
- Implemented OAuth2 + RBAC authentication system from scratch
- Grew test coverage from 40% to 90% with Jest + Cypress

---

## Skills

**Languages:** JavaScript, TypeScript, Python, Go
**Frontend:** React, Next.js, TailwindCSS, Framer Motion
**Backend:** Node.js, Express, PostgreSQL, Redis, Docker
**Tools:** Git, GitHub Actions, AWS (EC2, S3, Lambda), Terraform

---

## Education

### B.S. Computer Science — State University
*2015 – 2019* · GPA: 3.8 / 4.0 · Dean's List (all semesters)

---

## Projects

### mdToHtml
Open-source markdown-to-HTML resume builder with multiple themes. Vanilla JS, no build step.

### DistributedCache
High-performance caching library for Node.js. 500+ GitHub stars, used in production at scale.
`;

/* ── Paper sizes (px at 96 dpi) ── */
const PAPER = {
  a4:     { w: 794,  h: 1123, label: 'A4'     },
  letter: { w: 816,  h: 1056, label: 'Letter' },
};

/* ── State ── */
let editor;
let currentTheme   = 'terminal';
let currentPaper   = 'a4';
let showLines      = false;
let fitPage        = false;
let compactMode    = false;
let saveTimer      = null;
let fitObserver    = null;

/* ── Boot ── */
document.addEventListener('DOMContentLoaded', () => {
  initEditor();      // editor must exist before applyAppTheme sets its CM theme
  initAppTheme();
  initTheme();
  initPageControls();
  initExportButtons();
  initDivider();
  loadContent();
});

/* ── Editor ─────────────────────────────────────────────────────────────── */

function initEditor() {
  editor = CodeMirror.fromTextArea(document.getElementById('editor'), {
    mode:        'markdown',
    theme:       'dracula',
    lineNumbers:  true,
    lineWrapping: true,
    autofocus:    true,
    indentUnit:   2,
    tabSize:      2,
    extraKeys: {
      'Enter': 'newlineAndIndentContinueMarkdownList',
    },
  });

  editor.on('change', onEditorChange);
}

function onEditorChange() {
  renderPreview();
  scheduleSave();
  updateStats();
}

/* ── Content / autosave ──────────────────────────────────────────────────── */

function loadContent() {
  const saved = localStorage.getItem('mdtohtml:content');
  editor.setValue(saved ?? SAMPLE);
  renderPreview();
  updateStats();
}

function scheduleSave() {
  clearTimeout(saveTimer);
  setSaveIndicator('saving…', true);
  saveTimer = setTimeout(() => {
    localStorage.setItem('mdtohtml:content', editor.getValue());
    setSaveIndicator('saved', false);
  }, 600);
}

function setSaveIndicator(text, isSaving) {
  const el = document.getElementById('save-indicator');
  el.textContent = text;
  el.className   = 'save-indicator' + (isSaving ? ' saving' : '');
}

/* ── Preview ─────────────────────────────────────────────────────────────── */

function renderPreview() {
  const raw   = editor.getValue();
  const dirty = marked.parse(raw);
  const clean = DOMPurify.sanitize(dirty);
  document.getElementById('preview').innerHTML = clean;

  // Defer layout-dependent updates one tick so the DOM has painted
  requestAnimationFrame(() => {
    refreshPageLines();
    updatePageCount();
    if (fitPage) applyFit();
  });
}

/* ── Theme ───────────────────────────────────────────────────────────────── */

function initTheme() {
  const select = document.getElementById('theme-select');
  const saved  = localStorage.getItem('mdtohtml:theme') ?? 'terminal';

  select.value = saved;
  applyTheme(saved);

  select.addEventListener('change', () => {
    applyTheme(select.value);
    localStorage.setItem('mdtohtml:theme', select.value);
  });
}

function applyTheme(name) {
  currentTheme = name;
  document.getElementById('preview-theme').href = `css/themes/${name}.css`;
  document.getElementById('theme-badge').textContent = name;

  // Theme CSS affects layout; wait for it to load before recalculating
  document.getElementById('preview-theme').onload = () => {
    requestAnimationFrame(() => {
      refreshPageLines();
      updatePageCount();
      if (fitPage) applyFit();
    });
  };
}

/* ── Stats ───────────────────────────────────────────────────────────────── */

function updateStats() {
  const text  = editor.getValue();
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  document.getElementById('word-count').textContent = `${words} word${words !== 1 ? 's' : ''}`;
  document.getElementById('char-count').textContent = `${text.length} char${text.length !== 1 ? 's' : ''}`;
}

/* ── Page controls ───────────────────────────────────────────────────────── */

function initPageControls() {
  // Restore persisted state
  const savedPaper   = localStorage.getItem('mdtohtml:paper')   ?? 'a4';
  const savedLines   = localStorage.getItem('mdtohtml:lines')   === 'true';
  const savedFit     = localStorage.getItem('mdtohtml:fit')     === 'true';
  const savedCompact = localStorage.getItem('mdtohtml:compact') === 'true';

  currentPaper = savedPaper;
  document.getElementById('paper-select').value = savedPaper;

  if (savedLines)   toggleLines(true);
  if (savedCompact) toggleCompact(true);
  if (savedFit)     toggleFit(true);

  // Paper size
  document.getElementById('paper-select').addEventListener('change', (e) => {
    currentPaper = e.target.value;
    localStorage.setItem('mdtohtml:paper', currentPaper);
    refreshPageLines();
    updatePageCount();
    if (fitPage) applyFit();
  });

  // Toggle buttons
  document.getElementById('btn-lines').addEventListener('click',   () => toggleLines());
  document.getElementById('btn-fit').addEventListener('click',     () => toggleFit());
  document.getElementById('btn-compact').addEventListener('click', () => toggleCompact());
}

function toggleLines(forceOn = null) {
  showLines = forceOn !== null ? forceOn : !showLines;
  document.getElementById('btn-lines').classList.toggle('active', showLines);
  localStorage.setItem('mdtohtml:lines', showLines);
  refreshPageLines();
}

function toggleFit(forceOn = null) {
  fitPage = forceOn !== null ? forceOn : !fitPage;
  document.getElementById('btn-fit').classList.toggle('active', fitPage);
  localStorage.setItem('mdtohtml:fit', fitPage);

  if (fitPage) {
    applyFit();
    // Watch for pane resize
    fitObserver = new ResizeObserver(() => { if (fitPage) applyFit(); });
    fitObserver.observe(document.getElementById('preview-scroll'));
  } else {
    clearFit();
    if (fitObserver) { fitObserver.disconnect(); fitObserver = null; }
  }
}

function toggleCompact(forceOn = null) {
  compactMode = forceOn !== null ? forceOn : !compactMode;
  document.getElementById('btn-compact').classList.toggle('active', compactMode);
  document.getElementById('preview').classList.toggle('compact', compactMode);
  localStorage.setItem('mdtohtml:compact', compactMode);

  requestAnimationFrame(() => {
    refreshPageLines();
    updatePageCount();
    if (fitPage) applyFit();
  });
}

/* ── Fit-to-page ─────────────────────────────────────────────────────────── */

function applyFit() {
  const scroll  = document.getElementById('preview-scroll');
  const wrapper = document.getElementById('preview-zoom-wrapper');
  const paper   = PAPER[currentPaper];

  const availableW = scroll.clientWidth - 48; // breathing room
  const scale      = Math.min(1, availableW / paper.w);

  wrapper.style.width           = `${paper.w}px`;
  wrapper.style.transformOrigin = 'top center';
  wrapper.style.transform       = `scale(${scale})`;
  // Shrink the space the (now scaled) wrapper occupies in flow
  wrapper.style.marginBottom    = `${(wrapper.scrollHeight * scale) - wrapper.scrollHeight}px`;
  wrapper.classList.add('fit-mode');

  refreshPageLines();
}

function clearFit() {
  const wrapper = document.getElementById('preview-zoom-wrapper');
  wrapper.style.width           = '';
  wrapper.style.transform       = '';
  wrapper.style.transformOrigin = '';
  wrapper.style.marginBottom    = '';
  wrapper.classList.remove('fit-mode');

  refreshPageLines();
}

/* ── Page boundary lines ─────────────────────────────────────────────────── */

function refreshPageLines() {
  const overlay = document.getElementById('page-overlay');
  overlay.innerHTML = '';

  if (!showLines) return;

  const preview  = document.getElementById('preview');
  const pageH    = PAPER[currentPaper].h;
  const totalH   = preview.scrollHeight;
  const label    = PAPER[currentPaper].label;

  for (let page = 1; page * pageH < totalH + pageH; page++) {
    const y    = page * pageH;
    const line = document.createElement('div');
    line.className        = 'page-line';
    line.style.top        = `${y}px`;
    line.dataset.label    = `${label} · page ${page}`;
    overlay.appendChild(line);
  }
}

/* ── Page count ──────────────────────────────────────────────────────────── */

function updatePageCount() {
  const preview = document.getElementById('preview');
  const pageH   = PAPER[currentPaper].h;
  const pages   = preview.scrollHeight / pageH;
  const display = pages < 0.05 ? '0.0' : pages.toFixed(1);
  document.getElementById('page-count').textContent = `~${display} pages`;
}

/* ── App UI theme (dark / light) ─────────────────────────────────────────── */

function initAppTheme() {
  const saved = localStorage.getItem('mdtohtml:ui-theme') ?? 'dark';
  applyAppTheme(saved);

  document.getElementById('btn-theme-toggle').addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
    applyAppTheme(next);
    localStorage.setItem('mdtohtml:ui-theme', next);
  });
}

function applyAppTheme(mode) {
  const isLight = mode === 'light';
  document.documentElement.dataset.theme = isLight ? 'light' : 'dark';
  document.getElementById('btn-theme-toggle').textContent = isLight ? '☾' : '☀';

  // Swap CodeMirror theme to match
  if (editor) editor.setOption('theme', isLight ? 'eclipse' : 'dracula');
}

/* ── Export buttons ──────────────────────────────────────────────────────── */

function initExportButtons() {
  document.getElementById('btn-copy').addEventListener('click',     copyHTML);
  document.getElementById('btn-download').addEventListener('click', downloadHTML);
  document.getElementById('btn-pdf').addEventListener('click',      exportPDF);
}

/* ── Divider (drag to resize) ────────────────────────────────────────────── */

function initDivider() {
  const divider    = document.getElementById('divider');
  const editorPane = document.getElementById('editor-pane');
  const workspace  = document.getElementById('workspace');
  let dragging     = false;

  divider.addEventListener('mousedown', (e) => {
    dragging = true;
    divider.classList.add('dragging');
    document.body.style.cursor     = 'col-resize';
    document.body.style.userSelect = 'none';
    e.preventDefault();
  });

  document.addEventListener('mousemove', (e) => {
    if (!dragging) return;
    const rect    = workspace.getBoundingClientRect();
    const pct     = ((e.clientX - rect.left) / rect.width) * 100;
    const clamped = Math.max(20, Math.min(80, pct));
    editorPane.style.width = `${clamped}%`;
    editor.refresh();
  });

  document.addEventListener('mouseup', () => {
    if (!dragging) return;
    dragging = false;
    divider.classList.remove('dragging');
    document.body.style.cursor     = '';
    document.body.style.userSelect = '';
  });
}
