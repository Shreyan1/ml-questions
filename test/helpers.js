// Shared helpers: build a data folder into a temporary dist/ by running the real build script.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const tmp = (name) => fs.mkdtempSync(path.join(os.tmpdir(), `mlqs-${name}-`));

// Runs src/build.js. dataDir = null uses the real data. Returns { dist, ms, out }.
function build(dataDir, name = 'build') {
  const dist = path.join(tmp(name), 'dist');
  const env = { ...process.env, MLQS_DIST_DIR: dist };
  if (dataDir) env.MLQS_DATA_DIR = dataDir;
  const t0 = Date.now();
  const out = execFileSync(process.execPath, [path.join(ROOT, 'src', 'build.js')], { env, encoding: 'utf8', stdio: 'pipe' });
  return { dist, ms: Date.now() - t0, out };
}

// Same, but expects the build to fail; returns its error output.
function buildFails(dataDir) {
  try { build(dataDir, 'fail'); } catch (e) { return String(e.stderr || '') + String(e.stdout || ''); }
  throw new Error('build was expected to fail but succeeded');
}

// Writes questions (and optional redirects) as a data/topics/ folder; returns the data folder.
function writeTopics(questions, redirects) {
  const { slug } = require('../src/lib/enums');
  const dir = tmp('data');
  fs.mkdirSync(path.join(dir, 'topics'));
  const byTopic = {};
  for (const q of questions) (byTopic[slug(q.topic)] = byTopic[slug(q.topic)] || []).push(q);
  for (const [s, qs] of Object.entries(byTopic)) fs.writeFileSync(path.join(dir, 'topics', `${s}.json`), JSON.stringify(qs, null, 2));
  if (redirects) fs.writeFileSync(path.join(dir, 'redirects.json'), JSON.stringify(redirects));
  return dir;
}

module.exports = { ROOT, tmp, build, buildFails, writeTopics };
