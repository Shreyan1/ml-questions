// Builds the real data into a temporary folder and checks the output is complete, consistent and within budget.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { build } = require('./helpers');
const { loadQuestions } = require('../src/lib/load');
const { searchIndex, searchFind } = require('../src/lib/shared');

// Size budgets (gzipped, as served). If one fails, the page has grown past what a reader on a slow phone
// connection should download: split it further instead of raising the number.
const BUDGET = {
  studyFile: 70 * 1024,         // one /study/ file: more than this and an AI assistant may read only part of it
  indexGz: 100 * 1024,          // the page everyone downloads first; it grows by about 10 KB per 1,000 questions
  rowsGz: 20 * 1024,            // one file of question text (40 questions)
  chunkGz: 100 * 1024,          // one file of answers (40 questions)
  searchGz: 500 * 1024,         // the search file, downloaded only by readers who search
  sharePage: 80 * 1024,         // one /q/<id>/ page, raw
};

const { questions } = loadQuestions();
const { dist, out } = build(null, 'real');
const read = (p) => fs.readFileSync(path.join(dist, p), 'utf8');
const gz = (s) => zlib.gzipSync(s).length;
const list = JSON.parse(read('index.html').match(/<script type="application\/json" id="list">([\s\S]*?)<\/script>/)[1]);

test('every question has its answer file, share page and a place in the files the page loads', () => {
  const ids = JSON.parse(read('ids.json')).ids;
  assert.strictEqual(ids.length, questions.length);
  assert.strictEqual(new Set(ids).size, ids.length);
  const bundled = new Set();
  for (const f of fs.readdirSync(path.join(dist, 'answers'))) Object.keys(JSON.parse(read(`answers/${f}`))).forEach((id) => bundled.add(id));
  for (const id of ids) {
    assert.ok(fs.existsSync(path.join(dist, 'a', `${id}.html`)), `a/${id}.html`);
    assert.ok(fs.existsSync(path.join(dist, 'q', id, 'index.html')), `q/${id}/`);
    assert.ok(bundled.has(id), `${id} in a file of answers`);
  }
  assert.ok(!fs.existsSync(path.join(dist, 'answers.json')), 'the old all-answers file is gone');
});

test('the page lists every question, topic by topic, from L1 to L5, and brings the first ones with it', () => {
  const html = read('index.html');
  const ids = list.ids.split(' ');
  assert.deepStrictEqual(ids, JSON.parse(read('ids.json')).ids);
  assert.strictEqual(list.topics.reduce((n, t) => n + t[2], 0), questions.length, 'the topic counts add up');
  for (const k of ['level', 'length', 'nature', 'size']) assert.strictEqual(list[k].length, questions.length, `${k}: one character per question`);
  assert.deepStrictEqual([...list.alpha].sort((a, b) => a - b), ids.map((x, i) => i), 'the alphabetical order has every question once');
  let i = 0;
  for (const [slug, , count] of list.topics) for (let n = 0; n < count; n++, i++) {
    if (n) assert.ok(list.level[i - 1] <= list.level[i], `order breaks at ${ids[i]} (${slug})`);
  }
  const rows = [...html.matchAll(/<tr id="q-([a-z0-9][a-z0-9-]*)"/g)].map((m) => m[1]);
  assert.deepStrictEqual(rows, ids.slice(0, rows.length));
  assert.ok(rows.length >= 20 && rows.length <= 60, `${rows.length} rows in the page`);
  assert.ok(!/\/\*(REDIRECTS|SHARED|CHUNK)\*\/(?!40)/.test(html), 'the build filled in the script');
});

test('the page finds the text and the answer of every question in the file it will look in', () => {
  const ids = list.ids.split(' ');
  let i = 0;
  for (const [slug, , count] of list.topics) for (let n = 0; n < count; n++, i++) {
    for (const dir of ['rows', 'answers']) {
      const name = `${dir}/${slug}-${Math.floor(n / 40)}.json`;
      const file = files[name] = files[name] || JSON.parse(read(name));
      assert.ok(file[ids[i]], `${ids[i]} in ${name}`);
    }
  }
});
const files = {};

