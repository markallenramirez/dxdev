const MAX_EDITABLE_SIZE = 200000;

const $id = (id) => document.getElementById(id);
const demo = location.pathname.slice(new URL(document.baseURI).pathname.length).replace(/\/$/, '');
const demoUrl = new URL(`demos/${demo}/`, document.baseURI);
const originals = new Map();
const files = new Map();
let editor;

const parse = (html) => new DOMParser().parseFromString(html, 'text/html');
const text = (name) => files.get(name).getValue();
const isDirty = () => [...files.keys()].some((name) => text(name) !== originals.get(name));
const localName = (url) => (url || '').replace(/^\.\//, '').replace(/[?#].*$/, '');
const assets = (page) => [...page.querySelectorAll('script, style, link[rel="stylesheet"]')];
const assetUrl = (el) => el.getAttribute(el.tagName === 'LINK' ? 'href' : 'src');

function createDoc(name, content) {
  const mode = { html: 'htmlmixed', css: 'css', js: 'javascript' }[name.split('.').pop()];
  const doc = CodeMirror.Doc(content, mode);
  files.set(name, doc);
  return doc;
}

async function load(name) {
  const url = new URL(name, demoUrl);
  const head = await fetch(url, { method: 'HEAD' });
  if (!head.ok || Number(head.headers.get('content-length')) > MAX_EDITABLE_SIZE) return;
  const content = await (await fetch(url)).text();
  if (content.length > MAX_EDITABLE_SIZE) return;
  originals.set(name, createDoc(name, content).getValue());
}

function run() {
  const page = parse(text('index.html'));
  assets(page).forEach((el) => {
    const name = localName(assetUrl(el));
    if (!files.has(name)) return;
    const isLink = el.tagName === 'LINK';
    const inline = page.createElement(isLink ? 'style' : 'script');
    if (!isLink && el.type) inline.type = el.type;
    inline.textContent = isLink ? text(name) : text(name).replace(/<\/script/gi, '<\\/script');
    el.replaceWith(inline);
  });
  const base = page.createElement('base');
  base.href = demoUrl.href;
  page.head.prepend(base);
  const preview = $id('preview').cloneNode();
  preview.srcdoc = `<!doctype html>\n${page.documentElement.outerHTML}`;
  $id('preview').replaceWith(preview);
}

function show(name) {
  if (editor.getDoc() !== files.get(name)) editor.swapDoc(files.get(name));
  [...$id('tabs').children].forEach((tab) => tab.classList.toggle('active', tab.textContent === name));
}

function reset() {
  if (isDirty() && !confirm('Discard your edits?')) return;
  originals.forEach((content, name) => files.get(name).setValue(content));
  run();
}

function applyEditorTheme() {
  editor.setOption('theme', document.documentElement.dataset.theme === 'dark' ? 'material-darker' : 'default');
}

function initSplitter() {
  const splitter = $id('splitter');
  const isStacked = () => getComputedStyle($id('splitter').parentElement).flexDirection === 'column';
  let size = 50;
  const resize = (percent) => {
    size = Math.min(85, Math.max(15, percent));
    $id('editor').style.setProperty('--editor-size', `${size}%`);
    splitter.setAttribute('aria-valuenow', Math.round(size));
    editor.refresh();
  };
  splitter.onpointerdown = (e) => { e.preventDefault(); splitter.setPointerCapture(e.pointerId); };
  splitter.onpointermove = (e) => {
    if (!splitter.hasPointerCapture(e.pointerId)) return;
    const area = splitter.parentElement.getBoundingClientRect();
    resize(100 * (isStacked() ? (e.clientY - area.top) / area.height : (e.clientX - area.left) / area.width));
  };
  splitter.ondblclick = () => resize(50);
  splitter.onkeydown = (e) => {
    const step = { ArrowLeft: -2, ArrowUp: -2, ArrowRight: 2, ArrowDown: 2 }[e.key];
    if (!step) return;
    e.preventDefault();
    resize(size + step);
  };
  resize(size);
}

function applyView() {
  const full = new URLSearchParams(location.search).get('view') === 'full';
  document.body.classList.toggle('full', full);
  if (!full && editor) editor.refresh();
}

function openFullPage() {
  run();
  history.pushState(null, '', `${location.pathname}?view=full`);
  applyView();
}

async function init() {
  if (!/^[\w-]+$/.test(demo)) throw new Error('Unknown demo.');
  applyView();
  $id('name').textContent = demo;
  document.title = `${demo} - dxdev`;

  await load('index.html');
  if (!files.has('index.html')) throw new Error(`Could not load demos/${demo}/index.html.`);
  const names = assets(parse(text('index.html')))
    .map((el) => localName(assetUrl(el)))
    .filter((name) => /^[\w.-]+\.(js|css)$/.test(name));
  for (const name of new Set(names)) await load(name);

  editor = CodeMirror($id('code'), {
    lineNumbers: true,
    tabSize: 2,
    extraKeys: { 'Ctrl-Enter': run, 'Cmd-Enter': run },
  });
  applyEditorTheme();
  document.addEventListener('themechange', applyEditorTheme);
  initSplitter();
  files.forEach((_, name) => {
    const tab = document.createElement('button');
    tab.textContent = name;
    tab.onclick = () => show(name);
    $id('tabs').append(tab);
  });

  $id('run').onclick = run;
  $id('reset').onclick = reset;
  $id('full').onclick = openFullPage;
  window.addEventListener('popstate', applyView);
  window.addEventListener('beforeunload', (e) => { if (isDirty()) e.preventDefault(); });

  show(files.has('index.js') ? 'index.js' : 'index.html');
  run();
}

init().catch((error) => {
  document.body.classList.remove('full');
  $id('message').textContent = error.message;
});
