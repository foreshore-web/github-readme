/* global ICONS, Markdown, RepoImport, marked, DOMPurify */
const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];

function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'value' || k === 'checked') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat().filter((x) => x !== null && x !== undefined && x !== false));
  return el;
}
function icon(name) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24');
  s.setAttribute('aria-hidden', 'true');
  s.innerHTML = ICONS[name];
  return s;
}

/* ---------- Section types ---------- */

const ALIGN = ['align', 'Position', 'select', { options: { center: 'Centered', left: 'Left', right: 'Right' } }];
const TITLE = ['title', 'Heading', 'text', { hint: 'Leave empty for no heading.' }];
const BADGE_STYLE = ['style', 'Badge style', 'select', { options: { 'for-the-badge': 'Large', flat: 'Rounded', 'flat-square': 'Square', plastic: 'Glossy' } }];
const LOGO = ['logo', 'Icon', 'text', { half: true, list: 'logos', ph: 'github', hint: 'Pick one, or type any name from simpleicons.org.' }];
const WIDTH = ['width', 'Width in pixels', 'number', { ph: 'Original size' }];
const IMG_HINT = 'Paste a web address, or a path in your repo such as ./docs/screenshot.png';

const TYPES = {
  header: { name: 'Title', icon: 'type', make: { title: '', tagline: '', logo: '', width: '120', align: 'center' }, fields: [
    ['title', 'Project name', 'text', { ph: 'My project' }], ['tagline', 'One-line description', 'text', { ph: 'What it does, in a sentence' }],
    ['logo', 'Logo', 'url', { ph: 'https://…/logo.png', hint: IMG_HINT }], ['width', 'Logo width in pixels', 'number'], ALIGN] },
  banner: { name: 'Banner', icon: 'panel-top', make: { text: '', desc: '', shape: 'waving', color: '#0f5c4d', fontColor: '#ffffff', height: '200' }, fields: [
    ['text', 'Banner text', 'text'], ['desc', 'Smaller text below', 'text'],
    ['shape', 'Shape', 'select', { options: { waving: 'Waves', rect: 'Rectangle', rounded: 'Rounded', soft: 'Soft corners', slice: 'Slanted', cylinder: 'Pill', egg: 'Egg', shark: 'Shark fin', venom: 'Drips' } }],
    ['height', 'Height in pixels', 'number'], ['color', 'Background', 'color'], ['fontColor', 'Text color', 'color']] },
  badges: { name: 'Badges', icon: 'badge-check', make: { style: 'for-the-badge', align: 'center', items: [{}] }, fields: [BADGE_STYLE, ALIGN,
    ['items', 'Badges', 'items', { one: 'badge', make: { label: '', message: '', color: '#0f766e', logo: '', link: '' }, fields: [
      ['label', 'Left text', 'text', { half: true, ph: 'license' }], ['message', 'Right text', 'text', { half: true, ph: 'MIT' }], LOGO, ['color', 'Color', 'color'], ['link', 'Opens this link', 'url', { ph: 'https://' }]] }]] },
  links: { name: 'Link buttons', icon: 'link', make: { title: '', align: 'center', items: [{}] }, fields: [TITLE, ALIGN,
    ['items', 'Buttons', 'items', { one: 'button', make: { label: '', link: '', logo: '', color: '#24292f' }, fields: [
      ['label', 'Text', 'text', { ph: 'Website' }], ['link', 'Link', 'url', { ph: 'https://', hint: 'The button appears once it has text and a link.' }], LOGO, ['color', 'Color', 'color']] }]] },
  text: { name: 'Text', icon: 'list', make: { title: '', text: '' }, fields: [TITLE, ['text', 'Text', 'rich']] },
  image: { name: 'Image', icon: 'image', make: { title: '', src: '', alt: '', caption: '', width: '', link: '', align: 'center' }, fields: [
    ['src', 'Image', 'url', { ph: 'https://…/screenshot.png', hint: IMG_HINT }], ['alt', 'Describe the image', 'text', { hint: 'Read aloud to people who cannot see it.' }],
    ['caption', 'Caption', 'text'], WIDTH, ALIGN, ['link', 'Opens this link', 'url', { ph: 'https://' }], TITLE] },
  icons: { name: 'Tech icons', icon: 'layers', make: { title: 'Built with', icons: [], theme: 'dark', perline: '10', align: 'center' }, fields: [
    ['icons', 'Icons', 'icons'], TITLE, ['theme', 'Tile color', 'select', { options: { dark: 'Dark', light: 'Light' } }], ['perline', 'Icons per row', 'number'], ALIGN] },
  features: { name: 'Features', icon: 'sparkles', make: { title: 'Features', layout: 'grid2', items: [{}, {}] }, fields: [TITLE,
    ['layout', 'Layout', 'select', { options: { grid2: 'Two columns', grid3: 'Three columns', list: 'List' } }],
    ['items', 'Features', 'items', { one: 'feature', make: { emoji: '', name: '', text: '' }, fields: [
      ['emoji', 'Emoji', 'text', { ph: '⚡' }], ['name', 'Name', 'text'], ['text', 'Description', 'text']] }]] },
  code: { name: 'Code', icon: 'code', make: { title: '', text: '', lang: 'bash', code: '' }, fields: [TITLE, ['text', 'Text above the code', 'rich', { rows: 2 }],
    ['lang', 'Language', 'text', { list: 'langs', hint: 'Sets the coloring. Use mermaid to draw a diagram.' }], ['code', 'Code', 'code']] },
  table: { name: 'Table', icon: 'table', make: { title: '', rows: [['', ''], ['', '']] }, fields: [TITLE, ['rows', 'Table', 'table']] },
  checklist: { name: 'Checklist', icon: 'list-checks', make: { title: 'Roadmap', items: [{}] }, fields: [TITLE,
    ['items', 'Tasks', 'items', { one: 'task', make: { text: '', done: false }, fields: [['text', 'Task', 'text'], ['done', 'Done', 'check']] }]] },
  alert: { name: 'Callout', icon: 'info', make: { kind: 'NOTE', text: '' }, fields: [
    ['kind', 'Kind', 'select', { options: { NOTE: 'Note', TIP: 'Tip', IMPORTANT: 'Important', WARNING: 'Warning', CAUTION: 'Caution' } }], ['text', 'Text', 'rich', { rows: 3 }]] },
  details: { name: 'Fold-out', icon: 'chevrons-up-down', make: { summary: '', text: '' }, fields: [['summary', 'Always visible line', 'text', { ph: 'Click to see more' }], ['text', 'Hidden text', 'rich', { hint: 'Appears once both boxes are filled.' }]] },
  quote: { name: 'Quote', icon: 'quote', make: { text: '', by: '' }, fields: [['text', 'Quote', 'rich', { rows: 3 }], ['by', 'Who said it', 'text']] },
  video: { name: 'YouTube video', icon: 'play', make: { title: '', link: '', alt: '', width: '480' }, fields: [
    ['link', 'YouTube link', 'url', { ph: 'https://youtu.be/…', hint: 'GitHub cannot play YouTube inside a README, so this shows the thumbnail and links to the video.' }], ['alt', 'Describe the video', 'text'], WIDTH, TITLE] },
  stats: { name: 'Repo stats', icon: 'star', make: { title: '', repo: '', style: 'flat', stars: true, forks: true, issues: true, license: true, commit: true, people: true, history: false }, fields: [
    ['repo', 'Repository', 'text', { ph: 'owner/name', hint: 'Must be public. The numbers update by themselves.' }], TITLE, [...BADGE_STYLE.slice(0, 3), { ...BADGE_STYLE[3], full: true }],
    ['stars', 'Stars', 'check'], ['forks', 'Forks', 'check'], ['issues', 'Open issues', 'check'], ['license', 'License', 'check'], ['commit', 'Last commit', 'check'], ['people', 'Contributor photos', 'check'], ['history', 'Star history chart', 'check']] },
  toc: { name: 'Contents', icon: 'list-tree', make: { title: 'Contents' }, fields: [['title', 'Heading', 'text', { hint: 'Links to every section heading, and stays up to date as you edit.' }]] },
  divider: { name: 'Divider', icon: 'minus', make: {}, fields: [] },
  raw: { name: 'Your own Markdown', icon: 'file-code', make: { text: '' }, fields: [['text', 'Markdown or HTML', 'code', { hint: 'Goes into the file exactly as typed.' }]] },
};

