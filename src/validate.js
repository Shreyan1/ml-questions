#!/usr/bin/env node
// Validates the question data. Errors stop the build; warnings are printed but allowed.
// Usage: npm run validate
const { LEVELS, LENGTHS, NATURES, STATUSES, LEVEL_RULES, LENGTH_RULES } = require('./lib/enums');
const { renderMath } = require('./lib/math');
const { loadConfig, loadQuestions, loadRedirects } = require('./lib/load');

const KNOWN_FIELDS = ['id', 'topic', 'subtopic', 'question', 'level', 'length', 'nature', 'status', 'approach', 'links', 'review'];
const REVIEW_FIELDS = ['status', 'date', 'by', 'notes'];
const REVIEW_STATUSES = ['verified', 'needs-review'];
const APPROACH_FIELDS = ['asked', 'key_idea', 'steps', 'pitfalls', 'answer_length_hint'];
const ID_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function isStr(v) { return typeof v === 'string' && v.trim() !== ''; }

function validUrl(u) {
  try {
    const x = new URL(u);
    return (x.protocol === 'http:' || x.protocol === 'https:') && x.hostname.includes('.');
  } catch (e) { return false; }
}

function validate(questions, config, redirects = {}) {
  const errors = [];
  const warnings = [];
  const topics = Array.isArray(config.topics) ? config.topics : [];
  if (!topics.length) errors.push('site.config.json: "topics" must be a non-empty list.');
  if (new Set(topics).size !== topics.length) errors.push('site.config.json: "topics" has duplicates.');

  const ids = new Map();
  const texts = new Map();

  questions.forEach((q, i) => {
    const where = `#${i + 1}${q && q.id ? ` (${q.id})` : ''}`;
    const err = (m) => errors.push(`${where}: ${m}`);
    const warn = (m) => warnings.push(`${where}: ${m}`);
    if (!q || typeof q !== 'object' || Array.isArray(q)) return err('entry must be an object {...}');

    for (const k of Object.keys(q)) if (!KNOWN_FIELDS.includes(k)) warn(`unknown field "${k}" (typo?) is ignored`);

    // id
    if (!isStr(q.id)) err('missing "id"');
    else if (!ID_RE.test(q.id)) err(`id "${q.id}" must be lowercase letters, digits and single hyphens, e.g. "svm-margin-derivation"`);
    else if (ids.has(q.id)) err(`duplicate id "${q.id}" (also used by #${ids.get(q.id)})`);
    else ids.set(q.id, i + 1);

    // required strings
    for (const f of ['topic', 'subtopic', 'question']) if (!isStr(q[f])) err(`missing "${f}"`);
    if (isStr(q.question) && !q.question.trim().endsWith('?')) err('question must end with "?" (ask it as a question, e.g. "What is ...?" rather than "Find ...")');
    if (isStr(q.topic) && !topics.includes(q.topic)) {
      err(`topic "${q.topic}" is not in site.config.json "topics". Allowed: ${topics.join(', ')}`);
    }

    // enums
    const enumCheck = (f, list) => {
      const allowed = list.map((x) => (typeof x === 'string' ? x : x.name));
      if (!allowed.includes(q[f])) err(`"${f}" is ${JSON.stringify(q[f])}; must be one of: ${allowed.join(', ')}`);
    };
    enumCheck('level', LEVELS);
    enumCheck('length', LENGTHS);
    enumCheck('nature', NATURES);
    enumCheck('status', STATUSES);

    // control characters (tab, newline, form feed...) in text usually mean a LaTeX backslash was lost,
    // e.g. "\theta" written in a JS string becomes a tab + "heta".
    const fieldTexts = [q.question, q.subtopic];
    if (q.approach && typeof q.approach === 'object') for (const v of Object.values(q.approach)) fieldTexts.push(...(Array.isArray(v) ? v : [v]));
    for (const t of fieldTexts) {
      if (typeof t === 'string' && /[\u0000-\u001f]/.test(t)) { err(`contains a control character (a lost LaTeX backslash?) near "${t.match(/.{0,12}[\u0000-\u001f].{0,12}/)[0].replace(/[\u0000-\u001f]/g, '\u2423')}"`); break; }
    }

    // math in question
    const mathErr = [];
    renderMath(q.question, mathErr);

    const answered = q.status === 'sample' || q.status === 'done';
    const a = q.approach;

    // approach
    if (a == null) {
      if (answered) err(`status "${q.status}" needs an "approach" (or set status to "draft")`);
    } else if (typeof a !== 'object' || Array.isArray(a)) {
      err('"approach" must be an object { asked, key_idea, steps, pitfalls, answer_length_hint }');
    } else {
      for (const k of Object.keys(a)) if (!APPROACH_FIELDS.includes(k)) warn(`unknown field "approach.${k}" (typo?) is ignored`);
      for (const f of ['asked', 'key_idea', 'answer_length_hint']) {
        if (a[f] != null && typeof a[f] !== 'string') err(`"approach.${f}" must be text`);
        else if (answered && !isStr(a[f])) err(`missing "approach.${f}"`);
      }
      for (const f of ['steps', 'pitfalls']) {
        if (a[f] == null) { if (answered) (f === 'steps' ? err : warn)(`missing "approach.${f}"`); continue; }
        if (!Array.isArray(a[f]) || a[f].some((s) => !isStr(s))) err(`"approach.${f}" must be a list of non-empty strings`);
        else if (answered && !a[f].length) (f === 'steps' ? err : warn)(`"approach.${f}" is empty`);
      }
      // The level and length rubric: a level is a promise about what the question asks of a student.
      const steps = Array.isArray(a.steps) ? a.steps.length : 0;
      const lv = LEVEL_RULES[q.level], ln = LENGTH_RULES[q.length];
      if (answered && lv && ln) {
        if (!lv.allowedLengths.includes(q.length)) err(`a ${q.level} question can't be ${q.length}; allowed: ${lv.allowedLengths.join(', ')} (see "Levels and lengths" in the README)`);
        if (lv.maxSteps && steps > lv.maxSteps) err(`${steps} steps is too many for ${q.level} (at most ${lv.maxSteps}); cut it to one idea, or raise the level`);
        if (steps > ln.maxSteps) err(`${steps} steps is too many for a ${q.length} answer (at most ${ln.maxSteps})`);
        const mins = isStr(a.answer_length_hint) ? [...a.answer_length_hint.matchAll(/(\d+(?:\.\d+)?)\s*(?:[–-]\s*(\d+(?:\.\d+)?))?\s*min/gi)].map((m) => +(m[2] || m[1])) : [];
        if (mins.length) {
          const m = Math.max(...mins);
          if (m < ln.minutes[0] || m > ln.minutes[1]) err(`"answer_length_hint" says ${m} minutes, which doesn't fit ${q.length} (${ln.minutes[0]}–${ln.minutes[1]} minutes)`);
        }
      }
      for (const f of APPROACH_FIELDS) {
        const v = a[f];
        (Array.isArray(v) ? v : [v]).forEach((s) => typeof s === 'string' && renderMath(s, mathErr));
      }
    }

    // links
    if (q.links != null) {
      if (!Array.isArray(q.links)) err('"links" must be a list [ {title, url, note}, ... ]');
      else {
        if (q.links.length > 3) err(`has ${q.links.length} links; keep the best 1–3`);
        const seen = new Set();
        q.links.forEach((l, j) => {
          const lw = `link ${j + 1}`;
          if (!l || typeof l !== 'object') return err(`${lw} must be an object {title, url, note}`);
          if (!isStr(l.title)) err(`${lw} is missing "title"`);
          if (!isStr(l.url)) err(`${lw} is missing "url"`);
          else if (!validUrl(l.url)) err(`${lw} has an invalid URL "${l.url}" (must start with http:// or https://)`);
          else if (seen.has(l.url)) warn(`${lw} repeats a URL`);
          else seen.add(l.url);
          if (l.note != null && typeof l.note !== 'string') err(`${lw} "note" must be text`);
          for (const k of Object.keys(l)) if (!['title', 'url', 'note'].includes(k)) warn(`${lw} has unknown field "${k}"`);
        });
      }
    }
    if (answered && (!Array.isArray(q.links) || q.links.length === 0)) warn('has no links ("Read this" will be empty)');
    if (!answered && q.status === 'draft' && Array.isArray(q.links) && q.links.length === 0) { /* fine */ }

    // review: optional record of the last content check, e.g. { "status": "verified", "date": "2026-12-04", "by": "Shreyan" }
    if (q.review != null) {
      const r = q.review;
      if (typeof r !== 'object' || Array.isArray(r)) err('"review" must be an object { status, date, by, notes }');
      else {
        for (const k of Object.keys(r)) if (!REVIEW_FIELDS.includes(k)) warn(`unknown field "review.${k}" (typo?) is ignored`);
        if (!REVIEW_STATUSES.includes(r.status)) err(`"review.status" is ${JSON.stringify(r.status)}; must be one of: ${REVIEW_STATUSES.join(', ')}`);
        if (!isStr(r.date) || !/^\d{4}-\d{2}-\d{2}$/.test(r.date) || Number.isNaN(Date.parse(r.date))) err('"review.date" must be a date like "2026-12-04"');
        else if (Date.parse(r.date) > Date.now() + 86400000) err(`"review.date" ${r.date} is in the future`);
        for (const f of ['by', 'notes']) if (r[f] != null && typeof r[f] !== 'string') err(`"review.${f}" must be text`);
      }
    }

    mathErr.forEach((m) => warn(`LaTeX problem: ${m}`));

    // near-duplicate question text
    if (isStr(q.question)) {
      const norm = q.question.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
      if (texts.has(norm)) warn(`same question text as #${texts.get(norm)}`);
      else texts.set(norm, i + 1);
    }
  });

  // redirects: a retired id must not still be live, and must point at a live id (no chains).
  if (!redirects || typeof redirects !== 'object' || Array.isArray(redirects)) errors.push('data/redirects.json must be an object { "old-id": "new-id" }');
  else {
    for (const [from, to] of Object.entries(redirects)) {
      const where = `data/redirects.json "${from}"`;
      if (!ID_RE.test(from)) errors.push(`${where}: not a valid id`);
      else if (ids.has(from)) errors.push(`${where}: this id is still a live question; remove the redirect or the question`);
      if (typeof to !== 'string' || !ids.has(to)) errors.push(`${where}: points to "${to}", which is not a live question id`);
    }
  }

  return { errors, warnings };
}

function run() {
  let config, data, redirects;
  try {
    config = loadConfig();
    data = loadQuestions();
    redirects = loadRedirects();
  } catch (e) {
    console.error(`ERROR: ${e.message}`);
    return false;
  }
  const { errors, warnings } = validate(data.questions, config, redirects);
  warnings.forEach((w) => console.warn(`warning: ${w}`));
  errors.forEach((e) => console.error(`ERROR:   ${e}`));
  const counts = {};
  data.questions.forEach((q) => { counts[q && q.status] = (counts[q && q.status] || 0) + 1; });
  const summary = STATUSES.map((s) => `${counts[s] || 0} ${s}`).join(', ');
  console.log(`${data.source}: ${data.questions.length} questions (${summary}); ${errors.length} error(s), ${warnings.length} warning(s).`);
  return errors.length === 0;
}

module.exports = { validate };

if (require.main === module) process.exit(run() ? 0 : 1);
