// HTML templates. Plain template strings, no framework.
const { esc, renderMath: md, plain } = require('./math');
const { rowHtml } = require('./shared');

// Topics in A to Z order, for every list a reader scans. The order in site.config.json (the learning order) still
// decides the question numbers, so sorting the lists never renumbers a question.
function topicsAtoZ(topics) {
  return topics.filter((t) => t.count > 0).sort((a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }));
}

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
  // Share card image: a screenshot of the page in a Netscape window (src/tools/make-og.js).
  const ogImage = cfg.baseUrl.replace(/\/$/, '') + '/assets/img/og-image.png';
  const ogAlt = `The ${cfg.title} page, shown in a 1990s Netscape browser window`;
  const head = [
    '<!DOCTYPE html>',
    `<html lang="en-IN"${o.js ? ' class="nojs"' : ''}${cfg.basePath ? ` data-base="${esc(cfg.basePath)}"` : ''}>`,
    '<head>',
    '<meta charset="utf-8">',
    // Icons drawn by src/tools/make-icons.js: a navy screen with the header's yellow "?" in a Windows 95 bevel.
    '<link rel="icon" href="/favicon.ico" sizes="16x16 32x32 48x48">',
    '<link rel="icon" href="/assets/img/favicon-32.png" type="image/png" sizes="32x32">',
    '<link rel="apple-touch-icon" href="/assets/img/apple-touch-icon.png">',
    // No viewport meta tag: phones show the full desktop page, zoomed out, as 1990s sites did.
    `<title>${esc(o.title)}</title>`,
    o.description ? `<meta name="description" content="${esc(o.description)}">` : '',
    o.noindex ? '<meta name="robots" content="noindex">' : `<meta name="robots" content="index,follow,max-snippet:-1,max-image-preview:large">\n<link rel="canonical" href="${esc(url)}">`,
    `<meta name="author" content="${esc(cfg.author)}">`,
    o.og ? [
      `<meta property="og:type" content="${o.og.type || 'website'}">`,
      `<meta property="og:site_name" content="${esc(cfg.title)}">`,
      `<meta property="og:title" content="${esc(o.og.title || o.title)}">`,
      `<meta property="og:description" content="${esc(o.description || '')}">`,
      `<meta property="og:url" content="${esc(url)}">`,
      '<meta property="og:locale" content="en_IN">',
      `<meta property="og:image" content="${esc(ogImage)}">`,
      '<meta property="og:image:type" content="image/png">',
      '<meta property="og:image:width" content="1200">',
      '<meta property="og:image:height" content="630">',
      `<meta property="og:image:alt" content="${esc(ogAlt)}">`,
      '<meta name="twitter:card" content="summary_large_image">',
      `<meta name="twitter:image" content="${esc(ogImage)}">`,
      `<meta name="twitter:image:alt" content="${esc(ogAlt)}">`,
      `<meta name="twitter:title" content="${esc(o.og.title || o.title)}">`,
      `<meta name="twitter:description" content="${esc(o.description || '')}">`,
      cfg.x && cfg.x.handle ? `<meta name="twitter:site" content="@${esc(cfg.x.handle)}">\n<meta name="twitter:creator" content="@${esc(cfg.x.handle)}">` : '',
    ].filter(Boolean).join('\n') : '',
    o.jsonld ? `<script type="application/ld+json">${JSON.stringify(o.jsonld).replace(/</g, '\\u003c')}</script>` : '',
    `<style>${ctx.css}</style>`,
    o.js ? `<script>document.documentElement.className='js'</script>` : '',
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
  return `<svg class="mu-burst" viewBox="0 0 100 100" width="60" height="60" aria-hidden="true"><polygon points="${pts.join(' ')}" fill="#fff" stroke="#000" stroke-width="3"/><text x="50" y="58" text-anchor="middle" font-family="Times New Roman,Times,serif" font-weight="bold" font-size="22" fill="#000">${esc(text)}</text></svg>`;
}