const LOGOS = 'github npm pypi docker python javascript typescript react nodedotjs rust go discord youtube x instagram telegram whatsapp gmail reddit medium twitch bluesky mastodon patreon kofi buymeacoffee vercel netlify figma'.split(' ');
const LANGS = 'bash js ts jsx tsx json html css python java kotlin swift c cpp csharp go rust ruby php sql yaml toml dockerfile diff mermaid text'.split(' ');
const TECH = 'js ts html css sass tailwind bootstrap react nextjs vue nuxtjs svelte angular astro redux vite webpack nodejs express nestjs deno bun python django flask fastapi java spring kotlin swift dart flutter c cpp cs dotnet go rust ruby rails php laravel wordpress mysql postgres mongodb redis sqlite supabase firebase prisma graphql docker kubernetes aws gcp azure vercel netlify cloudflare nginx linux bash git github gitlab githubactions vscode vim figma ps ai blender unity godot unreal arduino raspberrypi tensorflow pytorch jest cypress electron threejs md discord'.split(' ');

/* ---------- State ---------- */

const KEY = 'readme-builder';
const uid = () => Math.random().toString(36).slice(2, 9);
const copyOf = (x) => JSON.parse(JSON.stringify(x));

function make(type, data = {}) {
  const def = TYPES[type];
  const b = { ...copyOf(def.make), ...data, type, id: uid() };
  for (const [key, , kind, o] of def.fields) if (kind === 'items') b[key] = b[key].map((i) => ({ ...o.make, ...i }));
  return b;
}

