// HTML templates. Plain template strings, no framework.
const { esc, renderMath: md, lazyMath, plain } = require('./math');

function clip(s, n) {
  s = String(s || '');
  return s.length <= n ? s : s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…';
}

function analytics(cfg) {
  const a = cfg.analytics || {};
  if (a.provider === 'cloudflare' && a.cloudflareToken) {
    return `<script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='${esc(JSON.stringify({ token: a.cloudflareToken }))}'></script>\n`;
  }
  if (a.provider === 'plausible' && a.plausibleDomain) {
    return `<script defer data-domain="${esc(a.plausibleDomain)}" src="https://plausible.io/js/script.js"></script>\n`;
  }
  return '';
}

// A Windows 95-style dialog for phones and tablets: the site is made for PCs only.
// Shown once per visit (sessionStorage); sized in vw because phones show the zoomed-out desktop page.
const PC_NOTICE = `(function(){try{if(sessionStorage.getItem('pcnote'))return}catch(e){}
if(!(window.matchMedia&&matchMedia('(pointer: coarse)').matches)&&screen.width>=800)return;
var d=document.createElement('div');d.className='w95';d.setAttribute('role','alertdialog');d.setAttribute('aria-labelledby','w95t');d.setAttribute('aria-describedby','w95m');
d.innerHTML='<div class="w95-bar"><span id="w95t">Notice</span><button type="button" class="w95-x" aria-label="Close">&times;</button></div>'+
'<div class="w95-body"><span class="w95-i" aria-hidden="true">i</span><p id="w95m">This site is not optimised for mobile phones. It is kept strictly for personal computers.<br><br>For the best experience, please open it on a PC.</p></div>'+
'<div class="w95-btns"><button type="button" class="w95-ok">OK</button></div>';
function close(){d.remove();try{sessionStorage.setItem('pcnote','1')}catch(e){}}
d.querySelector('.w95-x').onclick=close;d.querySelector('.w95-ok').onclick=close;
document.body.appendChild(d);d.querySelector('.w95-ok').focus();})();`;

// ctx: { cfg, css, katexHref, appHref }
function page(ctx, o) {
  const { cfg } = ctx;
  const url = cfg.baseUrl.replace(/\/$/, '') + (o.path || '/');
  const head = [
    '<!DOCTYPE html>',
    `<html lang="en"${o.js ? ' class="nojs"' : ''}>`,
    '<head>',
    '<meta charset="utf-8">',
    // No viewport meta tag: phones show the full desktop page, zoomed out, as 1990s sites did.
    `<title>${esc(o.title)}</title>`,
    o.description ? `<meta name="description" content="${esc(o.description)}">` : '',
    o.noindex ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${esc(url)}">`,
    `<meta name="author" content="${esc(cfg.author)}">`,
    o.og ? [
      `<meta property="og:type" content="${o.og.type || 'website'}">`,
      `<meta property="og:site_name" content="${esc(cfg.title)}">`,
      `<meta property="og:title" content="${esc(o.og.title || o.title)}">`,
      `<meta property="og:description" content="${esc(o.description || '')}">`,
      `<meta property="og:url" content="${esc(url)}">`,
      '<meta name="twitter:card" content="summary">',
      `<meta name="twitter:title" content="${esc(o.og.title || o.title)}">`,
      `<meta name="twitter:description" content="${esc(o.description || '')}">`,
      cfg.x && cfg.x.handle ? `<meta name="twitter:site" content="@${esc(cfg.x.handle)}">\n<meta name="twitter:creator" content="@${esc(cfg.x.handle)}">` : '',
    ].filter(Boolean).join('\n') : '',
    o.katex === 'inline' ? `<style>${ctx.katexCss}</style>` : o.katex ? `<link rel="stylesheet" href="${ctx.katexHref}">` : '',
    `<style>${ctx.css}</style>`,
    o.js ? `<script>document.documentElement.className='js'</script>` : '',
    o.katexJs ? `<script defer src="${ctx.katexJsHref}"></script>` : '',
    analytics(cfg),
    '</head>',
    o.bodyClass ? `<body class="${o.bodyClass}">` : '<body>',
  ].filter(Boolean).join('\n');
  const tail = (o.js ? `\n<script>\n${ctx.appJs}</script>` : '') + `\n<script>${PC_NOTICE}</script>`;
  return `${head}\n${o.body}${tail}\n</body>\n</html>\n`;
}

