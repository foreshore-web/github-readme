// Turns a public GitHub repository into a starting list of sections.
// Only states what the repository itself says. draft() has no network or DOM, so test.cjs can run it.
const RepoImport = (() => {
  const LANG = { JavaScript: 'js', TypeScript: 'ts', HTML: 'html', CSS: 'css', SCSS: 'sass', Vue: 'vue', Svelte: 'svelte', Astro: 'astro', Python: 'python', Java: 'java', Kotlin: 'kotlin', Swift: 'swift', Dart: 'dart', C: 'c', 'C++': 'cpp', 'C#': 'cs', Go: 'go', Rust: 'rust', Ruby: 'ruby', PHP: 'php', Shell: 'bash' };
  const NPM = { react: 'react', next: 'nextjs', vue: 'vue', nuxt: 'nuxtjs', svelte: 'svelte', astro: 'astro', '@angular/core': 'angular', tailwindcss: 'tailwind', bootstrap: 'bootstrap', sass: 'sass', redux: 'redux', '@reduxjs/toolkit': 'redux', vite: 'vite', webpack: 'webpack', express: 'express', '@nestjs/core': 'nestjs', electron: 'electron', three: 'threejs', prisma: 'prisma', '@prisma/client': 'prisma', graphql: 'graphql', '@supabase/supabase-js': 'supabase', firebase: 'firebase', redis: 'redis', ioredis: 'redis', pg: 'postgres', mongodb: 'mongodb', mongoose: 'mongodb', mysql2: 'mysql', jest: 'jest', cypress: 'cypress', 'discord.js': 'discord' };
  // As devDependencies these usually only support the tests, so they say nothing about the project.
  const RUNTIME_ONLY = /^(express|@nestjs\/core|redis|ioredis|pg|mongodb|mongoose|mysql2)$/;
  const PIP = { django: 'django', flask: 'flask', fastapi: 'fastapi', torch: 'pytorch', tensorflow: 'tensorflow' };
  const FILES = { Dockerfile: 'docker', 'docker-compose.yml': 'docker', 'compose.yaml': 'docker', 'vercel.json': 'vercel', 'netlify.toml': 'netlify' };
  const READ = ['package.json', 'requirements.txt', 'pyproject.toml'];

  const COMMANDS = ['dev', 'start', 'build', 'preview', 'test', 'lint', 'format', 'typecheck'];

  const packageManager = (has) => (has('pnpm-lock.yaml') ? 'pnpm' : has('yarn.lock') ? 'yarn' : has('bun.lock') || has('bun.lockb') ? 'bun' : 'npm');

  function setup(has, pkg) {
    if (pkg) {
      const pm = packageManager(has), run = ['dev', 'start'].find((s) => pkg.scripts?.[s]);
      return [`${pm} install`, run && `${pm} run ${run}`];
    }
    if (has('requirements.txt')) return ['pip install -r requirements.txt'];
    if (has('pyproject.toml')) return ['pip install .'];
    if (has('Cargo.toml')) return ['cargo build'];
    if (has('go.mod')) return ['go build ./...'];
    if (has('Gemfile')) return ['bundle install'];
    if (has('composer.json')) return ['composer install'];
    if (has('docker-compose.yml') || has('compose.yaml')) return ['docker compose up'];
    return [];
  }

  // { repo, languages, files, texts } -> [[type, data]]
  function draft({ repo, languages = {}, files = [], texts = {} }) {
    const has = (name) => files.some((f) => f.name === name);
    const find = (re) => files.find((f) => f.type === 'file' && re.test(f.name));
    let pkg = null;
    try { const p = JSON.parse(texts['package.json']); if (p && typeof p === 'object') pkg = p; } catch { /* missing or broken: do without it */ }

    const total = Object.values(languages).reduce((a, b) => a + b, 0);
    const deps = [...Object.keys(pkg?.dependencies || {}), ...Object.keys(pkg?.devDependencies || {}).filter((d) => !RUNTIME_ONLY.test(d))];
    const pip = `${texts['requirements.txt'] || ''}\n${texts['pyproject.toml'] || ''}`;
    const icons = [...new Set([
      ...Object.entries(languages).filter(([, n]) => n / total >= 0.02).map(([l]) => LANG[l]),
      ...deps.map((d) => (Object.hasOwn(NPM, d) ? NPM[d] : null)),
      ...Object.keys(PIP).filter((p) => new RegExp(`^\\W*${p}\\b`, 'im').test(pip)).map((p) => PIP[p]),
      ...files.map((f) => (Object.hasOwn(FILES, f.name) ? FILES[f.name] : null)),
    ].filter(Boolean))].slice(0, 16);

    const scripts = COMMANDS.map((n) => [n, pkg?.scripts?.[n]]).filter(([, v]) => typeof v === 'string');
    const logo = find(/^(logo|icon)\.(png|svg|jpe?g|webp)$/i);
    const shot = find(/^(screenshot|preview|demo)\.(png|jpe?g|gif|webp)$/i);
    const contributing = find(/^contributing(\.\w+)?$/i);
    const licence = find(/^(licen[sc]e|copying)(\.\w+)?$/i);
    const spdx = repo.license?.spdx_id && repo.license.spdx_id !== 'NOASSERTION' ? repo.license.spdx_id : '';
    const live = /^(https?:\/\/|[\w-]+(\.[\w-]+)+(\/|$))/i.test(repo.homepage || '') ? repo.homepage : '';
    const code = (s) => (s.includes('`') ? s : `\`${s}\``);

    return [
      ['header', { title: repo.name, tagline: repo.description || (typeof pkg?.description === 'string' ? pkg.description : ''), logo: logo?.download_url || '' }],
      live && ['links', { items: [{ label: 'Website', link: live, color: '#0f766e' }] }],
      ['stats', { repo: repo.full_name, license: false, people: false }],
      repo.topics?.length && ['badges', { style: 'flat', items: repo.topics.slice(0, 8).map((t) => ({ label: t, link: `https://github.com/topics/${t}`, color: '#475569' })) }],
      ['toc', {}],
      shot && ['image', { title: 'Preview', src: shot.download_url, alt: `Screenshot of ${repo.name}` }],
      ['features', {}],
      ['code', { title: 'Get started', lang: 'bash', code: [`git clone ${repo.clone_url}`, `cd ${repo.name}`, ...setup(has, pkg)].filter(Boolean).join('\n') }],
      scripts.length && ['table', { title: 'Commands', rows: [['Command', 'What it runs'], ...scripts.map(([n, v]) => [code(`${packageManager(has)} run ${n}`), code(v)])] }],
      icons.length && ['icons', { icons }],
      ['stats', { title: 'Contributors', repo: repo.full_name, stars: false, forks: false, issues: false, license: false, commit: false }],
      contributing && ['text', { title: 'Contributing', text: `Read the [contributing guide](${contributing.name}) before you open a pull request.` }],
      (spdx || licence) && ['text', { title: 'License', text: licence ? `${spdx ? `Released under the ${spdx} license. ` : ''}See [${licence.name}](${licence.name}).` : `Released under the ${spdx} license.` }],
    ].filter(Boolean);
  }

  class ImportError extends Error {}

  async function get(url) {
    try { return await fetch(url, { signal: AbortSignal.timeout(15000) }); }
    catch { throw new ImportError('Could not reach GitHub. Check your connection and try again.'); }
  }
  async function api(path, fallback) {
    const r = await get(`https://api.github.com/repos/${path}`);
    if (r.ok) return r.json();
    if (r.status === 429 || (r.status === 403 && r.headers.get('x-ratelimit-remaining') === '0')) {
      const at = Number(r.headers.get('x-ratelimit-reset')) * 1000;
      throw new ImportError(`GitHub limits how many repositories you can read per hour. Try again ${at ? `after ${new Date(at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}` : 'in an hour'}.`);
    }
    if (r.status === 404 && fallback) return fallback; // an empty repository has no file list
    if (r.status === 404) throw new ImportError('No public repository found there. Check the spelling. Private repositories cannot be read.');
    throw new ImportError(`GitHub answered with an error (${r.status}). Try again in a minute.`);
  }

  async function load(path) {
    const repo = await api(path);
    const [languages, files] = await Promise.all([api(`${path}/languages`, {}), api(`${path}/contents/`, [])]);
    const texts = {};
    await Promise.all(files.filter((f) => READ.includes(f.name) && f.download_url).map(async (f) => {
      const r = await get(f.download_url);
      if (r.ok) texts[f.name] = await r.text();
    }));
    return { repo, languages, files, texts };
  }

  return { draft, load, ImportError };
})();
if (typeof module !== 'undefined') module.exports = RepoImport;