const example = () => [
  make('banner', { text: 'Trailmix', desc: 'Plan a day hike from your terminal' }),
  make('badges', { items: [{ label: 'version', message: '1.0.0', color: '#0f766e' }, { label: 'license', message: 'MIT', color: '#b45309' }, { label: 'made with', message: 'Node', color: '#3f6212', logo: 'nodedotjs' }] }),
  make('text', { text: 'Trailmix finds a trail near you, checks the **weather**, and prints a packing list.\nThis is an example. Click any part of it to change it.' }),
  make('toc'),
  make('features', { items: [{ emoji: '🥾', name: 'Trails nearby', text: 'Search by distance, climb and time.' }, { emoji: '🌦️', name: 'Weather check', text: 'See the forecast for the hours you are out.' }, { emoji: '🎒', name: 'Packing list', text: 'Built from the route and the season.' }, { emoji: '🗺️', name: 'Works offline', text: 'Save a route before you lose signal.' }] }),
  make('code', { title: 'Install', text: 'You need Node 22 or later.', lang: 'bash', code: 'npm install -g trailmix\ntrailmix near "Lake District" --hours 4' }),
  make('alert', { kind: 'TIP', text: 'Add `--save` to keep the route for offline use.' }),
  make('icons', { icons: ['nodejs', 'ts', 'sqlite', 'docker', 'githubactions'] }),
  make('checklist', { items: [{ text: 'Trail search', done: true }, { text: 'Offline routes', done: true }, { text: 'Share a hike with friends' }] }),
  make('details', { summary: 'Where does the trail data come from?', text: 'Put longer answers in a fold-out like this one, so the page stays short.' }),
];

function parse(json) {
  const list = JSON.parse(json);
  if (!Array.isArray(list)) throw new Error('not a list');
  return list.filter((b) => b && Object.hasOwn(TYPES, b.type)).map((b) => make(b.type, b));
}
function load() {
  try { const s = localStorage.getItem(KEY); if (s) return parse(s); } catch (e) { console.warn('Could not read the saved draft', e); }
  return example();
}

let blocks = load();
let openId = null;
let output = '';
let saveFailed = false;

function save() {
  try { localStorage.setItem(KEY, JSON.stringify(blocks)); saveFailed = false; }
  catch { if (!saveFailed) toast('Your browser is blocking saved drafts. Copy your README before you close this tab.'); saveFailed = true; }
}

/* ---------- Preview ---------- */

const ALERT_ICONS = { note: 'info', tip: 'sparkles', important: 'flag', warning: 'info', caution: 'info' };

