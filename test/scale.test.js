// Growth check: a synthetic bank of 5,000 questions (copies of real ones with new ids) must still build quickly
// and completely. Prints the sizes so you can see how the site would weigh at that scale.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { build, writeTopics } = require('./helpers');
const { loadQuestions } = require('../src/lib/load');

const N = 5000;

test(`builds ${N} questions in under a minute`, (t) => {
  const real = loadQuestions().questions;
  const qs = [];
  for (let i = 0; i < N; i++) {
    const q = JSON.parse(JSON.stringify(real[i % real.length]));
    q.id = `${q.id}-copy-${i}`;
    q.question = q.question.replace(/\?\s*$/, ` (copy ${i})?`);
    qs.push(q);
  }
  const { dist, ms } = build(writeTopics(qs), 'scale');
  const ids = JSON.parse(fs.readFileSync(path.join(dist, 'ids.json'), 'utf8')).ids;
  assert.strictEqual(ids.length, N);
  assert.strictEqual(fs.readdirSync(path.join(dist, 'a')).length, N);
  assert.ok(ms < 60000, `build took ${ms} ms`);
  const index = zlib.gzipSync(fs.readFileSync(path.join(dist, 'index.html'))).length;
  const bundles = fs.readdirSync(path.join(dist, 'answers')).map((f) => zlib.gzipSync(fs.readFileSync(path.join(dist, 'answers', f))).length);
  const search = zlib.gzipSync(fs.readFileSync(path.join(dist, 'search.json'))).length;
  assert.ok(index <= 120 * 1024, `index.html would be ${(index / 1024).toFixed(0)} KB gzipped: the page must not grow with the bank`);
  t.diagnostic(`${N} questions: build ${(ms / 1000).toFixed(1)} s, index.html ${(index / 1024).toFixed(0)} KB gzipped, search.json ${(search / 1024).toFixed(0)} KB, largest file of answers ${(Math.max(...bundles) / 1024).toFixed(0)} KB (all gzipped)`);
});
