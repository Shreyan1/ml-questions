// The validator is what stops bad data reaching the live site, so its rules are pinned down here.
const test = require('node:test');
const assert = require('node:assert');
const { validate } = require('../src/validate');
const { loadConfig, loadQuestions } = require('../src/lib/load');

const cfg = loadConfig();
const real = loadQuestions().questions;
const base = () => JSON.parse(JSON.stringify(real[0]));
const errorsOf = (qs, redirects) => validate(qs, cfg, redirects).errors.join('\n');

test('the real data has no errors or warnings', () => {
  const { errors, warnings } = validate(real, cfg);
  assert.deepStrictEqual(errors, []);
  assert.deepStrictEqual(warnings, []);
});

test('rejects bad ids, duplicates, unknown topics and enum values', () => {
  const a = base(); a.id = 'Bad Id';
  assert.match(errorsOf([a]), /must be lowercase/);
  const b = base(), c = base();
  assert.match(errorsOf([b, c]), /duplicate id/);
  const d = base(); d.topic = 'Astrology';
  assert.match(errorsOf([d]), /is not in site.config.json/);
  const e = base(); e.level = 'Easy';
  assert.match(errorsOf([e]), /"level" is "Easy"/);
});

test('questions must end with a question mark and done answers need steps', () => {
  const a = base(); a.question = 'Derive the margin.';
  assert.match(errorsOf([a]), /must end with "\?"/);
  const b = base(); b.approach.steps = [];
  assert.match(errorsOf([b]), /approach.steps" is empty/);
});

test('catches a LaTeX backslash lost to a JSON escape', () => {
  const a = base(); a.approach.key_idea = 'Let \theta be the parameters.';   // a real tab character
  assert.match(errorsOf([a]), /control character/);
});

test('rejects bad links and more than three of them', () => {
  const a = base(); a.links = [{ title: 'x', url: 'not a url' }];
  assert.match(errorsOf([a]), /invalid URL/);
  const b = base(); b.links = [1, 2, 3, 4].map((i) => ({ title: `t${i}`, url: `https://example.com/${i}` }));
  assert.match(errorsOf([b]), /keep the best 1–3/);
});

test('review records: valid ones pass, bad status, dates and future dates fail', () => {
  const ok = base(); ok.review = { status: 'verified', date: '2026-01-15', by: 'Shreyan' };
  assert.strictEqual(errorsOf([ok]), '');
  const a = base(); a.review = { status: 'done', date: '2026-01-15' };
  assert.match(errorsOf([a]), /review.status/);
  const b = base(); b.review = { status: 'verified', date: '15/01/2026' };
  assert.match(errorsOf([b]), /review.date" must be a date/);
  const c = base(); c.review = { status: 'verified', date: '2999-01-01' };
  assert.match(errorsOf([c]), /in the future/);
});

test('redirects must retire a dead id and point to a live one', () => {
  const q = base();
  assert.strictEqual(errorsOf([q], { 'old-name': q.id }), '');
  assert.match(errorsOf([q], { [q.id]: q.id }), /still a live question/);
  assert.match(errorsOf([q], { 'old-name': 'nowhere' }), /not a live question id/);
});

test('levels and lengths follow the rubric', () => {
  const l1 = () => { const q = base(); q.level = 'Beginner'; q.length = 'Short'; q.approach.steps = ['One.', 'Two.', 'Three.']; q.approach.answer_length_hint = 'Three or four sentences.'; return q; };
  assert.strictEqual(errorsOf([l1()]), '');
  const a = l1(); a.length = 'Long';
  assert.match(errorsOf([a]), /Beginner question can't be Long/);
  const b = l1(); b.approach.steps = ['1.', '2.', '3.', '4.', '5.', '6.'];
  assert.match(errorsOf([b]), /too many for Beginner/);
  const c = l1(); c.approach.answer_length_hint = 'About 4 minutes.';
  assert.match(errorsOf([c]), /doesn't fit Short/);
  const d = base(); d.level = 'Expert'; d.length = 'Short';
  assert.match(errorsOf([d]), /Expert question can't be Short/);
});