function toHtml(md) {
  const box = h('div');
  // GitHub drops these too, so the preview does not promise them.
  box.append(DOMPurify.sanitize(marked.parse(md), { RETURN_DOM_FRAGMENT: true, FORBID_ATTR: ['style', 'class', 'id'], FORBID_TAGS: ['style', 'form', 'button', 'textarea', 'select', 'video', 'audio', 'svg', 'math'] }));
  for (const q of $$('blockquote', box)) {
    const p = q.firstElementChild, first = p?.firstChild;
    const m = first?.nodeType === 3 && first.data.match(/^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*/);
    if (!m) continue;
    const kind = m[1].toLowerCase();
    first.data = first.data.slice(m[0].length);
    if (!p.textContent.trim() && !p.children.length) p.remove();
    q.replaceWith(h('div', { class: `markdown-alert markdown-alert-${kind}` },
      h('p', { class: 'markdown-alert-title' }, icon(ALERT_ICONS[kind]), kind[0].toUpperCase() + kind.slice(1)), [...q.childNodes]));
  }
  for (const c of $$('li input[type=checkbox]', box)) {
    c.className = 'task-list-item-checkbox';
    c.closest('li').className = 'task-list-item';
    c.closest('ul,ol').className = 'contains-task-list';
  }
  for (const a of $$('a[href]', box)) { a.target = '_blank'; a.rel = 'noopener noreferrer'; }
  return box;
}

const shown = new Map(); // block id -> { md, el }, so unchanged images do not reload

function refresh() {
  const parts = Markdown.build(blocks);
  output = Markdown.text(parts);
  const root = $('#preview');
  $('.blank', root)?.remove();
  const live = new Set(parts.map((p) => p.id));
  for (const [id, s] of shown) if (!live.has(id)) { s.el.remove(); shown.delete(id); }
  parts.forEach((p, i) => {
    let s = shown.get(p.id);
    if (!s || s.md !== p.md) {
      const el = toHtml(p.md);
      el.className = 'part';
      el.dataset.id = p.id;
      el.hidden = !p.md;
      if (s) s.el.replaceWith(el);
      s = { md: p.md, el };
      shown.set(p.id, s);
    }
    if (root.children[i] !== s.el) root.insertBefore(s.el, root.children[i] || null);
  });
  if (!output) root.append(h('p', { class: 'blank' }, 'Your README shows up here as you fill in the boxes.'));
  $('#source').textContent = output || 'Nothing to copy yet.';
  for (const b of $$('[data-copy],[data-download]')) b.disabled = !output;
  markOpen();
}

let timer;
function changed(now) {
  clearTimeout(timer);
  const run = () => { timer = 0; save(); refresh(); };
  if (now) run(); else timer = setTimeout(run, 250);
}
const flush = () => { if (timer) changed(true); };

function markOpen() { for (const [id, s] of shown) s.el.classList.toggle('open', id === openId); }

function revealInPreview() {
  const el = shown.get(openId)?.el, paper = $('#paper');
  if (!el || el.hidden || document.body.dataset.view === 'markdown') return;
  const a = el.getBoundingClientRect(), p = paper.getBoundingClientRect();
  if (a.top < p.top || a.top > p.bottom - 80) paper.scrollTo({ top: paper.scrollTop + a.top - p.top - 32, behavior: calm() });
}
const calm = () => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth');

/* ---------- Editor ---------- */

function field(target, [key, label, kind, o = {}], redraw) {
  const id = 'f' + uid();
  const set = (v) => { target[key] = v; changed(); };
  const hint = o.hint && h('p', { class: 'hint', id: id + 'h' }, o.hint);
  const common = { id, 'aria-describedby': o.hint ? id + 'h' : null };
  const wrap = (control, cls = '') => h('div', { class: `field ${cls}` }, h('label', { for: id }, label), control, hint);

  if (kind === 'check') {
    return h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: !!target[key], onchange: (e) => { set(e.target.checked); } }), label);
  }
  if (kind === 'select') {
    const sel = h('select', { ...common, onchange: (e) => set(e.target.value) }, Object.entries(o.options).map(([v, n]) => h('option', { value: v }, n)));
    sel.value = target[key];
    return wrap(sel, o.full ? '' : 'half');
  }
  if (kind === 'color') return wrap(h('input', { ...common, type: 'color', value: target[key], oninput: (e) => set(e.target.value) }), 'half');
  if (kind === 'number') return wrap(h('input', { ...common, type: 'number', min: 1, max: 2000, inputmode: 'numeric', placeholder: o.ph, value: target[key], oninput: (e) => set(e.target.value) }), 'half');
  if (kind === 'code' || kind === 'rich') {
    const area = h('textarea', { ...common, rows: o.rows || 6, class: kind === 'code' ? 'mono' : null, spellcheck: kind === 'code' ? 'false' : null, value: target[key], oninput: (e) => set(e.target.value) });
    if (kind === 'code') return wrap(area);
    return h('div', { class: 'field' }, h('label', { for: id }, label), h('div', { class: 'rich' }, formatBar(area), area), hint);
  }
  if (kind === 'items') return itemsField(target[key], label, o, redraw);
  if (kind === 'table') return tableField(target, key, redraw);
  if (kind === 'icons') return iconsField(target, key);
  // "url" stays a text box: type=url would reject ./repo/paths.
  return wrap(h('input', { ...common, type: 'text', inputmode: kind === 'url' ? 'url' : null, spellcheck: kind === 'url' ? 'false' : null, autocomplete: 'off', list: o.list, placeholder: o.ph, value: target[key], oninput: (e) => set(e.target.value) }), o.half ? 'half' : '');
}