// "Share on X" link (opens X's compose box with the text and link filled in).
// Goes through /share/ on this site, which forwards to X: content blockers often hide direct x.com/intent links.
function xShare(text, url, label) {
  const u = `/share/?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`;
  return `<a href="${esc(u)}" rel="nofollow">${label}</a>`;
}

function xFollow(cfg) {
  return cfg.x && cfg.x.url ? `<a href="${esc(cfg.x.url)}">Follow @${esc(cfg.x.handle)} on X</a>` : '';
}

// The rolling dice: an animated GIF, or a still one for people who prefer reduced motion.
function dice() {
  return `<picture><source srcset="/assets/img/dice-still.gif" media="(prefers-reduced-motion: reduce)"><img src="/assets/img/dice.gif" width="32" height="32" alt="" class="dice"></picture>`;
}

// 12-point starburst, drawn as an SVG polygon.
function starburst(text) {
  const pts = [];
  for (let i = 0; i < 24; i++) {
    const r = i % 2 ? 36 : 50, a = (Math.PI * 2 * i) / 24;
    pts.push(`${(50 + r * Math.cos(a)).toFixed(1)},${(50 + r * Math.sin(a)).toFixed(1)}`);
  }
  return `<svg class="mu-burst" viewBox="0 0 100 100" width="70" height="70" aria-hidden="true"><polygon points="${pts.join(' ')}" fill="#fff" stroke="#000" stroke-width="3"/><text x="50" y="58" text-anchor="middle" font-family="Times New Roman,Times,serif" font-weight="bold" font-size="22" fill="#000">${esc(text)}</text></svg>`;
}

// A 1990s-style promo box (settings in site.config.json "promo"). No class or setting names hint at advertising, so blockers leave it alone.
function promo(cfg) {
  const a = cfg.promo;
  if (!a || !a.enabled || !a.url) return '';
  return `<div class="mu noprint">
<a class="mu-box" href="${esc(a.url)}">${a.badge ? starburst(a.badge) : ''}
${a.kicker ? `<span class="mu-kick">${esc(a.kicker)}</span><br>` : ''}
<span class="mu-title">${esc(a.title)}</span><br>
${a.byline ? `<span class="mu-by">${esc(a.byline)}</span><br>` : ''}
${a.text ? `<span class="mu-text">${esc(a.text)}</span><br>` : ''}
${a.extra ? `<span class="mu-extra">${esc(a.extra)}</span><br>` : ''}
<img src="/assets/img/arrow.gif" width="24" height="16" alt="" class="mu-arr"> <span class="mu-cta">${esc(a.cta || 'Click here!')}</span> <img src="/assets/img/arrow.gif" width="24" height="16" alt="" class="mu-arr mu-flip">
</a>
<div class="mu-label">Advertisement</div>
</div>`;
}

function marker(q) {
  if (q.status === 'sample') return ' <small>(Sample)</small>';
  if (q.status === 'draft') return ' <small>(Draft)</small>';
  return '';
}

function answer(q, md) {
  if (q.status === 'draft' || !q.approach) return '<p><i>Answer coming soon.</i></p>';
  const a = q.approach;
  const parts = [];
  if (a.asked) parts.push(`<p><b>What's being asked.</b> ${md(a.asked)}</p>`);
  if (a.key_idea) parts.push(`<p class="k"><b>Key idea.</b> ${md(a.key_idea)}</p>`);
  if (a.steps && a.steps.length) parts.push(`<p><b>Steps.</b></p>\n<ol class="st">\n${a.steps.map((s) => `<li>${md(s)}</li>`).join('\n')}\n</ol>`);
  if (a.pitfalls && a.pitfalls.length) parts.push(`<p><b>Common mistakes.</b></p>\n<ul>\n${a.pitfalls.map((s) => `<li>${md(s)}</li>`).join('\n')}\n</ul>`);
  if (a.answer_length_hint) parts.push(`<p><b>How long your answer should be.</b> ${md(a.answer_length_hint)}</p>`);
  if (q.links && q.links.length) {
    parts.push(`<p><b>Read this.</b></p>\n<ul>\n${q.links.map((l) =>
      `<li><a href="${esc(l.url)}">${md(l.title)}</a>${l.note ? `: ${md(l.note)}` : ''}</li>`).join('\n')}\n</ul>`);
  }
  return parts.join('\n');
}

