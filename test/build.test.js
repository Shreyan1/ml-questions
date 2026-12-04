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
  indexGz: 260 * 1024,          // the question list everyone downloads first (~1,300 questions at today's size)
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