function formatBar(area) {
  const around = (a, b, sample) => () => {
    const { selectionStart: s, selectionEnd: e, value } = area;
    const pick = value.slice(s, e) || sample;
    area.setRangeText(a + pick + b, s, e, 'end');
    done(s + a.length, s + a.length + pick.length);
  };
  const link = () => {
    const { selectionStart: s, selectionEnd: e, value } = area;
    const pick = value.slice(s, e) || 'link text';
    area.setRangeText(`[${pick}](https://)`, s, e, 'end');
    done(s + pick.length + 3, s + pick.length + 11);
  };
  const lines = (mark) => () => {
    const { selectionStart: s, selectionEnd: e, value } = area;
    const from = value.lastIndexOf('\n', s - 1) + 1;
    const next = value.slice(from, e).split('\n').map((l) => mark + l).join('\n');
    area.setRangeText(next, from, e, 'end');
    done(from + next.length, from + next.length);
  };
  const done = (s, e) => { area.focus(); area.setSelectionRange(s, e); area.dispatchEvent(new Event('input')); };
  const btn = (name, ic, onclick) => h('button', { type: 'button', 'aria-label': name, title: name, onclick }, icon(ic));
  return h('div', { class: 'format', role: 'group', 'aria-label': 'Formatting' },
    btn('Bold', 'bold', around('**', '**', 'bold')), btn('Italic', 'italic', around('_', '_', 'italic')), btn('Strikethrough', 'strikethrough', around('~~', '~~', 'crossed out')),
    btn('Code', 'code', around('`', '`', 'code')), btn('Link', 'link', link), btn('Bulleted list', 'list', lines('- ')));
}

function itemsField(items, label, o, redraw) {
  return h('div', { class: 'field items', role: 'group', 'aria-label': label },
    items.map((item, i) => h('fieldset', {}, h('legend', {}, `${o.one[0].toUpperCase()}${o.one.slice(1)} ${i + 1}`),
      o.fields.map((f) => field(item, f, redraw)),
      h('button', { type: 'button', class: 'remove', 'aria-label': `Remove ${o.one} ${i + 1}`, title: 'Remove', onclick: () => { undoable(`Removed ${o.one}`); items.splice(i, 1); redraw('.add'); } }, icon('x')))),
    h('button', { type: 'button', class: 'add', onclick: () => { items.push({ ...o.make }); redraw('fieldset:last-of-type input'); } }, icon('plus'), `Add ${o.one}`));
}

function tableField(b, key, redraw) {
  const rows = b[key], cols = rows[0].length;
  const act = (name, ic, fn, disabled) => h('button', { type: 'button', class: 'add', disabled, onclick: () => { fn(); redraw(); } }, icon(ic), name);
  return h('div', { class: 'field' },
    h('div', { class: 'grid-wrap' }, h('table', { class: 'grid' }, rows.map((r, y) => h('tr', {}, r.map((v, x) => h(y ? 'td' : 'th', {},
      h('input', { type: 'text', value: v, placeholder: y ? '' : `Column ${x + 1}`, 'aria-label': y ? `Row ${y}, column ${x + 1}` : `Heading for column ${x + 1}`, oninput: (e) => { r[x] = e.target.value; changed(); } }))))))),
    h('div', { class: 'row' },
      act('Add row', 'plus', () => rows.push(Array(cols).fill(''))),
      act('Add column', 'plus', () => rows.forEach((r) => r.push(''))),
      act('Last row', 'x', () => { undoable('Removed row'); rows.pop(); }, rows.length < 2),
      act('Last column', 'x', () => { undoable('Removed column'); rows.forEach((r) => r.pop()); }, cols < 2)));
}