// "L1 Beginner", or just "Short" when the code is the full word.
function label(x) {
  return x.code === x.name ? x.name : `${x.code} ${x.name}`;
}

function legendText(E) {
  const f = (list) => list.map((x) => (x.code === x.name ? x.name : `${x.code} = ${x.name}`)).join(', ');
  return `<i>Level:</i> ${f(E.LEVELS)}<br>\n<i>Length:</i> ${f(E.LENGTHS)}<br>\n<i>Nature:</i> ${f(E.NATURES)}`;
}

// Berkshire Hathaway's title trick: big first letter, the rest of each word in smaller capitals.
function smallCaps(title) {
  return title.split(/\s+/).map((w) => `<span class="b">${esc(w[0].toUpperCase())}</span>${esc(w.slice(1).toUpperCase())}`).join(' ');
}

function footer(cfg, date) {
  return `<hr>
<address>${esc(cfg.title)}, by <a href="${esc(cfg.authorUrl)}">${esc(cfg.author)}</a>${cfg.x ? ` (<a href="${esc(cfg.x.url)}">@${esc(cfg.x.handle)}</a> on X)` : ''}</address>
<p class="small">Last modified: ${esc(date.human)}<br>
Copyright &copy; ${date.iso.slice(0, 4)} ${esc(cfg.author)}</p>`;
}