// A 1990s-style promo box (settings in site.config.json "promo"). No class or setting names hint at advertising, so blockers leave it alone.
function promo(cfg) {
  const a = cfg.promo;
  if (!a || !a.enabled || !a.url) return '';
  return `<div class="mu noprint">
<a class="mu-box raised" href="${esc(a.url)}">${a.badge ? starburst(a.badge) : ''}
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

// The strip at the top of the home page: a text file of instructions for AI assistants. Clicking the file opens it;
// Copy puts the whole text on the clipboard (app.js reads it from #ai-text, so it works in one click).
function studyStrip(text) {
  const icon = '<svg class="ai-icon" viewBox="0 0 16 16" width="32" height="32" shape-rendering="crispEdges" aria-hidden="true"><path fill="#000" d="M2 1h9v1h1v1h1v1h1v11H2z"/><path fill="#fff" d="M3 2h7v3h3v9H3z"/><path fill="#c0c0c0" d="M11 3h1v1h-1z"/><path fill="#000080" d="M4 4h5v1H4zM4 6h8v1H4zM4 8h8v1H4zM4 10h8v1H4zM4 12h5v1H4z"/></svg>';
  return `<div class="ai-file raised">
<a href="/study-with-ai.txt" title="Open the file">${icon}</a>
<div class="ai-text"><a href="/study-with-ai.txt"><b>study-with-ai.txt</b></a> <button type="button" class="w95-btn js" id="ai-copy">Copy</button><br>
<span class="small" id="ai-note" aria-live="polite">Study this site with ChatGPT, Claude or any AI: copy the file, paste it in, and ask for a quiz, a mock interview or a plan.</span></div>
</div>
<script type="application/json" id="ai-text">${JSON.stringify(text).replace(/</g, '\\u003c')}</script>`;
}

function marker(q) {
  if (q.status === 'sample') return ' <small>(Sample)</small>';
  if (q.status === 'draft') return ' <small>(Draft)</small>';
  return '';
}

function answer(q, md, headings) {
  if (q.status === 'draft' || !q.approach) return '<p><i>Answer coming soon.</i></p>';
  const a = q.approach;
  // On share pages each part gets a real <h2> (clearer structure for search engines and answer engines);
  // inside the main table it stays a bold lead-in.
  const sec = (title, cls, body) => (headings
    ? `<h2>${title}</h2>\n${body.startsWith('<') ? body : `<p${cls ? ` class="${cls}"` : ''}>${body}</p>`}`
    : (body.startsWith('<') ? `<p><b>${title}.</b></p>\n${body}` : `<p${cls ? ` class="${cls}"` : ''}><b>${title}.</b> ${body}</p>`));
  const parts = [];
  if (a.asked) parts.push(sec("What's being asked", '', md(a.asked)));
  if (a.key_idea) parts.push(sec('Key idea', 'k', md(a.key_idea)));
  if (a.steps && a.steps.length) parts.push(sec('Steps', '', `<ol class="st">\n${a.steps.map((x) => `<li>${md(x)}</li>`).join('\n')}\n</ol>`));
  if (a.pitfalls && a.pitfalls.length) parts.push(sec('Common mistakes', '', `<ul>\n${a.pitfalls.map((x) => `<li>${md(x)}</li>`).join('\n')}\n</ul>`));
  if (a.answer_length_hint) parts.push(sec('How long your answer should be', '', md(a.answer_length_hint)));
  if (q.review && q.review.status === 'verified' && q.review.date) {
    const d = new Date(q.review.date + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
    parts.push(`<p class="small">Last checked on ${esc(d)}.</p>`);
  }
  if (q.links && q.links.length) {
    parts.push(sec('Read this', '', `<ul>\n${q.links.map((l) =>
      `<li><a href="${esc(l.url)}">${md(l.title)}</a>${l.note ? `: ${md(l.note)}` : ''}</li>`).join('\n')}\n</ul>`));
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
  // The capitals as typed are large and the rest small, so "LLM" is all large and "and" all small.
  return title.split(/\s+/).map((w) => {
    const [, big, small] = w.match(/^([A-Z]*)(.*)$/);
    return (big ? `<span class="b">${esc(big)}</span>` : '') + esc(small.toUpperCase());
  }).join(' ');
}

// Footer: a navy banner matching the header, under a rainbow divider bar.
function footer(cfg, date, o = {}) {
  const links = [
    '<a href="/">Home</a>',
    '<a href="/random/">A random question</a>',
    '<a href="#top">Back to top</a>',
    xShare(`${cfg.title}: ${cfg.description}`, cfg.baseUrl, 'Share on X'),
    xFollow(cfg),
  ].filter(Boolean).join(' | ');
  return `<div class="rainbow-bar footer-bar" role="presentation"></div>
<table class="banner footer" width="100%" border="0" cellspacing="0" cellpadding="8" bgcolor="#000080"><tr><td class="center">
<p class="small noprint">${links}</p>
<address>${esc(cfg.title)}, by <a href="${esc(cfg.authorUrl)}">${esc(cfg.author)}</a>${cfg.x ? ` (<a href="${esc(cfg.x.url)}">@${esc(cfg.x.handle)}</a> on X)` : ''}</address>
<p class="small">Last modified: ${esc(date.human)}</p>
</td></tr></table>`;
}

// ---------------- main page ----------------
function indexPage(ctx, data) {
  const { cfg } = ctx;
  const { qs, topics, E, date } = data;
  const total = qs.length;
  const opt = (list) => list.map((x) => `<option value="${x.slug}">${esc(x.label)}</option>`).join('');
  const levels = E.LEVELS.map((x) => ({ slug: x.slug, label: label(x) }));
  const lengths = E.LENGTHS.map((x) => ({ slug: x.slug, label: label(x) }));
  const natures = E.NATURES.map((x) => ({ slug: x.slug, label: label(x) }));
  const used = topicsAtoZ(topics);

  const th = (k, label) => `<th data-k="${k}"><a href="?sort=${k}">${label}</a><span></span></th>`;
  // Only the first questions are in the page; app.js adds the others (see "How it stays fast" in the README).
  const code = (x) => [esc(x.code), esc(x.name)];
  const rows = qs.slice(0, data.first).map((q) => rowHtml({
    id: q.id, num: q._num, html: questionHtml(q), topic: esc(q.topic), level: code(q._level), length: code(q._length), nature: code(q._nature),
  }, '')).join('\n');

  const body = `<table class="banner" id="top" width="100%" border="0" cellspacing="0" cellpadding="8" bgcolor="#000080"><tr><td>
<p class="center small noprint">${xShare(`${cfg.title}: ${cfg.description}`, cfg.baseUrl, 'Share this page on X')} | ${xFollow(cfg)}</p>
<h1 class="title">${smallCaps(cfg.title)}</h1>
<p class="center">${esc(cfg.description)}<br>
by <a href="${esc(cfg.authorUrl)}">${esc(cfg.author)}</a>${cfg.x ? ` (<a href="${esc(cfg.x.url)}">@${esc(cfg.x.handle)}</a> on X)` : ''}<br>
<span class="small">Last updated ${esc(date.human)}</span></p>
</td></tr></table>
<div class="rainbow-bar" role="presentation"></div>
<div class="noprint">
${studyStrip(ctx.studyText)}
<div class="top">
<nav class="topics" aria-labelledby="topics">
<h2 id="topics">Topics</h2>
<ol>
${used.map((t) => `<li><a href="/topic/${t.slug}/" data-topic="${t.slug}">${esc(t.name)}</a> (${t.count})</li>`).join('\n')}
</ol>
<p><a href="/random/" id="random">${dice()} A random question</a></p>
</nav>
${promo(cfg)}
</div>
<hr>
</div>

<h2 id="questions">Questions</h2>
<form id="f" class="js" action="/" role="search">
<div class="frow">
<label>Topic <select name="topic"><option value="">All</option>${opt(used.map((t) => ({ slug: t.slug, label: t.name })))}</select></label>
<label>Level <select name="level"><option value="">All</option>${opt(levels)}</select></label>
<label>Length <select name="length"><option value="">All</option>${opt(lengths)}</select></label>
<label>Nature <select name="nature"><option value="">All</option>${opt(natures)}</select></label>
</div>
<div class="frow">
<label>Search <input type="search" name="q" size="32" autocomplete="off"></label>
<button type="button" class="w95-btn" id="reset" title="Clear the filters, the search and the sorting">Reset</button>
<label>Go to # <input type="text" name="goto" id="goto" size="4" inputmode="numeric" pattern="[0-9]*" autocomplete="off" aria-label="Go to question number"></label>
<button type="button" class="w95-btn" id="go" disabled>Go</button>
</div>
</form>
<p>Showing <span id="shown">${total}</span> of ${total} questions. <span id="note" role="status"></span><span class="js noprint"> You have marked <span id="ndone">0</span> of ${total} done.
<a href="#" id="expand">Expand all</a> | <a href="#" id="collapse">Collapse all</a></span></p>
<p class="small">${legendText(E)}</p>

<p class="tablebar js"><label><input type="checkbox" name="hidedone" form="f"> Hide done</label></p>
<table id="qs" border="1" cellpadding="4" cellspacing="2">
<colgroup><col class="w-x"><col class="w-n"><col><col class="w-t"><col class="w-c"><col class="w-len"><col class="w-c"></colgroup>
<thead><tr><th class="x js">Done</th>${th('num', '#')}${th('question', 'Question')}${th('topic', 'Topic')}${th('level', 'Level')}${th('length', 'Length')}${th('nature', 'Nature')}</tr></thead>
<tbody>
${rows}
</tbody>
</table>
<noscript><p>JavaScript is off, so only the first ${Math.min(total, data.first)} questions are shown here, and sorting, filtering and search are unavailable. Every question is on the page of its topic, with a link to its answer: ${used.map((t) => `<a href="/topic/${t.slug}/">${esc(t.name)}</a>`).join(', ')}.</p></noscript>
<script type="application/json" id="list">${JSON.stringify(data.list).replace(/</g, '\\u003c')}</script>
<div id="float" class="w95-float js noprint" hidden>
<button type="button" class="w95-btn" id="ftop">Top</button>
<label>Go to # <input type="text" id="fgoto" size="4" inputmode="numeric" pattern="[0-9]*" autocomplete="off" aria-label="Go to question number"></label>
<button type="button" class="w95-btn" id="fgo" disabled>Go</button>
</div>
${footer(cfg, date)}`;

  return page(ctx, {
    path: '/', title: cfg.title, description: cfg.description, js: true,
    jsonld: {
      '@context': 'https://schema.org',
      '@graph': [
        { '@type': 'WebSite', '@id': `${cfg.baseUrl.replace(/\/$/, '')}/#website`, url: `${cfg.baseUrl.replace(/\/$/, '')}/`, name: cfg.title, description: cfg.description, inLanguage: 'en-IN', author: { '@id': `${cfg.baseUrl.replace(/\/$/, '')}/#author` } },
        { '@type': 'Person', '@id': `${cfg.baseUrl.replace(/\/$/, '')}/#author`, name: cfg.author, url: cfg.authorUrl, ...(cfg.x ? { sameAs: [cfg.x.url] } : {}) },
        { '@type': 'CollectionPage', url: `${cfg.baseUrl.replace(/\/$/, '')}/`, name: cfg.title, description: cfg.description, inLanguage: 'en-IN', isAccessibleForFree: true,
          about: used.map((t) => ({ '@type': 'Thing', name: t.name })),
          mainEntity: { '@type': 'ItemList', numberOfItems: total, itemListOrder: 'https://schema.org/ItemListOrderAscending',
            itemListElement: used.map((t, i) => ({ '@type': 'ListItem', position: i + 1, name: `${t.name} (${t.count} questions)`, url: `${cfg.baseUrl.replace(/\/$/, '')}/topic/${t.slug}/` })) } },
      ],
    },
    og: { type: 'website', title: cfg.title }, body,
  });
}

