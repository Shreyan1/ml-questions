#!/usr/bin/env node
// Optional: checks that every link URL in the data responds. Needs network. Usage: npm run check-links
const { loadQuestions } = require('./lib/load');

async function check(url) {
  const opts = { redirect: 'follow', headers: { 'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36' }, signal: AbortSignal.timeout(15000) };
  try {
    let r = await fetch(url, { ...opts, method: 'HEAD' });
    if (r.status >= 400) r = await fetch(url, { ...opts, method: 'GET' });
    return r.status;
  } catch (e) { return e.name === 'TimeoutError' ? 'timeout' : e.message; }
}

(async () => {
  const { questions } = loadQuestions();
  const urls = new Map();
  for (const q of questions) for (const l of q.links || []) {
    if (!urls.has(l.url)) urls.set(l.url, []);
    urls.get(l.url).push(q.id);
  }
  let bad = 0;
  const list = [...urls.keys()];
  for (let i = 0; i < list.length; i += 8) {
    const batch = list.slice(i, i + 8);
    const res = await Promise.all(batch.map(check));
    batch.forEach((u, j) => {
      const ok = typeof res[j] === 'number' && res[j] < 400;
      if (!ok) bad++;
      console.log(`${ok ? 'ok  ' : 'FAIL'} ${res[j]}  ${u}${ok ? '' : `  (used by: ${urls.get(u).join(', ')})`}`);
    });
  }
  console.log(`\n${list.length} unique URLs, ${bad} failed.`);
  process.exit(bad ? 1 : 0);
})();
