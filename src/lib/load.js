// Loads site.config.json and the question data (data/questions.json, or data/questions.csv).
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', '..');
const JSON_PATH = path.join(ROOT, 'data', 'questions.json');
const CSV_PATH = path.join(ROOT, 'data', 'questions.csv');

function loadConfig() {
  const p = path.join(ROOT, 'site.config.json');
  try {
    return JSON.parse(fs.readFileSync(p, 'utf8'));
  } catch (e) {
    throw new Error(`site.config.json: ${e.message}`);
  }
}

// Returns { questions, source }. Throws with a readable message on bad input.
function loadQuestions() {
  const hasJson = fs.existsSync(JSON_PATH);
  const hasCsv = fs.existsSync(CSV_PATH);
  if (hasJson && hasCsv) {
    throw new Error('Both data/questions.json and data/questions.csv exist. Keep only one so you never edit the wrong file.');
  }
  if (hasJson) {
    const text = fs.readFileSync(JSON_PATH, 'utf8');
    let data;
    try {
      data = JSON.parse(text);
    } catch (e) {
      throw new Error(`data/questions.json is not valid JSON: ${e.message}${lineHint(text, e.message)}`);
    }
    if (!Array.isArray(data)) throw new Error('data/questions.json must be a JSON array: [ {...}, {...} ]');
    return { questions: data, source: 'data/questions.json' };
  }
  if (hasCsv) {
    return { questions: csvToQuestions(fs.readFileSync(CSV_PATH, 'utf8')), source: 'data/questions.csv' };
  }
  throw new Error('No data found. Create data/questions.json (or data/questions.csv).');
}

function lineHint(text, msg) {
  const m = /position (\d+)/.exec(msg);
  if (!m) return '';
  const line = text.slice(0, Number(m[1])).split('\n').length;
  return ` (around line ${line})`;
}

// ---------- CSV ----------
// Columns: id, topic, subtopic, question, level, length, nature, status,
// approach_asked, approach_key_idea, approach_steps, approach_pitfalls, approach_answer_length_hint,
// link1_title, link1_url, link1_note, link2_..., link3_...
// approach_steps and approach_pitfalls hold one item per line inside the cell
// (Alt+Enter in Excel, Ctrl+Enter in Google Sheets). "|" is not used because it appears in maths.
const CSV_COLUMNS = [
  'id', 'topic', 'subtopic', 'question', 'level', 'length', 'nature', 'status',
  'approach_asked', 'approach_key_idea', 'approach_steps', 'approach_pitfalls', 'approach_answer_length_hint',
  'link1_title', 'link1_url', 'link1_note', 'link2_title', 'link2_url', 'link2_note', 'link3_title', 'link3_url', 'link3_note',
];

function parseCsv(text) {
  const rows = [];
  let row = [], field = '', i = 0, q = false;
  text = text.replace(/^﻿/, '');
  while (i < text.length) {
    const c = text[i];
    if (q) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i += 2; continue; }
        q = false; i++; continue;
      }
      field += c; i++; continue;
    }
    if (c === '"') { q = true; i++; continue; }
    if (c === ',') { row.push(field); field = ''; i++; continue; }
    if (c === '\r') { i++; continue; }
    if (c === '\n') { row.push(field); rows.push(row); row = []; field = ''; i++; continue; }
    field += c; i++;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  return rows.filter((r) => r.some((f) => f.trim() !== ''));
}

function csvToQuestions(text) {
  const rows = parseCsv(text);
  if (!rows.length) return [];
  const header = rows[0].map((h) => h.trim());
  const unknown = header.filter((h) => !CSV_COLUMNS.includes(h));
  if (unknown.length) throw new Error(`data/questions.csv: unknown column(s): ${unknown.join(', ')}`);
  const split = (s) => (s || '').split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
  return rows.slice(1).map((r) => {
    const g = (k) => {
      const i = header.indexOf(k);
      return i < 0 ? '' : (r[i] || '').trim();
    };
    const q = {
      id: g('id'), topic: g('topic'), subtopic: g('subtopic'), question: g('question'),
      level: g('level'), length: g('length'), nature: g('nature'), status: g('status'),
    };
    const a = {
      asked: g('approach_asked'), key_idea: g('approach_key_idea'),
      steps: split(g('approach_steps')), pitfalls: split(g('approach_pitfalls')),
      answer_length_hint: g('approach_answer_length_hint'),
    };
    if (a.asked || a.key_idea || a.steps.length || a.pitfalls.length || a.answer_length_hint) q.approach = a;
    const links = [];
    for (let n = 1; n <= 3; n++) {
      const url = g(`link${n}_url`), title = g(`link${n}_title`), note = g(`link${n}_note`);
      if (url || title) links.push(note ? { title, url, note } : { title, url });
    }
    if (links.length) q.links = links;
    return q;
  });
}

function csvEscape(v) {
  const s = v == null ? '' : String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function questionsToCsv(questions) {
  const lines = [CSV_COLUMNS.join(',')];
  for (const q of questions) {
    const a = q.approach || {};
    const L = q.links || [];
    const vals = [
      q.id, q.topic, q.subtopic, q.question, q.level, q.length, q.nature, q.status,
      a.asked, a.key_idea, (a.steps || []).join('\n'), (a.pitfalls || []).join('\n'), a.answer_length_hint,
    ];
    for (let n = 0; n < 3; n++) vals.push(L[n] && L[n].title, L[n] && L[n].url, L[n] && L[n].note);
    lines.push(vals.map(csvEscape).join(','));
  }
  return lines.join('\n') + '\n';
}

module.exports = { ROOT, loadConfig, loadQuestions, csvToQuestions, questionsToCsv };
