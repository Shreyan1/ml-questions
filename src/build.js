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

// Site path prefix: '' on a custom domain, '/ml-questions' on a GitHub project page (from baseUrl).
let BASE = '';
// Root-relative links in HTML ("/q/x/") get the prefix, so the same templates work in both places.
// Idempotent: a link that already starts with the prefix is left alone.
const rebase = (s) => (BASE ? s.replace(/((?:href|src|srcset|action)=")\/(?!\/)/g, (m, a, i) => (s.startsWith(BASE.slice(1) + '/', i + m.length) ? m : `${a}${BASE}/`)) : s);
function write(rel, content) {
  if (rel.endsWith('.html')) content = rebase(content);
  const p = path.join(DIST, rel);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, content);
}
const hash = (s) => crypto.createHash('sha1').update(s).digest('hex').slice(0, 8);
const kb = (n) => `${(n / 1024).toFixed(1)} KB`;

function main() {
  const cfg = loadConfig();
  BASE = cfg.basePath = new URL(cfg.baseUrl).pathname.replace(/\/+$/, '');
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

  // 1990s-style GIFs (dice, promo arrows), drawn by src/tools/make-gifs.js.
  const imgDir = path.join(__dirname, 'static', 'img');
  for (const f of fs.readdirSync(imgDir)) write(`assets/img/${f}`, fs.readFileSync(path.join(imgDir, f)));

  const ctx = {
    cfg,
    css,
    appJs,
  };
  const data = { qs, topics, E: ENUMS, date, anyMath: qs.some((q) => q._math) };

  // ---- pages ----
  const index = T.indexPage(ctx, data).replace(/>\n+</g, '>\n<').replace(/\n\s+\n/g, '\n');
  write('index.html', index);

  // Answers live in small files fetched when a question is opened, so the main page stays light.
  const bundle = {};
  for (const q of qs) { const frag = rebase(T.answerFragment(ctx, q)); bundle[q.id] = frag; write(`a/${q.id}.html`, frag); }
  // All answers in one file, preloaded in the background after the page has loaded.
  write('answers.json', JSON.stringify(bundle));

  const sharePages = cfg.sharePages !== false;
  if (sharePages) for (const q of qs) write(`q/${q.id}/index.html`, T.questionPage(ctx, data, q, q._prev, q._next));

  let pool = qs.filter((q) => q.status === 'done');
  if (!pool.length) pool = qs.filter((q) => q.status === 'sample');
  write('random/index.html', T.randomPage(ctx, pool.map((q) => q.id)));
  write('404.html', T.notFoundPage(ctx));
  write('share/index.html', T.sharePage(ctx));
  write('sitemap.xml', T.sitemap(cfg, sharePages ? qs : [], date.iso));
  write('robots.txt', T.robots(cfg));
  write('llms.txt', T.llmsTxt(cfg, qs, topics, date));
  write('llms-full.txt', T.llmsFullTxt(cfg, qs, date));
  // GitHub Pages: the custom domain (none for a *.github.io address), and no Jekyll processing.
  const host = new URL(cfg.baseUrl).hostname;
  if (!host.endsWith('.github.io')) write('CNAME', host + '\n');
  write('.nojekyll', '');

  // ---- report ----
  console.log(`Built ${qs.length} questions from ${source} into dist/ (${hash(index)})`);
  console.log(`  index.html: ${kb(Buffer.byteLength(index))} (CSS and JS inlined; maths is MathML; answers load from a/<id>.html)`);
  console.log(`  ${sharePages ? qs.length : 0} share pages in dist/q/, plus 404.html, random/, sitemap.xml, robots.txt`);
  if (warnings.length) console.log(`  ${warnings.length} warning(s) above.`);
}

main();
