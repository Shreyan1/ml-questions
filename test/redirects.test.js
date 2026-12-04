// Data layout and redirects, on a tiny fixture so the behaviour is easy to see.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { build, buildFails, writeTopics } = require('./helpers');
const { loadQuestions } = require('../src/lib/load');

const real = loadQuestions().questions;
const pick = (n) => JSON.parse(JSON.stringify(real.slice(0, n)));

test('a retired id gets a redirect page and stays in ids.json', () => {
  const qs = pick(3);
  const dir = writeTopics(qs, { 'old-question-name': qs[1].id });
  const { dist } = build(dir, 'redir');
  const page = fs.readFileSync(path.join(dist, 'q', 'old-question-name', 'index.html'), 'utf8');
  assert.match(page, new RegExp(`url=[^"]*/q/${qs[1].id}/`));
  assert.match(page, /noindex/);
  const ids = JSON.parse(fs.readFileSync(path.join(dist, 'ids.json'), 'utf8'));
  assert.strictEqual(ids.redirects['old-question-name'], qs[1].id);
  assert.match(fs.readFileSync(path.join(dist, 'index.html'), 'utf8'), /"old-question-name":/);
});

test('a redirect to a missing question stops the build', () => {
  const dir = writeTopics(pick(2), { 'old-question-name': 'does-not-exist' });
  assert.match(buildFails(dir), /not a live question id/);
});

test('a question in the wrong topic file stops the build with a clear message', () => {
  const qs = pick(2);
  const dir = writeTopics(qs);
  const file = fs.readdirSync(path.join(dir, 'topics'))[0];
  const p = path.join(dir, 'topics', file);
  const list = JSON.parse(fs.readFileSync(p, 'utf8'));
  const other = list[0].topic === 'Foundations' ? 'Deep learning' : 'Foundations';
  list[0].topic = other;
  fs.writeFileSync(p, JSON.stringify(list));
  assert.match(buildFails(dir), new RegExp(`belongs in data/topics/${other.toLowerCase().replace(/ /g, '-')}.json`));
});

test('two data sources at once is refused', () => {
  const dir = writeTopics(pick(2));
  fs.writeFileSync(path.join(dir, 'questions.json'), '[]');
  assert.match(buildFails(dir), /Keep only one/);
});
