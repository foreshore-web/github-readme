// Turns blocks into GitHub-flavoured Markdown. No DOM, so test.cjs can run it in Node.
const Markdown = (() => {
  const t = (v) => String(v ?? '').trim();
  const esc = (v) => t(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/\s*\n\s*/g, ' ');
  const enc = encodeURIComponent;
  // Characters that would end a Markdown link or an HTML attribute early.
  const url = (v) => t(v).replace(/[\s()<>"]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0'));
  // Bare domains would resolve as files inside the repo. Keep #anchors, ./paths and mailto: as typed.
  const href = (v) => {
    const u = url(v);
    return /^(www\.|[a-z0-9-]+(\.[a-z0-9-]+)*\.(com|org|net|io|dev|app|co|ai|me|gg)(\/|$))/i.test(u) ? 'https://' + u : u;
  };
  const attr = (u) => u.replace(/&(?!amp;)/g, '&amp;');
  const inline = (v) => t(v).replace(/\s*\n\s*/g, ' ');
  const cell = (v) => inline(v).replace(/\\?\|/g, '\\|');
  const px = (v) => { const n = parseInt(v, 10); return n > 0 ? ` width="${n}"` : ''; };
  const heading = (v) => (t(v) ? `## ${inline(v)}` : '');
  const join = (...parts) => parts.filter(Boolean).join('\n\n');
  const align = (a, html) => (a === 'left' ? `<p>\n${html}\n</p>` : `<p align="${a}">\n${html}\n</p>`);
  const linked = (link, html) => (t(link) ? `<a href="${attr(href(link))}">${html}</a>` : html);
  const img = (src, alt, extra = '') => `<img src="${attr(src)}" alt="${esc(alt)}"${extra}>`;
  const hex = (v, d) => (t(v).replace(/^#/, '') || d);
  const fence = (code, lang) => {
    const longest = Math.max(2, ...(code.match(/`+/g) || []).map((s) => s.length));
    const ticks = '`'.repeat(longest + 1);
    return `${ticks}${t(lang)}\n${code.replace(/\s+$/, '')}\n${ticks}`;
  };

  // Markdown swallows a single line break. People typing in a box expect to keep it.
  const body = (v) => {
    const lines = String(v ?? '').replace(/\r/g, '').replace(/^\s*\n|\s+$/g, '').split('\n');
    const special = /^\s*([-*+>#|<]|\d+[.)]|`{3}|~{3}|={3})|^( {4}|\t)/;
    let code = false;
    return lines.map((line, i) => {
      if (/^\s*(`{3}|~{3})/.test(line)) { code = !code; return line; }
      const next = lines[i + 1];
      if (code || !line.trim() || !next?.trim() || special.test(line) || special.test(next)) return line;
      return line.replace(/\s+$/, '') + '  ';
    }).join('\n');
  };

  const badge = ({ label, message, color, logo, link }, style) => {
    const part = (s) => enc(inline(s).replace(/-/g, '--').replace(/_/g, '__'));
    const text = [label, message].filter(t).map(part).join('-');
    if (!text) return '';
    const q = [`style=${style}`];
    if (t(logo)) q.push(`logo=${enc(t(logo).toLowerCase())}`, 'logoColor=white');
    const src = `https://img.shields.io/badge/${text}-${enc(hex(color, '0969da'))}?${q.join('&')}`;
    return linked(link, img(src, [label, message].filter(t).map(inline).join(' ')));
  };

  const repoPath = (v) => {
    const m = t(v).replace(/^((https?:\/\/)?(www\.)?github\.com\/|git@github\.com:)/i, '').replace(/\.git$/, '').match(/^([\w.-]+)\/([\w.-]+)/);
    return m ? `${m[1]}/${m[2]}` : '';
  };
  const youtubeId = (v) => (t(v).match(/(?:youtu\.be\/|v=|\/shorts\/|\/embed\/|\/live\/)([\w-]{11})/) || [])[1] || '';

  const render = {
    header(b) {
      const a = b.align === 'left' ? '' : ` align="${b.align}"`;
      const out = [];
      if (t(b.logo)) out.push(align(b.align, '  ' + img(url(b.logo), b.title || 'Logo', px(b.width))));
      if (t(b.title)) out.push(`<h1${a}>${esc(b.title)}</h1>`);
      if (t(b.tagline)) out.push(`<p${a}>${esc(b.tagline)}</p>`);
      return join(...out);
    },
    banner(b) {
      if (!t(b.text)) return '';
      const q = [`type=${b.shape}`, `height=${parseInt(b.height, 10) || 200}`, `color=${enc(hex(b.color, '0f5c4d'))}`,
        `text=${enc(inline(b.text))}`, `fontColor=${enc(hex(b.fontColor, 'ffffff'))}`, 'fontSize=48', `fontAlignY=${t(b.desc) ? 32 : 40}`];
      if (t(b.desc)) q.push(`desc=${enc(inline(b.desc))}`, 'descAlignY=54', 'descSize=18');
      return align('center', '  ' + img(`https://capsule-render.vercel.app/api?${q.join('&')}`, b.text, ' width="100%"'));
    },
    badges(b) {
      const all = b.items.map((i) => badge(i, b.style)).filter(Boolean);
      return all.length ? align(b.align, all.map((x) => '  ' + x).join('\n')) : '';
    },
    links(b) {
      const all = b.items.filter((i) => t(i.label) && t(i.link)).map((i) => badge(i, 'for-the-badge')).filter(Boolean);
      return all.length ? join(heading(b.title), align(b.align, all.map((x) => '  ' + x).join('\n'))) : '';
    },
    text: (b) => join(heading(b.title), body(b.text)),
    image(b) {
      if (!t(b.src)) return '';
      const cap = t(b.caption) ? `\n  <br>\n  <sub>${esc(b.caption)}</sub>` : '';
      return join(heading(b.title), align(b.align, '  ' + linked(b.link, img(url(b.src), b.alt, px(b.width))) + cap));
    },
    icons(b) {
      if (!b.icons.length) return '';
      const src = `https://skillicons.dev/icons?i=${b.icons.join(',')}&theme=${b.theme}&perline=${parseInt(b.perline, 10) || 10}`;
      return join(heading(b.title), align(b.align, '  ' + img(src, b.icons.join(', '))));
    },
    features(b) {
      const items = b.items.filter((i) => t(i.name) || t(i.text));
      if (!items.length) return '';
      if (b.layout === 'list') {
        return join(heading(b.title), items.map((i) =>
          '- ' + [inline(i.emoji), t(i.name) && `**${inline(i.name)}**`].filter(Boolean).join(' ') + (t(i.text) ? `${t(i.name) ? ': ' : ''}${inline(i.text)}` : '')).join('\n'));
      }
      const cols = b.layout === 'grid3' ? 3 : 2;
      const rows = [];
      for (let i = 0; i < items.length; i += cols) {
        rows.push('  <tr>\n' + items.slice(i, i + cols).map((f) =>
          `    <td width="${Math.floor(100 / cols)}%" valign="top">\n      <h3>${[esc(f.emoji), esc(f.name)].filter(Boolean).join(' ')}</h3>\n      <p>${esc(f.text)}</p>\n    </td>`).join('\n') + '\n  </tr>');
      }
      return join(heading(b.title), `<table>\n${rows.join('\n')}\n</table>`);
    },
    code: (b) => (t(b.code) ? join(heading(b.title), body(b.text), fence(b.code, b.lang)) : ''),
    table(b) {
      if (!b.rows.some((r) => r.some(t))) return '';
      const line = (r) => `| ${r.map(cell).join(' | ')} |`;
      return join(heading(b.title), [line(b.rows[0]), `|${b.rows[0].map(() => ' --- |').join('')}`, ...b.rows.slice(1).map(line)].join('\n'));
    },
    checklist(b) {
      const items = b.items.filter((i) => t(i.text));
      return items.length ? join(heading(b.title), items.map((i) => `- [${i.done ? 'x' : ' '}] ${inline(i.text)}`).join('\n')) : '';
    },
    alert: (b) => (t(b.text) ? [`> [!${b.kind}]`, ...body(b.text).split('\n').map((l) => `> ${l}`)].join('\n') : ''),
    details: (b) => (t(b.summary) && t(b.text) ? `<details>\n<summary><b>${esc(b.summary)}</b></summary>\n\n${body(b.text)}\n\n</details>` : ''),
    quote: (b) => (t(b.text) ? [...body(b.text).split('\n'), ...(t(b.by) ? ['', `**${inline(b.by)}**`] : [])].map((l) => `> ${l}`).join('\n') : ''),
    video(b) {
      const id = youtubeId(b.link);
      return id ? join(heading(b.title), align('center', `  <a href="https://www.youtube.com/watch?v=${id}">${img(`https://img.youtube.com/vi/${id}/hqdefault.jpg`, b.alt || 'Watch the video', px(b.width))}</a>`)) : '';
    },
    stats(b) {
      const r = repoPath(b.repo);
      if (!r) return '';
      const gh = `https://github.com/${r}`;
      const one = (on, kind, path, alt) => on && `  <a href="${gh}/${path}">${img(`https://img.shields.io/github/${kind}/${r}?style=${b.style}`, alt)}</a>`;
      const row = [one(b.stars, 'stars', 'stargazers', 'Stars'), one(b.forks, 'forks', 'forks', 'Forks'), one(b.issues, 'issues', 'issues', 'Open issues'),
        one(b.license, 'license', 'blob/HEAD/LICENSE', 'License'), one(b.commit, 'last-commit', 'commits', 'Last commit')].filter(Boolean);
      return join(heading(b.title), row.length && align('center', row.join('\n')),
        b.history && align('center', `  <a href="https://star-history.com/#${r}&amp;Date">${img(`https://api.star-history.com/svg?repos=${r}&type=Date`, 'Star history', ' width="600"')}</a>`),
        b.people && align('center', `  <a href="${gh}/graphs/contributors">${img(`https://contrib.rocks/image?repo=${r}`, 'Contributors')}</a>`));
    },
    divider: () => '---',
    raw: (b) => String(b.text ?? '').replace(/^\s*\n|\s+$/g, ''),
    toc: () => '', // needs the other blocks, see build()
  };

  // Same rule GitHub uses for heading anchors: drop punctuation and emoji, spaces become dashes.
  const slug = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}\p{M}\p{Pc}\- ]/gu, '').replace(/ /g, '-');

  function headings(md) {
    const found = [], seen = {};
    let code = '';
    for (const line of md.split('\n')) {
      const f = line.match(/^\s*(`{3,}|~{3,})/);
      if (f) { if (!code) code = f[1]; else if (f[1][0] === code[0] && f[1].length >= code.length) code = ''; continue; }
      if (code) continue;
      const m = line.match(/^(#{1,6}) +(.+?)\s*$/) || line.match(/<h([1-6])[^>]*>(.*?)<\/h\1>/);
      if (!m) continue;
      const plain = m[2].replace(/<[^>]+>/g, '').replace(/&lt;|&gt;|&quot;|&amp;/g, '').replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*`~]/g, '').trim();
      const base = slug(plain), n = seen[base] || 0;
      seen[base] = n + 1;
      found.push({ level: +m[1] || m[1].length, text: plain, id: n ? `${base}-${n}` : base });
    }
    return found;
  }

  // Returns [{ id, md }] so the preview can map each piece back to its editor.
  function build(blocks) {
    const parts = blocks.map((b) => ({ id: b.id, type: b.type, title: b.title, md: render[b.type](b) }));
    const tocs = parts.filter((p) => p.type === 'toc');
    if (tocs.length) {
      for (const p of tocs) p.md = heading(p.title);
      const all = headings(text(parts));
      const own = new Set(tocs.map((p) => inline(p.title)));
      const list = all.filter((h) => h.level === 2 && !own.has(h.text)).map((h) => `- [${h.text.replace(/[[\]]/g, '\\$&')}](#${h.id})`).join('\n');
      for (const p of tocs) p.md = list ? join(heading(p.title), list) : '';
    }
    return parts;
  }
  const text = (parts) => { const s = parts.map((p) => p.md).filter(Boolean).join('\n\n'); return s && s + '\n'; };

  return { build, text, headings, youtubeId, repoPath };
})();
if (typeof module !== 'undefined') module.exports = Markdown;
