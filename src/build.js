#!/usr/bin/env node
// Builds the static site into dist/. Usage: npm run build
// Reads only the question data (data/topics/, see src/lib/load.js) and site.config.json; no code changes needed to add questions.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const zlib = require('zlib');
const E = require('./lib/enums');
const { esc, hasMath, plain } = require('./lib/math');
const S = require('./lib/shared');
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
// The page itself holds only the first CHUNK questions. The rest of the question list, and all the answers, come in
// files of CHUNK questions (in list order within a topic), so the page weighs about the same however big the bank gets.
// app.js uses the same number to find the file a question is in.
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
    .replace('/*REDIRECTS*/{}', () => JSON.stringify(redirects))
    .replace('/*CHUNK*/40', String(CHUNK))
    .replace('/*SHARED*/', () => [S.rowHtml, S.searchWords, S.searchFind].map(String).join('\n').replace(/\n/g, '\n  '));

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
  const data = { qs, topics, E: ENUMS, date };

  // ---- the data files the page fetches ----
  // rows/<topic>-<n>.json    the questions (id -> HTML), CHUNK at a time: fetched in the background after the page opens
  // answers/<topic>-<n>.json the answers to the same questions: fetched when a reader comes near them
  // a/<id>.html              one answer, for a reader who opens a question before its file has arrived
  // search.json              which words are in which questions: fetched when someone goes to the search box
  const files = {}, rowSizes = [];
  let biggest = { name: '', size: 0 };
  const chunkFiles = (dir, html) => {
    for (const t of topics) {
      const list = qs.filter((q) => q._topic === t);
      for (let k = 0; k * CHUNK < list.length; k++) files[`${dir}/${t.slug}-${k}.json`] = JSON.stringify(Object.fromEntries(list.slice(k * CHUNK, (k + 1) * CHUNK).map((q) => [q.id, html(q)])));
    }
  };
  chunkFiles('rows', T.questionHtml);
  chunkFiles('answers', (q) => {
    const frag = rebase(T.answerFragment(ctx, q));
    write(`a/${q.id}.html`, frag);
    return frag;
  });
  // Formulas are searchable in the questions only: in the answers they would double the size of the file, and nobody
  // types them.
  const words = (s) => plain(String(s || '').replace(/\\\$/g, '\u0001').replace(/\$\$[\s\S]*?\$\$|\$[^$]*\$/g, ' ').replace(/\u0001/g, '\\$'));
  files['search.json'] = JSON.stringify(S.searchIndex(qs.map((q) => {
    const a = q.status === 'draft' ? {} : q.approach || {};
    return [plain(q.question), q.subtopic, words(a.key_idea), ...(a.steps || []).map(words)].join(' ');
  })));
  for (const [name, text] of Object.entries(files)) {
    write(name, text);
    const size = gz(text);
    if (name.startsWith('rows/')) rowSizes.push(size);
    if (name.startsWith('answers/') && size > biggest.size) biggest = { name, size };
  }

  // Everything the page needs to filter, sort and count all the questions without having their text yet. It goes into
  // index.html, so it is kept short: the list is in topic order, so the topics need only their counts, and the other
  // columns are one digit per question.
  const alpha = qs.map((q, i) => [plain(q.question).toLowerCase(), i]).sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] - b[1])).map((x) => x[1]);
  const digits = (f) => qs.map(f).join('');
  const names = (list) => list.map((x) => [x.slug, esc(x.code), esc(x.name)]);
  data.list = {
    v: hash(Object.values(files).join('\n')),    // added to the address of every data file, so a new version of the page never gets an old file from a cache
    topics: topics.map((t) => [t.slug, esc(t.name), t.count]),
    levels: names(ENUMS.LEVELS), lengths: names(ENUMS.LENGTHS), natures: names(ENUMS.NATURES),
    ids: qs.map((q) => q.id).join(' '),
    level: digits((q) => q._level.index), length: digits((q) => q._length.index), nature: digits((q) => q._nature.index),
    size: digits((q) => Math.min(35, Math.ceil(plain(q.question).length / 20)).toString(36)),    // length of the question in steps of 20 characters: guesses the height of a row before its text is there
    alpha,                                       // the questions in alphabetical order
    drafts: qs.flatMap((q, i) => (q.status === 'draft' ? [i] : [])),
  };
  data.first = CHUNK;

  // ---- pages ----
  const index = T.indexPage(ctx, data).replace(/>\n+</g, '>\n<').replace(/\n\s+\n/g, '\n');
  write('index.html', index);
  for (const t of topics) if (t.count) write(`topic/${t.slug}/index.html`, T.topicPage(ctx, data, t));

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
  write('sitemap.xml', T.sitemap(cfg, sharePages ? qs : [], topics.filter((t) => t.count), date.iso));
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
  console.log(`  questions: ${rowSizes.length} files in rows/, ${kb(rowSizes.reduce((x, y) => x + y, 0))} gzipped together (largest: ${kb(Math.max(...rowSizes))}); search.json: ${kb(gz(files['search.json']))} gzipped`);
  console.log(`  answers: a/<id>.html, plus ${rowSizes.length} files in answers/ (largest: ${biggest.name}, ${kb(biggest.size)} gzipped)`);
  console.log(`  study-with-ai.txt for AI assistants, plus ${study.length} study files (largest: ${kb(Math.max(...study.map((f) => Buffer.byteLength(f[1]))))})`);
  if (Object.keys(redirects).length) console.log(`  ${Object.keys(redirects).length} redirect(s) from data/redirects.json`);
  console.log(`  ${sharePages ? qs.length : 0} share pages in dist/q/, plus topic/, 404.html, random/, sitemap.xml, robots.txt`);
  if (warnings.length) console.log(`  ${warnings.length} warning(s) above.`);
}

main();
