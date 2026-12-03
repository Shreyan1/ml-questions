#!/usr/bin/env node
// Validates the question data. Errors stop the build; warnings are printed but allowed.
// Usage: npm run validate
const { LEVELS, LENGTHS, NATURES, STATUSES } = require('./lib/enums');
const { renderMath } = require('./lib/math');
const { loadConfig, loadQuestions } = require('./lib/load');

const KNOWN_FIELDS = ['id', 'topic', 'subtopic', 'question', 'level', 'length', 'nature', 'status', 'approach', 'links'];
const APPROACH_FIELDS = ['asked', 'key_idea', 'steps', 'pitfalls', 'answer_length_hint'];
const ID_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function isStr(v) { return typeof v === 'string' && v.trim() !== ''; }

function validUrl(u) {
  try {
    const x = new URL(u);
    return (x.protocol === 'http:' || x.protocol === 'https:') && x.hostname.includes('.');
  } catch (e) { return false; }
}

function validate(questions, config) {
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

    mathErr.forEach((m) => warn(`LaTeX problem: ${m}`));

    // near-duplicate question text
    if (isStr(q.question)) {
      const norm = q.question.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
      if (texts.has(norm)) warn(`same question text as #${texts.get(norm)}`);
      else texts.set(norm, i + 1);
    }
  });

  return { errors, warnings };
}

function run() {
  let config, data;
  try {
    config = loadConfig();
    data = loadQuestions();
  } catch (e) {
    console.error(`ERROR: ${e.message}`);
    return false;
  }
  const { errors, warnings } = validate(data.questions, config);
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