// ---------------- answer fragment: /a/<id>.html, fetched when a question is opened ----------------
// The question as it stands in the table.
function questionHtml(q) {
  return md(q.question) + marker(q);
}

// ---------------- per-topic page ----------------
// Every question of one topic as plain HTML, with links to the answers. The list on the home page is filled in by
// JavaScript, so these pages are how search engines and readers without JavaScript reach every question.
function topicPage(ctx, data, t) {
  const { cfg } = ctx;
  const base = cfg.baseUrl.replace(/\/$/, '');
  const list = data.qs.filter((q) => q._topic === t);
  const used = topicsAtoZ(data.topics);
  const c = (x) => `<td class="c">${x.name === x.code ? esc(x.code) : `<abbr title="${esc(x.name)}">${esc(x.code)}</abbr>`}</td>`;
  const description = `${t.count} machine learning and language model questions on ${t.name}, from L1 Beginner to L5 Expert, each with a worked answer guide.`;
  const body = `<table class="banner noprint" id="top" width="100%" border="0" cellspacing="0" cellpadding="6" bgcolor="#000080"><tr><td>
<p class="center"><a href="/" class="home">${esc(cfg.title)}</a><br>
<span class="small"><a href="/?topic=${t.slug}#questions">Search and filter these questions</a> | <a href="/random/">A random question</a></span></p>
</td></tr></table>
<div class="rainbow-bar" role="presentation"></div>
<h1 class="q">${esc(t.name)}: ${t.count} questions</h1>
<p class="small">${legendText(data.E)}</p>
<table id="qs" border="1" cellpadding="4" cellspacing="2">
<colgroup><col class="w-n"><col><col class="w-c"><col class="w-len"><col class="w-c"></colgroup>
<thead><tr><th>#</th><th>Question</th><th>Level</th><th>Length</th><th>Nature</th></tr></thead>
<tbody>
${list.map((q) => `<tr><td class="n">${q._num}</td><td class="q"><a href="${cfg.sharePages !== false ? `/q/${q.id}/` : `/#q-${q.id}`}">${questionHtml(q)}</a></td>${c(q._level)}${c(q._length)}${c(q._nature)}</tr>`).join('\n')}
</tbody>
</table>
<p class="noprint">Other topics: ${used.filter((x) => x !== t).map((x) => `<a href="/topic/${x.slug}/">${esc(x.name)}</a>`).join(', ')}.</p>
${footer(cfg, data.date)}`;
  return page(ctx, {
    path: `/topic/${t.slug}/`, title: `${t.name}: ${t.count} questions | ${cfg.title}`, description,
    jsonld: {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage', url: `${base}/topic/${t.slug}/`, name: `${t.name} questions`, description, inLanguage: 'en-IN', isAccessibleForFree: true,
      about: { '@type': 'Thing', name: t.name }, isPartOf: { '@id': `${base}/#website` },
    },
    og: { type: 'website', title: `${t.name}: ${t.count} questions` }, body,
  });
}

