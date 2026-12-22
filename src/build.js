#!/usr/bin/env node
// Builds the static site into dist/. Usage: npm run build
// Reads only the question data (data/topics/, see src/lib/load.js) and site.config.json; no code changes needed to add questions.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const zlib = require('zlib');
const E = require('./lib/enums');
const { hasMath } = require('./lib/math');
const { ROOT, loadConfig, loadQuestions, loadRedirects } = require('./lib/load');
const { validate } = require('./validate');
const T = require('./lib/templates');

// MLQS_DIST_DIR overrides the output folder (used by the tests).
const DIST = process.env.MLQS_DIST_DIR ? path.resolve(process.env.MLQS_DIST_DIR) : path.join(ROOT, 'dist');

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
// Answers are preloaded in chunks of this many questions (in list order within a topic), so a topic of any
// size costs a reader only the chunks they scroll past. app.js uses the same number to find a row's chunk.
const CHUNK = 40;
const hash = (s) => crypto.createHash('sha1').update(s).digest('hex').slice(0, 8);
const kb = (n) => `${(n / 1024).toFixed(1)} KB`;
const gz = (s) => zlib.gzipSync(s, { level: 9 }).length;

function main() {
  const cfg = loadConfig();
  BASE = cfg.basePath = new URL(cfg.baseUrl).pathname.replace(/\/+$/, '');
  const { questions, source } = loadQuestions();
  const redirects = loadRedirects();

  const { errors, warnings } = validate(questions, cfg, redirects);
  warnings.forEach((w) => console.warn(`warning: ${w}`));
  if (errors.length) {
    errors.forEach((e) => console.error(`ERROR:   ${e}`));
    console.error(`\nBuild stopped: ${errors.length} error(s) in ${source}. Fix them and run again.`);
    process.exit(1);
  }

  // ---- enrich + default order (topic order from config, then level L1 to L5, then file order) ----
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
  }).sort((a, b) => a._topic.index - b._topic.index || a._level.index - b._level.index || a._file - b._file);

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
  // Retired ids, so old /#q-<id> links still open the question that replaced them.
  const appJs = fs.readFileSync(path.join(__dirname, 'static', 'app.js'), 'utf8')
    .replace('/*REDIRECTS*/{}', JSON.stringify(redirects))
    .replace('/*CHUNK*/40', String(CHUNK));

  // 1990s-style GIFs (dice, promo arrows) and the icons, drawn by src/tools/make-gifs.js and make-icons.js;
  // og-image.png, the share card, made by src/tools/make-og.js.
  const imgDir = path.join(__dirname, 'static', 'img');
  for (const f of fs.readdirSync(imgDir)) write(`assets/img/${f}`, fs.readFileSync(path.join(imgDir, f)));
  // Browsers also ask for /favicon.ico at the site root.
  write('favicon.ico', fs.readFileSync(path.join(imgDir, 'favicon.ico')));

  // The instructions for AI assistants, with today's counts and addresses filled in.
  const studyText = T.studyInstructions(cfg, qs, topics, date, fs.readFileSync(path.join(__dirname, 'static', 'study-with-ai.txt'), 'utf8'));

  const ctx = {
    cfg,
    css,
    appJs,
    studyText,
  };
  const data = { qs, topics, E: ENUMS, date, anyMath: qs.some((q) => q._math) };

  // ---- pages ----
  const index = T.indexPage(ctx, data).replace(/>\n+</g, '>\n<').replace(/\n\s+\n/g, '\n');
  write('index.html', index);

  // Answers live in small files fetched when a question is opened, so the main page stays light.
  // They are also bundled as answers/<topic>-<n>.json, CHUNK questions each, in list order; the page preloads
  // only the chunks a reader scrolls near.
  const bundles = {};
  for (const q of qs) {
    const frag = rebase(T.answerFragment(ctx, q));
    write(`a/${q.id}.html`, frag);
    (bundles[q._topic.slug] = bundles[q._topic.slug] || []).push([q.id, frag]);
  }
  let biggest = { name: '', size: 0 }, chunks = 0;
  for (const [slug, list] of Object.entries(bundles)) {
    for (let k = 0; k * CHUNK < list.length; k++) {
      const json = JSON.stringify(Object.fromEntries(list.slice(k * CHUNK, (k + 1) * CHUNK)));
      write(`answers/${slug}-${k}.json`, json);
      chunks++;
      const size = gz(json);
      if (size > biggest.size) biggest = { name: `${slug}-${k}`, size };
    }
  }
  // Every live id and every redirect. CI compares this with the live site so a published URL can't vanish.
  write('ids.json', JSON.stringify({ ids: qs.map((q) => q.id), redirects }, null, 1));
  for (const [from, to] of Object.entries(redirects)) write(`q/${from}/index.html`, T.redirectPage(ctx, from, to));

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
  write('study-with-ai.txt', studyText);
  const study = T.studyFiles(cfg, qs, topics, ENUMS, date);
  for (const [file, text] of study) write(file, text);
  // GitHub Pages: the custom domain (none for a *.github.io address), and no Jekyll processing.
  const host = new URL(cfg.baseUrl).hostname;
  if (!host.endsWith('.github.io')) write('CNAME', host + '\n');
  write('.nojekyll', '');

  // ---- report ----
  console.log(`Built ${qs.length} questions from ${source} into dist/ (${hash(index)})`);
  console.log(`  index.html: ${kb(Buffer.byteLength(index))}, ${kb(gz(index))} gzipped (CSS and JS inlined; maths is MathML)`);
  console.log(`  answers: a/<id>.html, plus ${chunks} preload chunks in answers/ (largest: ${biggest.name}, ${kb(biggest.size)} gzipped)`);
  console.log(`  study-with-ai.txt for AI assistants, plus ${study.length} study files (largest: ${kb(Math.max(...study.map((f) => Buffer.byteLength(f[1]))))})`);
  if (Object.keys(redirects).length) console.log(`  ${Object.keys(redirects).length} redirect(s) from data/redirects.json`);
  console.log(`  ${sharePages ? qs.length : 0} share pages in dist/q/, plus 404.html, random/, sitemap.xml, robots.txt`);
  if (warnings.length) console.log(`  ${warnings.length} warning(s) above.`);
}

main();
