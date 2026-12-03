#!/usr/bin/env node
// Builds the static site into dist/. Usage: npm run build
// Reads only data/questions.json (or .csv) and site.config.json; no code changes needed to add questions.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const E = require('./lib/enums');
const { hasMath } = require('./lib/math');
const { ROOT, loadConfig, loadQuestions } = require('./lib/load');
const { validate } = require('./validate');
const T = require('./lib/templates');

const DIST = path.join(ROOT, 'dist');
const KATEX_DIR = path.join(path.dirname(require.resolve('katex/package.json')), 'dist');
const KATEX_VERSION = require('katex/package.json').version;

function write(rel, content) {
  const p = path.join(DIST, rel);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, content);
}
const hash = (s) => crypto.createHash('sha1').update(s).digest('hex').slice(0, 8);
const kb = (n) => `${(n / 1024).toFixed(1)} KB`;

function main() {
  const cfg = loadConfig();
  const { questions, source } = loadQuestions();

  const { errors, warnings } = validate(questions, cfg);
  warnings.forEach((w) => console.warn(`warning: ${w}`));
  if (errors.length) {
    errors.forEach((e) => console.error(`ERROR:   ${e}`));
    console.error(`\nBuild stopped: ${errors.length} error(s) in ${source}. Fix them and run again.`);
    process.exit(1);
  }

  // ---- enrich + default order (topic order from config, then file order) ----
  const topics = cfg.topics.map((name, index) => ({ name, index, slug: E.slug(name), count: 0 }));
  const enumWithSlug = (list) => list.map((x, index) => ({ ...x, index, slug: E.slug(x.name) }));
  const ENUMS = { LEVELS: enumWithSlug(E.LEVELS), LENGTHS: enumWithSlug(E.LENGTHS), NATURES: enumWithSlug(E.NATURES) };

  const qs = questions.map((q, fileIndex) => {
    const a = q.approach || {};
    const texts = [q.question, a.asked, a.key_idea, a.answer_length_hint, ...(a.steps || []), ...(a.pitfalls || [])];
    return {
      ...q,
      _file: fileIndex,
      _topic: topics.find((t) => t.name === q.topic),
      _level: ENUMS.LEVELS.find((x) => x.name === q.level),
      _length: ENUMS.LENGTHS.find((x) => x.name === q.length),
      _nature: ENUMS.NATURES.find((x) => x.name === q.nature),
      _math: texts.some((t) => t && hasMath(t)),
    };
  }).sort((a, b) => a._topic.index - b._topic.index || a._file - b._file);

  qs.forEach((q, i) => {
    q._num = i + 1;
    q._topic.count++;
  });
  qs.forEach((q, i) => {
    const prev = qs[i - 1], next = qs[i + 1];
    q._prev = prev && prev.topic === q.topic ? prev : null;
    q._next = next && next.topic === q.topic ? next : null;
  });

  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const date = {
    iso: `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`,
    human: now.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }),
  };

  // ---- assets ----
  fs.rmSync(DIST, { recursive: true, force: true });
  fs.mkdirSync(DIST, { recursive: true });

  const css = fs.readFileSync(path.join(__dirname, 'static', 'style.css'), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '').replace(/\n\s*/g, '').trim();
  const appJs = fs.readFileSync(path.join(__dirname, 'static', 'app.js'), 'utf8');

  // KaTeX: only woff2 fonts (every current browser supports them), self-hosted.
  const kdir = `assets/katex-${KATEX_VERSION}`;
  const katexCssRaw = fs.readFileSync(path.join(KATEX_DIR, 'katex.min.css'), 'utf8')
    .replace(/,url\(fonts\/[^)]+\.(?:woff|ttf)\) format\("(?:woff|truetype)"\)/g, '');
  write(`${kdir}/katex.min.css`, katexCssRaw);
  write(`${kdir}/katex.min.js`, fs.readFileSync(path.join(KATEX_DIR, 'katex.min.js')));
  for (const f of fs.readdirSync(path.join(KATEX_DIR, 'fonts'))) {
    if (f.endsWith('.woff2')) write(`${kdir}/fonts/${f}`, fs.readFileSync(path.join(KATEX_DIR, 'fonts', f)));
  }

  // 1990s-style GIFs (dice, promo arrows), drawn by src/tools/make-gifs.js.
  const imgDir = path.join(__dirname, 'static', 'img');
  for (const f of fs.readdirSync(imgDir)) write(`assets/img/${f}`, fs.readFileSync(path.join(imgDir, f)));

  const ctx = {
    cfg,
    css,
    appJs,
    katexHref: `/${kdir}/katex.min.css`,
    katexJsHref: `/${kdir}/katex.min.js`,
    // Inlined into index.html, so font URLs must be absolute.
    katexCss: katexCssRaw.replace(/url\(fonts\//g, `url(/${kdir}/fonts/`),
  };
  const data = { qs, topics, E: ENUMS, date, anyMath: qs.some((q) => q._math) };

  // ---- pages ----
  const index = T.indexPage(ctx, data);
  write('index.html', index);

  const sharePages = cfg.sharePages !== false;
  if (sharePages) for (const q of qs) write(`q/${q.id}/index.html`, T.questionPage(ctx, data, q, q._prev, q._next));

  let pool = qs.filter((q) => q.status === 'done');
  if (!pool.length) pool = qs.filter((q) => q.status === 'sample');
  write('random/index.html', T.randomPage(ctx, pool.map((q) => q.id)));
  write('404.html', T.notFoundPage(ctx));
  write('share/index.html', T.sharePage(ctx));
  write('sitemap.xml', T.sitemap(cfg, sharePages ? qs : [], date.iso));
  write('robots.txt', T.robots(cfg));
  // Cloudflare Pages headers: long cache for versioned KaTeX assets.
  write('_headers', `/assets/*\n  Cache-Control: public, max-age=31536000, immutable\n`);

  // ---- report ----
  console.log(`Built ${qs.length} questions from ${source} into dist/ (${hash(index)})`);
  console.log(`  index.html: ${kb(Buffer.byteLength(index))} (CSS + JS + KaTeX CSS inlined; katex.min.js and fonts are cached files)`);
  console.log(`  ${sharePages ? qs.length : 0} share pages in dist/q/, plus 404.html, random/, sitemap.xml, robots.txt`);
  if (warnings.length) console.log(`  ${warnings.length} warning(s) above.`);
}

main();