function answerFragment(ctx, q) {
  const { cfg } = ctx;
  const nav = [
    q._prev ? `<a href="#q-${q._prev.id}">Previous in ${esc(q.topic)}</a>` : `Previous in ${esc(q.topic)}: none`,
    q._next ? `<a href="#q-${q._next.id}">Next in ${esc(q.topic)}</a>` : `Next in ${esc(q.topic)}: none`,
  ].join(' | ');
  const qUrl = cfg.sharePages !== false ? `${cfg.baseUrl.replace(/\/$/, '')}/q/${q.id}/` : `${cfg.baseUrl.replace(/\/$/, '')}/#q-${q.id}`;
  const share = (cfg.sharePages !== false ? ` | <a href="/q/${q.id}/">Share page</a>` : '') + ` | ${xShare(clip(plain(q.question), 200), qUrl, 'Share on X')}`;
  return `${answer(q, md)}\n<p class="small noprint">${nav}<br><a href="#q-${q.id}">Link to this question</a>${share}</p>\n`;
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

  const body = `<table class="banner noprint" id="top" width="100%" border="0" cellspacing="0" cellpadding="6" bgcolor="#000080"><tr><td>
<p class="center"><a href="/" class="home">${esc(cfg.title)}</a><br>
<span class="small"><a href="/#q-${q.id}">See it in the full list</a> | <a href="/?topic=${q._topic.slug}#questions">All ${esc(q.topic)} questions</a> | <a href="/random/">A random question</a><br>
${xShare(clip(plain(q.question), 200), `${cfg.baseUrl.replace(/\/$/, '')}/q/${q.id}/`, 'Share this question on X')} | ${xFollow(cfg)}</span></p>
</td></tr></table>
<div class="rainbow-bar" role="presentation"></div>
<h1 class="q">${md(q.question)}</h1>
<p class="small">${esc(q.topic)}, ${esc(q.subtopic)}<br>
Level ${tag('level', q._level)}. Length ${tag('length', q._length)}. Nature ${tag('nature', q._nature)}.${status}</p>
${answer(q, md, true)}
<p class="noprint">${nav('Previous', prev)}<br>
${nav('Next', next)}</p>
${footer(cfg, date)}`;

  const base = cfg.baseUrl.replace(/\/$/, '');
  const pageUrl = `${base}/q/${q.id}/`;
  const a = q.approach || {};
  const answerText = q.status === 'draft' || !q.approach ? '' : [
    plain(a.key_idea || ''),
    (a.steps || []).map((x, i) => `${i + 1}. ${plain(x)}`).join(' '),
  ].join(' ').trim();
  const jsonld = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'LearningResource',
        '@id': `${pageUrl}#resource`,
        url: pageUrl,
        name: plain(q.question),
        description: desc,
        inLanguage: 'en-IN',
        isAccessibleForFree: true,
        learningResourceType: 'Practice question with a worked answer guide',
        educationalLevel: `${q._level.code} ${q._level.name}`,
        teaches: q.subtopic,
        about: [{ '@type': 'Thing', name: q.topic }, { '@type': 'Thing', name: q.subtopic }],
        keywords: [q.topic, q.subtopic, q.level, q.nature, 'machine learning', 'interview question', 'exam question'].join(', '),
        dateModified: date.iso,
        author: { '@id': `${base}/#author` },
        isPartOf: { '@id': `${base}/#website` },
        mainEntity: {
          '@type': 'Question',
          name: plain(q.question),
          text: plain(q.question),
          eduQuestionType: q.nature === 'Theoretical' ? 'Conceptual' : 'Derivation or calculation',
          ...(answerText ? { acceptedAnswer: { '@type': 'Answer', text: answerText, url: pageUrl, author: { '@id': `${base}/#author` } } } : {}),
        },
        ...(q.links && q.links.length ? { citation: q.links.map((l) => ({ '@type': 'CreativeWork', name: plain(l.title), url: l.url })) } : {}),
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: cfg.title, item: `${base}/` },
          { '@type': 'ListItem', position: 2, name: q.topic, item: `${base}/topic/${q._topic.slug}/` },
          { '@type': 'ListItem', position: 3, name: clip(plain(q.question), 110), item: pageUrl },
        ],
      },
      { '@type': 'Person', '@id': `${base}/#author`, name: cfg.author, url: cfg.authorUrl, ...(cfg.x ? { sameAs: [cfg.x.url] } : {}) },
    ],
  };
  return page(ctx, {
    path: `/q/${q.id}/`, title, description: desc, bodyClass: 'doc', jsonld,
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

// /q/<old-id>/ for a retired id listed in data/redirects.json: forwards to the question that replaced it.
function redirectPage(ctx, from, to) {
  const { cfg } = ctx;
  const target = `${cfg.basePath || ''}/q/${to}/`;
  return page(ctx, {
    title: `Moved | ${cfg.title}`, noindex: true,
    body: `<meta http-equiv="refresh" content="0; url=${esc(target)}">
<p>This question has moved to <a href="/q/${esc(to)}/">a new page</a>.</p>
<script>location.replace(${JSON.stringify(target)} + location.hash);</script>`,
  });
}

function randomPage(ctx, ids) {
  const { cfg } = ctx;
  return page(ctx, {
    path: '/random/', title: `A random question | ${cfg.title}`, noindex: true,
    body: `<p>Taking you to a random question…</p>
<noscript><p>JavaScript is off, so a random question can't be picked. <a href="/">Browse all questions</a>.</p></noscript>
<script>var ids=${JSON.stringify(ids)},b=${JSON.stringify((cfg.basePath || '') + '/')},s=[];
try{s=JSON.parse(sessionStorage.getItem('mlqs-seen'))||[]}catch(e){}
var f=ids.filter(function(i){return s.indexOf(i)<0});if(!f.length){s=[];f=ids}
var id=f[Math.floor(Math.random()*f.length)];s.push(id);try{sessionStorage.setItem('mlqs-seen',JSON.stringify(s))}catch(e){}
location.replace(id?b+'#q-'+id:b);</script>`,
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

// /llms.txt, following llmstxt.org: a short guide for language models, with links grouped by topic.
function llmsTxt(cfg, qs, topics, date) {
  const base = cfg.baseUrl.replace(/\/$/, '');
  const used = topics.filter((t) => t.count > 0);
  const lines = [
    `# ${cfg.title}`,
    '',
    `> ${cfg.description} ${qs.length} questions across ${used.length} topics, from beginner (L1) to expert (L5), each with what the question is really testing, the key idea, numbered steps, common mistakes, how long the answer should be, and the best free reading (including NPTEL and MIT OpenCourseWare lectures). Written for students in India and everywhere else; free to read. Maintained by ${cfg.author} (${cfg.authorUrl}${cfg.x ? `, ${cfg.x.url}` : ''}). Last updated ${date.human}.`,
    '',
    'Every question has its own page at /q/<id>/ with the full worked answer. The answers are also in smaller text files by topic and level under /study/, and all together, in Markdown, at /llms-full.txt.',
    '',
    'Levels: L1 Beginner, L2 Elementary, L3 Intermediate, L4 Advanced, L5 Expert. Nature: Th = theoretical, Mat = mathematical, Th+Mat = both.',
    '',
    '## Site',
    '',
    `- [All questions](${base}/): the full list, sortable and filterable by topic, level, length and nature`,
    `- [Instructions for an AI tutor](${base}/study-with-ai.txt): paste this into an AI assistant to be quizzed, interviewed or taught from this site`,
    ...used.map((t) => `- [${t.name}, by level](${base}/study/${t.slug}.txt): ${t.count} questions, with links to files that hold the full answers of one level each`),
    `- [Full text for language models](${base}/llms-full.txt): every question and worked answer in Markdown, in one large file`,
    `- [Sitemap](${base}/sitemap.xml)`,
    '',
  ];
  for (const t of used) {
    lines.push(`## ${t.name}`, '');
    for (const q of qs.filter((x) => x.topic === t.name)) {
      lines.push(`- [${plain(q.question).replace(/[\[\]]/g, '')}](${base}/q/${q.id}/): ${q._level.code} ${q.level}, ${q.length}, ${q.nature}; ${q.subtopic}`);
    }
    lines.push('');
  }
  return lines.join('\n');
}

// One question and its answer as Markdown (maths kept as TeX between $ signs).
function questionMd(q, base) {
  const a = q.approach || {};
  const out = [`### ${q.question}`, '', `Page: ${base}/q/${q.id}/  `, `Subtopic: ${q.subtopic}. Level: ${q._level.code} ${q.level}. Length: ${q.length}. Nature: ${q.nature}.`, ''];
  if (q.status === 'draft' || !q.approach) { out.push('Answer coming soon.', ''); return out; }
  if (a.asked) out.push(`**What's being asked.** ${a.asked}`, '');
  if (a.key_idea) out.push(`**Key idea.** ${a.key_idea}`, '');
  if (a.steps && a.steps.length) out.push('**Steps.**', '', ...a.steps.map((x, i) => `${i + 1}. ${x}`), '');
  if (a.pitfalls && a.pitfalls.length) out.push('**Common mistakes.**', '', ...a.pitfalls.map((x) => `- ${x}`), '');
  if (a.answer_length_hint) out.push(`**How long your answer should be.** ${a.answer_length_hint}`, '');
  if (q.links && q.links.length) out.push('**Read this.**', '', ...q.links.map((l) => `- [${l.title}](${l.url})${l.note ? `: ${l.note}` : ''}`), '');
  return out;
}

// /llms-full.txt: every question and answer as Markdown.
function llmsFullTxt(cfg, qs, date) {
  const base = cfg.baseUrl.replace(/\/$/, '');
  const out = [`# ${cfg.title}: full text`, '', `> ${cfg.description} By ${cfg.author} (${cfg.authorUrl}). ${qs.length} questions. Last updated ${date.human}. Maths is written in TeX between $ signs.`, ''];
  let topic = '';
  for (const q of qs) {
    if (q.topic !== topic) { topic = q.topic; out.push(`## ${topic}`, ''); }
    out.push(...questionMd(q, base));
  }
  return out.join('\n');
}

// Study files for AI assistants: /study/<topic>.txt lists a topic's questions; /study/<topic>-l3.txt holds the
// full answers of one level. An assistant can only open so much text at once, so a level that would pass
// STUDY_MAX bytes is split into -part2, -part3 and so on. Returns [[path, text], ...].
const STUDY_MAX = 60 * 1024;
function studyFiles(cfg, qs, topics, E, date) {
  const base = cfg.baseUrl.replace(/\/$/, '');
  const files = [];
  for (const t of topics.filter((x) => x.count > 0)) {
    const inTopic = qs.filter((q) => q.topic === t.name);
    const index = [`# ${t.name}: ${inTopic.length} questions`, '', `> From ${cfg.title} (${base}/) by ${cfg.author}. Last updated ${date.human}.`, '', '## Files with the full answers', ''];
    const lists = [];
    for (const lv of E.LEVELS) {
      const list = inTopic.filter((q) => q.level === lv.name);
      if (!list.length) continue;
      const parts = [[]];
      let size = 0;
      for (const q of list) {
        const text = questionMd(q, base).join('\n');
        const n = Buffer.byteLength(text);
        if (size && size + n > STUDY_MAX) { parts.push([]); size = 0; }
        parts[parts.length - 1].push(text);
        size += n;
      }
      parts.forEach((texts, i) => {
        const path = `study/${t.slug}-${lv.code.toLowerCase()}${i ? `-part${i + 1}` : ''}.txt`;
        const part = parts.length > 1 ? `, part ${i + 1} of ${parts.length}` : '';
        files.push([path, [`# ${t.name}, ${lv.code} ${lv.name}${part}: ${texts.length} question${texts.length === 1 ? '' : 's'} with answers`, '', `> From ${cfg.title} (${base}/) by ${cfg.author}. Maths is written in TeX between $ signs.`, '', ...texts].join('\n')]);
        index.push(`- ${lv.code} ${lv.name}${part} (${texts.length}): ${base}/${path}`);
      });
      lists.push(`## ${lv.code} ${lv.name}`, '', ...list.map((q) => `- ${q.question} (${q.subtopic}; ${q.length}; ${q.nature}) ${base}/q/${q.id}/`), '');
    }
    files.push([`study/${t.slug}.txt`, [...index, '', ...lists].join('\n')]);
  }
  return files;
}

// /study-with-ai.txt: the instructions a student pastes into an AI assistant. The wording is in
// src/static/study-with-ai.txt; counts, dates and addresses are filled in here so they never go stale.
function studyInstructions(cfg, qs, topics, date, template) {
  const base = cfg.baseUrl.replace(/\/$/, '');
  const used = topics.filter((t) => t.count > 0);
  const values = {
    title: cfg.title, url: base, author: cfg.author, questions: qs.length, topics: used.length, date: date.human,
    files: used.map((t) => `${t.name} (${t.count} questions): ${base}/study/${t.slug}.txt`).join('\n'),
  };
  return template.replace(/\{\{(\w+)\}\}/g, (m, k) => {
    if (!(k in values)) throw new Error(`src/static/study-with-ai.txt: unknown placeholder ${m}`);
    return values[k];
  });
}

function sitemap(cfg, qs, topics, iso) {
  const base = cfg.baseUrl.replace(/\/$/, '');
  const urls = ['/', ...topics.map((t) => `/topic/${t.slug}/`), ...qs.map((q) => `/q/${q.id}/`)];
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `<url><loc>${esc(base + u)}</loc><lastmod>${iso}</lastmod></url>`).join('\n')}
</urlset>
`;
}

function robots(cfg) {
  const base = cfg.baseUrl.replace(/\/$/, '');
  const p = cfg.basePath || '';
  const ai = ['GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-SearchBot', 'Claude-User', 'PerplexityBot', 'Perplexity-User', 'Google-Extended', 'Applebot-Extended', 'CCBot', 'Bingbot', 'Googlebot'];
  return `# ${cfg.title}: every page here is free to read and to index.
# A plain-text guide for language models is at ${base}/llms.txt (and the full text at ${base}/llms-full.txt).

User-agent: *
Allow: ${p}/
Disallow: ${p}/a/
Disallow: ${p}/answers/
Disallow: ${p}/random/
Disallow: ${p}/share/

${ai.map((b) => `User-agent: ${b}\nAllow: ${p}/\nDisallow: ${p}/a/\nDisallow: ${p}/answers/\nDisallow: ${p}/random/\nDisallow: ${p}/share/`).join('\n\n')}

Sitemap: ${base}/sitemap.xml
`;
}

module.exports = { indexPage, topicPage, questionPage, questionHtml, answerFragment, notFoundPage, redirectPage, randomPage, sharePage, sitemap, robots, llmsTxt, llmsFullTxt, studyFiles, studyInstructions };
