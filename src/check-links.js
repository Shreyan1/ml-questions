#!/usr/bin/env node
// Checks that every reading link in the data still responds. Needs network.
// Usage: npm run check-links                      (prints every link)
//        node src/check-links.js --report out.md  (also writes a Markdown report of the problems)
// "Broken" means the page is gone (404/410, 5xx, DNS or connection failure). Sites that refuse automated
// requests (401/403/429), hang up on them, time out, or have a certificate that browsers accept but Node does not
// are listed separately as "could not check", because they usually still work in a browser. Exits 1 only when
// something is broken.
const fs = require('fs');
const { loadQuestions } = require('./lib/load');

const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

async function check(url) {
  const opts = { redirect: 'follow', headers: { 'User-Agent': UA, Accept: 'text/html,application/xhtml+xml,application/pdf;q=0.9,*/*;q=0.8' } };
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      let r = await fetch(url, { ...opts, method: 'HEAD', signal: AbortSignal.timeout(15000) });
      if (r.status >= 400) r = await fetch(url, { ...opts, method: 'GET', signal: AbortSignal.timeout(20000) });
      if (r.status >= 500 && attempt === 0) continue;   // one retry for a server hiccup
      return r.status;
    } catch (e) {
      if (attempt === 0) continue;
      return e.name === 'TimeoutError' ? 'timeout' : (e.cause && e.cause.code) || e.message;
    }
  }
}

function classify(res) {
  if (typeof res === 'number') {
    if (res < 400) return 'ok';
    if (res === 401 || res === 403 || res === 429) return 'blocked';
    return 'broken';
  }
  return /^timeout$|TIMEOUT|CERT|UNABLE_TO_|SELF_SIGNED|UND_ERR_SOCKET|ECONNRESET/.test(res) ? 'blocked' : 'broken';
}

(async () => {
  const reportAt = process.argv.indexOf('--report');
  const reportPath = reportAt > 0 ? process.argv[reportAt + 1] : null;
  const { questions } = loadQuestions();
  const urls = new Map();
  for (const q of questions) for (const l of q.links || []) {
    if (!urls.has(l.url)) urls.set(l.url, []);
    urls.get(l.url).push(q.id);
  }
  const list = [...urls.keys()];
  const found = { ok: [], blocked: [], broken: [] };
  for (let i = 0; i < list.length; i += 8) {
    const batch = list.slice(i, i + 8);
    const res = await Promise.all(batch.map(check));
    batch.forEach((u, j) => {
      const kind = classify(res[j]);
      found[kind].push({ url: u, res: res[j], ids: urls.get(u) });
      console.log(`${{ ok: 'ok     ', blocked: 'blocked', broken: 'BROKEN ' }[kind]} ${res[j]}  ${u}${kind === 'ok' ? '' : `  (used by: ${urls.get(u).join(', ')})`}`);
    });
  }
  console.log(`\n${list.length} unique URLs: ${found.ok.length} ok, ${found.broken.length} broken, ${found.blocked.length} could not be checked.`);

  if (reportPath) {
    const row = (x) => `| ${x.res} | ${x.url} | ${x.ids.map((id) => `\`${id}\``).join(', ')} |`;
    const table = (xs) => ['| Status | Link | Used by |', '|---|---|---|', ...xs.map(row)].join('\n');
    const out = [
      `Checked ${list.length} unique reading links on ${new Date().toISOString().slice(0, 10)}.`,
      '',
      `## Broken (${found.broken.length})`,
      '',
      found.broken.length ? `Replace or remove these links:\n\n${table(found.broken)}` : 'None.',
      '',
      `## Could not check (${found.blocked.length})`,
      '',
      found.blocked.length ? `These sites refused the automated check or timed out. They usually work in a browser; open them to make sure.\n\n${table(found.blocked)}` : 'None.',
      '',
    ].join('\n');
    fs.writeFileSync(reportPath, out);
  }
  process.exit(found.broken.length ? 1 : 0);
})();
