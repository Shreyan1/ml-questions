// Builds the real data into a temporary folder and checks the output is complete, consistent and within budget.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { build } = require('./helpers');
const { loadQuestions } = require('../src/lib/load');

// Size budgets (gzipped, as served). If one fails, the page has grown past what a reader on a slow phone
// connection should download: split it further instead of raising the number.
const BUDGET = {
  studyFile: 70 * 1024,         // one /study/ file: more than this and an AI assistant may read only part of it
  indexGz: 300 * 1024,          // the question list everyone downloads first (~1,750 questions at today's size)
  chunkGz: 100 * 1024,          // one preload chunk of answers (40 questions)
  sharePage: 80 * 1024,         // one /q/<id>/ page, raw
};

const { questions } = loadQuestions();
const { dist, out } = build(null, 'real');
const read = (p) => fs.readFileSync(path.join(dist, p), 'utf8');
const gz = (s) => zlib.gzipSync(s).length;

test('every question has its answer file, share page and a place in a preload chunk', () => {
  const ids = JSON.parse(read('ids.json')).ids;
  assert.strictEqual(ids.length, questions.length);
  assert.strictEqual(new Set(ids).size, ids.length);
  const bundled = new Set();
  for (const f of fs.readdirSync(path.join(dist, 'answers'))) Object.keys(JSON.parse(read(`answers/${f}`))).forEach((id) => bundled.add(id));
  for (const id of ids) {
    assert.ok(fs.existsSync(path.join(dist, 'a', `${id}.html`)), `a/${id}.html`);
    assert.ok(fs.existsSync(path.join(dist, 'q', id, 'index.html')), `q/${id}/`);
    assert.ok(bundled.has(id), `${id} in a preload chunk`);
  }
  assert.ok(!fs.existsSync(path.join(dist, 'answers.json')), 'the old all-answers file is gone');
});

test('the index lists every question, topic by topic, from L1 to L5', () => {
  const html = read('index.html');
  const rows = [...html.matchAll(/<tr id="q-([a-z0-9-]+)"[^>]*data-t="(\d+)" data-lv="(\d+)"/g)].map((m) => ({ id: m[1], t: +m[2], lv: +m[3] }));
  assert.strictEqual(rows.length, questions.length);
  for (let i = 1; i < rows.length; i++) {
    const a = rows[i - 1], b = rows[i];
    assert.ok(a.t < b.t || (a.t === b.t && a.lv <= b.lv), `order breaks at ${b.id}`);
  }
  assert.ok(!html.includes('/*REDIRECTS*/'), 'redirect map was filled in');
});

test('maths renders everywhere (no KaTeX errors in any answer)', () => {
  for (const f of fs.readdirSync(path.join(dist, 'a'))) {
    const html = read(`a/${f}`);
    assert.ok(!/katex-error|<merror/.test(html), `maths error in a/${f}`);
  }
});

test('study-with-ai.txt: counts are current and every address in it was built', () => {
  const text = read('study-with-ai.txt');
  const base = require('../site.config.json').baseUrl.replace(/\/$/, '');
  assert.ok(!/\{\{|\}\}/.test(text), 'every placeholder is filled in');
  assert.ok(text.includes(`with ${questions.length} questions in`), 'the total is the real total');
  const built = (url) => {
    const p = url.slice(base.length).replace(/^\//, '');
    return fs.existsSync(path.join(dist, p === '' || p.endsWith('/') ? `${p}index.html` : p));
  };
  const urls = (s) => [...s.matchAll(/https?:\/\/[^\s)>,]+/g)].map((m) => m[0]).filter((u) => u.startsWith(base) && !u.includes('/q/<id'));
  const topicFiles = urls(text).filter((u) => u.includes('/study/'));
  assert.ok(topicFiles.length > 1);
  for (const u of urls(text)) assert.ok(built(u), `${u} is in the instructions but was not built`);
  for (const u of topicFiles) for (const v of urls(read(u.slice(base.length + 1)))) assert.ok(built(v), `${v} (in ${u}) was not built`);
});

test('the study files hold every answer once, in pieces an AI assistant can open', () => {
  const seen = {};
  for (const f of fs.readdirSync(path.join(dist, 'study')).filter((x) => /-l\d(-part\d+)?\.txt$/.test(x))) {
    const text = read(`study/${f}`);
    assert.ok(Buffer.byteLength(text) <= BUDGET.studyFile, `study/${f} is ${Buffer.byteLength(text)} bytes`);
    for (const m of text.matchAll(/^Page: \S+\/q\/([a-z0-9-]+)\//gm)) seen[m[1]] = (seen[m[1]] || 0) + 1;
  }
  for (const q of questions) assert.strictEqual(seen[q.id], 1, `${q.id} appears ${seen[q.id] || 0} times`);
});

test('the home page links the instructions and carries the same text for the Copy button', () => {
  const html = read('index.html');
  assert.ok(/<a href="[^"]*\/study-with-ai\.txt"/.test(html), 'the file is linked');
  assert.ok(html.includes('id="ai-copy"'), 'there is a Copy button');
  const m = html.match(/<script type="application\/json" id="ai-text">([\s\S]*?)<\/script>/);
  assert.ok(m, 'the text is in the page');
  assert.strictEqual(JSON.parse(m[1]), read('study-with-ai.txt'));
});

test('code between backticks is shown as code, never as literal backticks', () => {
  for (const f of ['index.html', ...fs.readdirSync(path.join(dist, 'a')).map((x) => `a/${x}`)]) {
    const html = read(f).replace(/<script[\s\S]*?<\/script>/g, '');
    assert.ok(!html.includes('`'), `a backtick is left in ${f}`);
  }
});

test('*emphasis* is shown in italics, and a lone asterisk is left alone', () => {
  const { renderMath, plain } = require('../src/lib/math');
  assert.strictEqual(renderMath('you *did* record (*not* all), with Q* and 3 * 4 * 5'), 'you <i>did</i> record (<i>not</i> all), with Q* and 3 * 4 * 5');
  assert.strictEqual(renderMath('run `ls *a* b` *now*.'), 'run <code>ls *a* b</code> <i>now</i>.');
  assert.strictEqual(plain('you *did* it'), 'you did it');
  for (const q of questions) {
    const text = [q.question, ...Object.values(q.approach || {}).flat()].join('\n');
    assert.ok(!/\*\*[^*\s][^*]*\*\*/.test(text.replace(/\$[^$]*\$/g, '')), `${q.id}: **bold** is not supported`);
  }
});

test('sitemap lists every share page', () => {
  const n = (read('sitemap.xml').match(/\/q\/[a-z0-9-]+\/<\/loc>/g) || []).length;
  assert.strictEqual(n, questions.length);
});

test('pages stay within their size budgets', (t) => {
  const index = gz(read('index.html'));
  t.diagnostic(`index.html ${(index / 1024).toFixed(1)} KB gzipped (budget ${BUDGET.indexGz / 1024} KB)`);
  assert.ok(index <= BUDGET.indexGz, 'index.html is over budget: consider one page per topic');
  for (const f of fs.readdirSync(path.join(dist, 'answers'))) {
    const size = gz(read(`answers/${f}`));
    assert.ok(size <= BUDGET.chunkGz, `answers/${f} is ${(size / 1024).toFixed(1)} KB gzipped: lower CHUNK in src/build.js`);
  }
  for (const q of questions) {
    const size = fs.statSync(path.join(dist, 'q', q.id, 'index.html')).size;
    assert.ok(size <= BUDGET.sharePage, `q/${q.id}/ is ${size} bytes`);
  }
  assert.match(out, /Built \d+ questions/);
});
