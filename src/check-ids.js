#!/usr/bin/env node
// Stops a deploy that would break a published link. Compares the question ids in the new build (dist/ids.json)
// with the ids on the live site. Every live id must still exist, or be listed in data/redirects.json.
// Needs network; if the live site can't be reached it warns and passes, so an outage never blocks a deploy.
// Usage: npm run build && npm run check-ids
const fs = require('fs');
const path = require('path');
const { ROOT, loadConfig } = require('./lib/load');

const DIST = process.env.MLQS_DIST_DIR ? path.resolve(process.env.MLQS_DIST_DIR) : path.join(ROOT, 'dist');

async function liveIds(base) {
  const get = (u) => fetch(u, { signal: AbortSignal.timeout(20000), cache: 'no-store' });
  const r = await get(`${base}/ids.json`);
  if (r.ok) {
    const j = await r.json();
    return { ids: [...j.ids, ...Object.keys(j.redirects || {})], from: 'ids.json' };
  }
  // Older deploys have no ids.json; their sitemap lists every share page.
  const s = await get(`${base}/sitemap.xml`);
  if (!s.ok) throw new Error(`ids.json ${r.status}, sitemap.xml ${s.status}`);
  const ids = [...(await s.text()).matchAll(/\/q\/([a-z0-9-]+)\/<\/loc>/g)].map((m) => m[1]);
  return { ids, from: 'sitemap.xml' };
}

(async () => {
  const base = loadConfig().baseUrl.replace(/\/+$/, '');
  const built = JSON.parse(fs.readFileSync(path.join(DIST, 'ids.json'), 'utf8'));
  const now = new Set([...built.ids, ...Object.keys(built.redirects || {})]);
  let live;
  try {
    live = await liveIds(base);
  } catch (e) {
    console.warn(`warning: could not read the live site's ids (${e.message}); skipping the check.`);
    return;
  }
  const gone = live.ids.filter((id) => !now.has(id));
  if (gone.length) {
    console.error(`ERROR: ${gone.length} published question id(s) would disappear from ${base}:`);
    gone.forEach((id) => console.error(`  ${id}`));
    console.error('\nPeople may have shared these links. Restore the ids, or map each one to the question that');
    console.error('replaces it in data/redirects.json, e.g. { "old-id": "new-id" }.');
    process.exit(1);
  }
  const added = built.ids.filter((id) => !live.ids.includes(id)).length;
  console.log(`ids ok: all ${live.ids.length} live ids (from ${live.from}) are still served; ${added} new.`);
})();