function iconsField(b, key) {
  const id = 'f' + uid();
  const list = h('div', { class: 'tech' }, TECH.map((t) => h('button', {
    type: 'button', 'data-tech': t, 'aria-pressed': String(b[key].includes(t)), onclick: (e) => {
      b[key] = b[key].includes(t) ? b[key].filter((x) => x !== t) : [...b[key], t];
      e.currentTarget.setAttribute('aria-pressed', String(b[key].includes(t)));
      changed(true);
    } }, h('img', { src: `https://skillicons.dev/icons?i=${t}`, alt: '', width: 24, height: 24, loading: 'lazy' }), t)));
  const none = h('p', { class: 'hint', hidden: true }, 'No icon with that name. Try a shorter word.');
  return h('div', { class: 'field' }, h('label', { for: id }, 'Find an icon'),
    h('input', { id, type: 'search', placeholder: 'react', oninput: (e) => {
      const q = e.target.value.trim().toLowerCase();
      let n = 0;
      for (const x of list.children) { x.hidden = !x.dataset.tech.includes(q); if (!x.hidden) n++; }
      none.hidden = n > 0;
    } }), list, none);
}

function summary(b) {
  const first = b.items?.map((i) => i.name || i.label || i.text).filter(Boolean).join(', ');
  const title = b.title === TYPES[b.type].name ? '' : b.title;
  return title || b.text || b.summary || b.repo || b.alt || b.src || b.link || b.icons?.join(', ') || first || '';
}