// ---------------- main page ----------------
function indexPage(ctx, data) {
  const { cfg } = ctx;
  const { qs, topics, E, date, anyMath } = data;
  const total = qs.length;
  const opt = (list) => list.map((x) => `<option value="${x.slug}">${esc(x.label)}</option>`).join('');
  const levels = E.LEVELS.map((x) => ({ slug: x.slug, label: label(x) }));
  const lengths = E.LENGTHS.map((x) => ({ slug: x.slug, label: label(x) }));
  const natures = E.NATURES.map((x) => ({ slug: x.slug, label: label(x) }));
  const used = topics.filter((t) => t.count > 0);

  const th = (k, label) => `<th data-k="${k}"><a href="?sort=${k}">${label}</a><span></span></th>`;
  const rows = qs.map((q) => {
    const c = (h, x) => `<td class="c" data-h="${h}"><abbr title="${esc(x.name)}">${esc(x.code)}</abbr></td>`;
    const nav = [
      q._prev ? `<a href="#q-${q._prev.id}">Previous in ${esc(q.topic)}</a>` : `Previous in ${esc(q.topic)}: none`,
      q._next ? `<a href="#q-${q._next.id}">Next in ${esc(q.topic)}</a>` : `Next in ${esc(q.topic)}: none`,
    ].join(' | ');
    const qUrl = cfg.sharePages !== false ? `${cfg.baseUrl.replace(/\/$/, '')}/q/${q.id}/` : `${cfg.baseUrl.replace(/\/$/, '')}/#q-${q.id}`;
    const share = (cfg.sharePages !== false ? ` | <a href="/q/${q.id}/">Share page</a>` : '') + ` | ${xShare(clip(plain(q.question), 200), qUrl, 'Share on X')}`;
    return `<tr id="q-${q.id}" data-id="${q.id}" data-st="${q.status}" data-topic="${q._topic.slug}" data-level="${q._level.slug}" data-length="${q._length.slug}" data-nature="${q._nature.slug}" data-o="${q._num}" data-t="${q._topic.index}" data-lv="${q._level.index}" data-ln="${q._length.index}" data-na="${q._nature.index}" data-sub="${esc(q.subtopic)}">
<td class="x js"><input type="checkbox" aria-label="Mark as done"></td>
<td class="n"><a href="#q-${q.id}" title="Link to this question">${q._num}</a></td>
<td class="q"><details><summary>${lazyMath(q.question)}${marker(q)}</summary>
<blockquote class="ans">
${answer(q, lazyMath)}
<p class="small noprint">${nav}<br><a href="#q-${q.id}">Link to this question</a>${share}</p>
</blockquote></details></td>
<td class="t">${esc(q.topic)}</td>
${c('Level', q._level)}
${c('Length', q._length)}
${c('Nature', q._nature)}
</tr>`;
  }).join('\n');

  const half = Math.ceil(used.length / 2);
  const topicList = (list) => `<ul>\n${list.map((t) => `<li><a href="/?topic=${t.slug}#questions" data-topic="${t.slug}">${esc(t.name)}</a> (${t.count})</li>`).join('\n')}\n</ul>`;
  const body = `<p class="center small noprint">${xShare(`${cfg.title}: ${cfg.description}`, cfg.baseUrl, 'Share this page on X')} | ${xFollow(cfg)}</p>
<h1 class="title">${smallCaps(cfg.title)}</h1>
<p class="center">${esc(cfg.description)}<br>
by <a href="${esc(cfg.authorUrl)}">${esc(cfg.author)}</a>${cfg.x ? ` (<a href="${esc(cfg.x.url)}">@${esc(cfg.x.handle)}</a> on X)` : ''}<br>
<span class="small">Last updated ${esc(date.human)}</span></p>
<hr>
<div class="noprint">
<table class="top" width="100%" border="0" cellspacing="0" cellpadding="0">
<tr><td valign="top">
<h2>Topics</h2>
<table class="topics" border="0" cellspacing="0">
<tr><td valign="top" width="50%">
${topicList(used.slice(0, half))}
</td><td valign="top" width="50%">
${topicList(used.slice(half))}
</td></tr>
</table>
<p class="center"><a href="/random/" id="random">${dice()} A random question</a></p>
</td>
${cfg.promo && cfg.promo.enabled ? `<td valign="top" class="mu-cell">\n${promo(cfg)}\n</td>` : ''}
</tr>
</table>
<hr>
</div>

<h2 id="questions">Questions</h2>
<form id="f" class="js" action="/" role="search">
<label>Topic <select name="topic"><option value="">All</option>${opt(used.map((t) => ({ slug: t.slug, label: t.name })))}</select></label>
<label>Level <select name="level"><option value="">All</option>${opt(levels)}</select></label>
<label>Length <select name="length"><option value="">All</option>${opt(lengths)}</select></label>
<label>Nature <select name="nature"><option value="">All</option>${opt(natures)}</select></label>
<label>Search <input type="search" name="q" size="28" autocomplete="off"></label>
<label><input type="checkbox" name="hidedone"> Hide done</label>
</form>
<p>Showing <span id="shown">${total}</span> of ${total} questions.<span class="js noprint"> You have marked <span id="ndone">0</span> of ${total} done.
<a href="#" id="expand">Expand all</a> | <a href="#" id="collapse">Collapse all</a> | <a href="#" id="reset">Reset</a></span></p>
<p class="small">${legendText(E)}</p>

<table id="qs" border="1" cellpadding="4" cellspacing="2">
<thead><tr><th class="x js">Done</th>${th('num', '#')}${th('question', 'Question')}${th('topic', 'Topic')}${th('level', 'Level')}${th('length', 'Length')}${th('nature', 'Nature')}</tr></thead>
<tbody>
${rows}
</tbody>
</table>
<noscript><p class="small">JavaScript is off, so sorting, filtering and search are unavailable. Every question and answer is still readable above.</p></noscript>
${footer(cfg, date)}`;

  return page(ctx, {
    path: '/', title: cfg.title, description: cfg.description, js: true, katex: anyMath ? 'inline' : false, katexJs: anyMath,
    og: { type: 'website', title: cfg.title }, body,
  });
}

