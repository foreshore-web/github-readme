// Run: node test.cjs
const assert = require('node:assert/strict');
const M = require('./markdown.js');
const { marked } = require('./vendor/marked.umd.js');
const md = (...blocks) => M.text(M.build(blocks.map((b, id) => ({ id, ...b }))));

assert.equal(md({ type: 'text', title: '', text: '' }), '');
assert.match(md({ type: 'text', title: 'Hi', text: 'one\ntwo\n- a\n- b' }), /^## Hi\n\none  \ntwo\n- a\n- b\n$/);

// User text cannot break out of the HTML or the table.
assert.match(md({ type: 'header', align: 'center', title: '<A> & "B"', tagline: '' }), /<h1 align="center">&lt;A&gt; &amp; &quot;B&quot;<\/h1>/);
assert.match(md({ type: 'table', title: '', rows: [['a|b', 'c'], ['1', '2']] }), /^\| a\\\|b \| c \|\n\| --- \| --- \|\n\| 1 \| 2 \|/);
assert.match(md({ type: 'image', align: 'center', src: './my pic (1).png', alt: 'x' }), /src="\.\/my%20pic%20%281%29\.png"/);

// A fence must be longer than any fence inside it.
const nested = md({ type: 'code', title: '', text: '', lang: 'md', code: '```js\nx\n```' });
assert.equal(marked.lexer(nested)[0].text, '```js\nx\n```');

// shields.io escaping, and bare domains become real links.
const b = md({ type: 'badges', style: 'flat', align: 'left', items: [{ label: 'a-b', message: 'c_d', color: '#ff0000', logo: '', link: 'example.com/x' }] });
assert.match(b, /badge\/a--b-c__d-ff0000\?style=flat/);
assert.match(b, /href="https:\/\/example\.com\/x"/);

// Contents list: emoji dropped, duplicates numbered, code ignored, itself left out.
const toc = md({ type: 'toc', title: 'Contents' }, { type: 'text', title: '🚀 Get started', text: '' }, { type: 'text', title: 'Use', text: '```\n## no\n```' }, { type: 'text', title: 'Use', text: '' });
assert.match(toc, /\[🚀 Get started\]\(#-get-started\)\n- \[Use\]\(#use\)\n- \[Use\]\(#use-1\)\n\n/);
assert.ok(!toc.includes('[no]') && !toc.includes('[Contents]'));

assert.match(md({ type: 'alert', kind: 'TIP', text: 'a\n\nb' }), /^> \[!TIP\]\n> a\n> \n> b\n$/);
assert.equal(M.youtubeId('https://youtu.be/dQw4w9WgXcQ?t=3'), 'dQw4w9WgXcQ');
assert.equal(M.repoPath('https://github.com/vercel/next.js/issues'), 'vercel/next.js');
assert.equal(M.repoPath('git@github.com:a/b.git'), 'a/b');

// Import: facts only, right package manager, odd input survives.
const { draft } = require('./import.js');
const repo = { name: 'app', full_name: 'me/app', clone_url: 'https://github.com/me/app.git', description: 'Does <things>', homepage: 'javascript:alert(1)', topics: ['cli'], license: { spdx_id: 'MIT' } };
const file = (name) => ({ name, type: 'file', download_url: `https://raw.example/${name}` });
const full = draft({ repo, languages: { TypeScript: 990, Shell: 10 }, files: ['package.json', 'pnpm-lock.yaml', 'LICENSE.md', 'Dockerfile'].map(file),
  texts: { 'package.json': JSON.stringify({ scripts: { dev: 'a | b', predev: 'x', release: 'y' }, dependencies: { react: '1', constructor: '1' }, devDependencies: { express: '1', vite: '1' } }) } });
const got = Object.fromEntries(full);
assert.ok(!got.links, 'unsafe homepage is dropped');
assert.deepEqual(got.icons.icons, ['ts', 'react', 'vite', 'docker']);
assert.match(got.code.code, /cd app\npnpm install\npnpm run dev$/);
assert.deepEqual(got.table.rows.slice(1), [['`pnpm run dev`', '`a | b`']]);
assert.match(got.text.text, /MIT license\. See \[LICENSE\.md\]\(LICENSE\.md\)/);
const bare = Object.fromEntries(draft({ repo: { ...repo, description: null, homepage: null, topics: [], license: null }, texts: { 'package.json': '{broken' } }));
assert.deepEqual(Object.keys(bare), ['header', 'stats', 'toc', 'features', 'code']);
console.log('ok');