function card(b) {
  const def = TYPES[b.type], isOpen = b.id === openId, i = blocks.indexOf(b);
  const bodyId = 'b' + b.id;
  const peek = h('span', { class: 'peek' }, summary(b));
  const tool = (name, ic, onclick, disabled, act) => h('button', { type: 'button', 'aria-label': `${name}: ${def.name}`, title: name, 'data-act': act, disabled, onclick }, icon(ic));
  const grip = h('span', { class: 'grip', draggable: 'true', title: 'Drag to reorder', 'aria-hidden': 'true' }, icon('grip-vertical'));
  const el = h('article', { class: 'card' + (isOpen ? ' open' : ''), 'data-id': b.id },
    h('div', { class: 'bar' }, grip,
      h('h3', {}, h('button', { type: 'button', class: 'toggle', 'aria-expanded': String(isOpen), 'aria-controls': bodyId, onclick: () => { open(isOpen ? null : b.id); $(`[data-id="${b.id}"] .toggle`, $('#editor')).focus(); } },
        icon(def.icon), h('span', { class: 'kind' }, def.name), peek)),
      tool('Move up', 'arrow-up', () => move(i, i - 1, 'up'), i === 0, 'up'),
      tool('Move down', 'arrow-down', () => move(i, i + 1, 'down'), i === blocks.length - 1, 'down'),
      tool('Delete', 'trash-2', () => remove(i), false, 'delete')),
    isOpen && h('div', { class: 'body', id: bodyId, oninput: () => { peek.textContent = summary(b); } },
      def.fields.length ? def.fields.map((f) => field(b, f, (focus) => { changed(true); const n = card(b); el.replaceWith(n); if (focus) $$(focus, n).at(-1)?.focus(); }))
        : h('p', { class: 'hint' }, 'A line across the page. Nothing to fill in.')));
  grip.addEventListener('dragstart', (e) => { dragId = b.id; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', def.name); e.dataTransfer.setDragImage(el, 16, 16); el.classList.add('dragging'); });
  grip.addEventListener('dragend', () => { dragId = null; drawEditor(); });
  return el;
}

let dragId = null;
$('#editor').addEventListener('dragover', (e) => {
  if (!dragId) return;
  e.preventDefault();
  $$('.drop', e.currentTarget).forEach((x) => x.classList.remove('drop', 'after'));
  const c = e.target.closest('.card');
  if (c) { const r = c.getBoundingClientRect(); c.classList.add('drop'); c.classList.toggle('after', e.clientY > r.top + r.height / 2); }
});
$('#editor').addEventListener('drop', (e) => {
  const c = $('.drop', e.currentTarget);
  if (!dragId || !c) return;
  e.preventDefault();
  if (c.dataset.id === dragId) return;
  const [b] = blocks.splice(blocks.findIndex((x) => x.id === dragId), 1);
  blocks.splice(blocks.findIndex((x) => x.id === c.dataset.id) + (c.classList.contains('after') ? 1 : 0), 0, b);
  drawEditor();
  changed(true);
});

function drawEditor() {
  $('#editor').replaceChildren(...(blocks.length ? blocks.map(card) : [h('div', { class: 'empty' },
    h('h3', {}, 'Start with a title'), h('p', {}, 'Then add whatever your project needs from the list of sections.'),
    h('div', { class: 'row' }, h('button', { type: 'button', class: 'add', onclick: () => add('header') }, icon('plus'), 'Add a title'),
      h('button', { type: 'button', class: 'add', onclick: () => { blocks = example(); drawEditor(); changed(true); } }, 'Load the example')))]));
}

function open(id, reveal = true) {
  openId = id;
  drawEditor();
  markOpen();
  if (id && reveal) revealInPreview();
}
function add(type) {
  flush();
  const b = make(type), at = blocks.findIndex((x) => x.id === openId);
  blocks.splice(at < 0 ? blocks.length : at + 1, 0, b);
  changed(true);
  setView('edit');
  open(b.id);
  const el = $(`#editor [data-id="${b.id}"]`);
  el.scrollIntoView({ block: 'nearest', behavior: calm() });
  ($('.body input, .body textarea', el) || $('.toggle', el)).focus({ preventScroll: true });
}
function move(from, to, act) {
  const [b] = blocks.splice(from, 1);
  blocks.splice(to, 0, b);
  drawEditor();
  changed(true);
  const el = $(`#editor [data-id="${b.id}"]`);
  const same = $(`[data-act="${act}"]`, el);
  (same.disabled ? $('.toggle', el) : same).focus();
}
function remove(i) {
  undoable(`Deleted ${TYPES[blocks[i].type].name.toLowerCase()}`);
  blocks.splice(i, 1);
  drawEditor();
  changed(true);
  ($$('#editor .toggle')[Math.min(i, blocks.length - 1)] || $('#editor .add')).focus();
}

/* ---------- Toast and undo ---------- */

let toastTimer;
function toast(text, action) {
  clearTimeout(toastTimer);
  $('#toast').replaceChildren(h('span', {}, text), ...(action ? [h('button', { type: 'button', onclick: () => { hide(); action(); } }, 'Undo')] : []));
  $('#toast').classList.add('on');
  const hide = () => { $('#toast').classList.remove('on'); $('#toast').replaceChildren(); };
  toastTimer = setTimeout(hide, action ? 9000 : 5000);
}
function undoable(text) {
  const before = JSON.stringify(blocks), at = blocks.findIndex((b) => b.id === openId);
  toast(text, () => { $('#import-done').textContent = ''; blocks = parse(before); openId = blocks[at]?.id ?? null; drawEditor(); changed(true); $('#editor').focus(); });
}

/* ---------- Page controls ---------- */

async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* blocked or insecure page: use the old way */ }
  const area = h('textarea', { value: text, class: 'offscreen' });
  const back = document.activeElement;
  document.body.append(area);
  area.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch { /* handled by the caller */ }
  area.remove();
  back?.focus();
  return ok;
}
for (const btn of $$('[data-copy]')) btn.addEventListener('click', async () => {
  flush();
  if (!output) return;
  if (!await copyText(output)) { setView('markdown'); return toast('Your browser blocked copying. Select the Markdown and copy it yourself.'); }
  const label = $('span', btn);
  btn.classList.add('done');
  label.textContent = 'Copied';
  $('svg', btn).replaceWith(icon('check'));
  toast('Copied. Double-check it, then paste it into README.md.');
  clearTimeout(btn.timer);
  btn.timer = setTimeout(() => { btn.classList.remove('done'); label.textContent = 'Copy README'; $('svg', btn).replaceWith(icon('copy')); }, 2000);
});
for (const btn of $$('[data-download]')) btn.addEventListener('click', () => {
  flush();
  const link = h('a', { href: URL.createObjectURL(new Blob([output], { type: 'text/markdown' })), download: 'README.md' });
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
});
$('#clear').addEventListener('click', () => { if (!blocks.length) return; flush(); undoable('Cleared everything'); blocks = []; openId = null; drawEditor(); changed(true); });