// ---------------- per-question page ----------------
function questionPage(ctx, data, q, prev, next) {
  const { cfg } = ctx;
  const { date } = data;
  const title = `${clip(plain(q.question), 110)} | ${cfg.title}`;
  const desc = clip(q.approach && q.status !== 'draft'
    ? `${plain(q.question)} Key idea: ${plain(q.approach.key_idea || '')}`
    : `${plain(q.question)} A ${q.level.toLowerCase()} ${q.topic} question.`, 200);
  const tag = (key, x) => `<a href="/?${key}=${x.slug}#questions">${esc(label(x))}</a>`;
  const nav = (label, x) => `${label} in ${esc(q.topic)}: ${x ? `<a href="/q/${x.id}/">${md(x.question)}</a>` : 'none'}`;
  const status = q.status === 'sample' ? ' Sample entry.' : q.status === 'draft' ? ' Draft.' : '';

  const body = `<p class="center noprint"><a href="/">${esc(cfg.title)}</a><br>
<span class="small"><a href="/#q-${q.id}">See it in the full list</a> | <a href="/?topic=${q._topic.slug}#questions">All ${esc(q.topic)} questions</a> | <a href="/random/">A random question</a><br>
${xShare(clip(plain(q.question), 200), `${cfg.baseUrl.replace(/\/$/, '')}/q/${q.id}/`, 'Share this question on X')} | ${xFollow(cfg)}</span></p>
<hr>
<h1 class="q">${md(q.question)}</h1>
<p class="small">${esc(q.topic)}, ${esc(q.subtopic)}<br>
Level ${tag('level', q._level)}. Length ${tag('length', q._length)}. Nature ${tag('nature', q._nature)}.${status}</p>
${answer(q, md)}
<p class="noprint">${nav('Previous', prev)}<br>
${nav('Next', next)}</p>
${footer(cfg, date)}`;

  return page(ctx, {
    path: `/q/${q.id}/`, title, description: desc, katex: q._math, bodyClass: 'doc',
    og: { type: 'article', title: clip(plain(q.question), 110) }, body,
  });
}

function notFoundPage(ctx) {
  const { cfg } = ctx;
  return page(ctx, {
    title: `Page not found | ${cfg.title}`, noindex: true,
    body: `<h1>Page not found</h1>
<p>The page you asked for is not here. It may have been renamed or removed.</p>
<p>Go to <a href="/">${esc(cfg.title)}</a> or try <a href="/random/">a random question</a>.</p>`,
  });
}

function randomPage(ctx, ids) {
  const { cfg } = ctx;
  return page(ctx, {
    path: '/random/', title: `A random question | ${cfg.title}`, noindex: true,
    body: `<p>Taking you to a random question…</p>
<noscript><p>JavaScript is off, so a random question can't be picked. <a href="/">Browse all questions</a>.</p></noscript>
<script>var ids=${JSON.stringify(ids)};location.replace(ids.length?'/#q-'+ids[Math.floor(Math.random()*ids.length)]:'/');</script>`,
  });
}

// /share/?text=..&url=.. forwards to X's compose box.
function sharePage(ctx) {
  const { cfg } = ctx;
  return page(ctx, {
    path: '/share/', title: `Share on X | ${cfg.title}`, noindex: true,
    body: `<p>Opening X…</p>
<noscript><p>JavaScript is off. <a href="https://x.com/">Open X</a> and paste the link yourself.</p></noscript>
<script>var p=new URLSearchParams(location.search);location.replace('https://x.com/intent/tweet?text='+encodeURIComponent(p.get('text')||'')+'&url='+encodeURIComponent(p.get('url')||'${cfg.baseUrl}'));</script>`,
  });
}

function sitemap(cfg, qs, iso) {
  const base = cfg.baseUrl.replace(/\/$/, '');
  const urls = ['/', ...qs.map((q) => `/q/${q.id}/`)];
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `<url><loc>${esc(base + u)}</loc><lastmod>${iso}</lastmod></url>`).join('\n')}
</urlset>
`;
}

function robots(cfg) {
  return `User-agent: *\nAllow: /\nDisallow: /random/\nDisallow: /share/\n\nSitemap: ${cfg.baseUrl.replace(/\/$/, '')}/sitemap.xml\n`;
}

module.exports = { indexPage, questionPage, notFoundPage, randomPage, sharePage, sitemap, robots };