test('search finds words in questions and answers, also inside longer words', () => {
  const ids = list.ids.split(' ');
  const real = JSON.parse(read('search.json'));
  const found = (s) => { const hit = searchFind(real, s, ids.length); return ids.filter((id, i) => hit[i]); };
  assert.ok(found('bias-variance').includes('bias-variance-tradeoff'), 'a typed hyphen finds a printed dash');
  assert.ok(found('GRADIENT descent').length > 10);
  assert.strictEqual(found('xyzzyx').length, 0);
  const small = () => searchIndex(['XGBoost and boosting.', 'Train/test split', 'A "boost" in C++']);
  assert.deepStrictEqual([...searchFind(small(), 'boost', 3)], [1, 0, 1]);
  assert.deepStrictEqual([...searchFind(small(), 'boost c++', 3)], [0, 0, 1]);
  assert.deepStrictEqual([...searchFind(small(), 'test', 3)], [0, 1, 0]);
  assert.strictEqual(searchFind(small(), ' ? ', 3), null, 'nothing to search for');
});

test('the topics index and the Topic filter are in A to Z order', () => {
  const html = read('index.html');
  const index = [...html.matchAll(/data-topic="[^"]*">([^<]+)<\/a>/g)].map((m) => m[1]);
  const filter = [...html.match(/<select name="topic">.*?<\/select>/s)[0].matchAll(/<option value="[^"]+">([^<]+)</g)].map((m) => m[1]);
  assert.ok(index.length > 1);
  assert.deepStrictEqual(index, [...index].sort((a, b) => a.toLowerCase() < b.toLowerCase() ? -1 : 1));
  assert.deepStrictEqual(filter, index);
});

test('each topic page lists its whole topic as plain links', () => {
  let total = 0;
  for (const [slug, , count] of list.topics) {
    const n = (read(`topic/${slug}/index.html`).match(/<td class="q"><a href="[^"]*\/q\/[a-z0-9-]+\/">/g) || []).length;
    assert.strictEqual(n, count, slug);
    total += n;
    assert.ok(read('sitemap.xml').includes(`/topic/${slug}/</loc>`), `${slug} is in the sitemap`);
  }
  assert.strictEqual(total, questions.length);
});

test('the filters are never read as form.elements[name]: form.elements.length is a number, not the Length filter', () => {
  assert.ok(!/form\.elements\[(?!')/.test(fs.readFileSync(path.join(__dirname, '..', 'src', 'static', 'app.js'), 'utf8').replace(/\/\/.*$/gm, '')));
});

test('maths renders everywhere (no KaTeX errors in any question or answer)', () => {
  for (const f of ['a', 'rows'].flatMap((dir) => fs.readdirSync(path.join(dist, dir)).map((x) => `${dir}/${x}`))) {
    const html = read(f);
    assert.ok(!/katex-error|<merror/.test(html), `maths error in ${f}`);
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
  for (const f of ['index.html', ...['a', 'rows'].flatMap((dir) => fs.readdirSync(path.join(dist, dir)).map((x) => `${dir}/${x}`))]) {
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
  assert.ok(index <= BUDGET.indexGz, 'index.html is over budget');
  const search = gz(read('search.json'));
  t.diagnostic(`search.json ${(search / 1024).toFixed(1)} KB gzipped (budget ${BUDGET.searchGz / 1024} KB)`);
  assert.ok(search <= BUDGET.searchGz, 'search.json is over budget');
  for (const f of fs.readdirSync(path.join(dist, 'rows'))) assert.ok(gz(read(`rows/${f}`)) <= BUDGET.rowsGz, `rows/${f} is over budget: lower CHUNK in src/build.js`);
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