$('#import').addEventListener('submit', async (e) => {
  e.preventDefault();
  const input = $('#repo'), btn = $('#build');
  const fail = (text) => { $('#import-error').textContent = text; input.setAttribute('aria-invalid', String(!!text)); if (text) input.focus(); };
  if (btn.getAttribute('aria-disabled') === 'true') return;
  fail('');
  $('#import-done').textContent = '';
  const path = Markdown.repoPath(input.value);
  if (!/^[\w-]+\//.test(path)) return fail('Paste a GitHub repository link, like https://github.com/owner/name. Links to live sites do not work here.');
  btn.setAttribute('aria-disabled', 'true');
  btn.textContent = 'Reading GitHub…';
  try {
    const data = await RepoImport.load(path);
    const next = RepoImport.draft(data).map(([type, d]) => make(type, d));
    flush();
    undoable('Replaced your sections');
    blocks = next;
    openId = null;
    drawEditor();
    changed(true);
    $('#paper').scrollTo(0, 0);
    const old = data.files.some((f) => /^readme(\.\w+)?$/i.test(f.name));
    $('#import-done').textContent = `Draft ready for ${data.repo.full_name}. Features is empty, because only you can describe those.${old ? ' This repository already has a README, so keep anything you need from it before you replace it.' : ''}`;
  } catch (err) {
    if (!(err instanceof RepoImport.ImportError)) console.error(err);
    fail(err instanceof RepoImport.ImportError ? err.message : 'Something in that repository could not be read. Your sections are unchanged.');
  } finally {
    btn.removeAttribute('aria-disabled');
    btn.textContent = 'Build my README';
  }
});

function setView(v) {
  document.body.dataset.view = v;
  const wide = matchMedia('(min-width: 900px)').matches;
  for (const b of $$('[data-set-view]')) b.setAttribute('aria-pressed', String(b.dataset.setView === v || (wide && v === 'edit' && b.dataset.setView === 'preview')));
}
for (const b of $$('[data-set-view]')) b.addEventListener('click', () => { flush(); setView(b.dataset.setView); });
matchMedia('(min-width: 900px)').addEventListener('change', () => setView(document.body.dataset.view));

function setTheme(t) {
  document.documentElement.dataset.theme = t;
  $('#md-light').disabled = t !== 'light';
  $('#md-dark').disabled = t !== 'dark';
  const next = t === 'dark' ? 'light' : 'dark';
  $('#theme').replaceChildren(icon(next === 'dark' ? 'moon' : 'sun'));
  $('#theme').title = `Switch to ${next} theme`;
  $('#theme').setAttribute('aria-label', `Switch to ${next} theme`);
}
$('#theme').addEventListener('click', () => {
  const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  setTheme(t);
  try { localStorage.setItem('readme-theme', t); } catch { /* the theme still applies for this visit */ }
});

$('#preview').addEventListener('click', (e) => {
  const a = e.target.closest('a');
  if (a && !a.getAttribute('href')?.startsWith('#')) return; // real links open in a new tab
  if (a) e.preventDefault();
  if (e.target.closest('summary') || String(getSelection())) return;
  const part = e.target.closest('.part');
  if (!part) return;
  setView('edit');
  open(part.dataset.id, false);
  const el = $(`#editor [data-id="${part.dataset.id}"]`);
  el.scrollIntoView({ block: 'nearest', behavior: calm() });
  ($('.body input:not([type=checkbox]), .body textarea', el) || $('.toggle', el)).focus({ preventScroll: true });
});
$('#preview').addEventListener('error', (e) => {
  if (e.target.tagName !== 'IMG') return;
  const src = e.target.getAttribute('src');
  const remote = /^(https?:)?\/\//.test(src);
  e.target.replaceWith(h('span', { class: 'missing' }, icon('image'), remote ? 'This image did not load. Check its link.' : `${src} will show once the file is in your repository.`));
}, true);

for (const i of $$('[data-icon]')) i.replaceWith(icon(i.dataset.icon));
$('#logos').append(...LOGOS.map((v) => h('option', { value: v })));
$('#langs').append(...LANGS.map((v) => h('option', { value: v })));
$('#palette').append(...Object.entries(TYPES).map(([type, d]) => h('button', { type: 'button', onclick: () => add(type) }, icon(d.icon), d.name)));
addEventListener('pagehide', flush);

setTheme(document.documentElement.dataset.theme);
setView('edit');
drawEditor();
refresh();
