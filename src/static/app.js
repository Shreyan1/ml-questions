/* Core ML Questions: sort, filter, search, URL state and "mark as done". Vanilla JS, no dependencies.
   The page works without this file; it only adds interactivity. */
(function () {
  var d = document;
  var B = d.documentElement.getAttribute('data-base') || ''; // site path prefix on a GitHub project page
  var table = d.getElementById('qs');
  var form = d.getElementById('f');
  if (!table || !form) return;
  var tbody = table.tBodies[0];
  var FILTERS = ['topic', 'level', 'length', 'nature'];
  var SORTS = { num: 'o', question: 'q', topic: 't', level: 'lv', length: 'ln', nature: 'na' };
  var STORE = 'mlqs-done';

  // ---- done (localStorage; ignored if unavailable) ----
  var done = {};
  try { (JSON.parse(localStorage.getItem(STORE)) || []).forEach(function (id) { done[id] = 1; }); } catch (e) {}
  function saveDone() { try { localStorage.setItem(STORE, JSON.stringify(Object.keys(done))); } catch (e) {} }

  // ---- rows ----
  // Search starts with the question and subtopic (in the page); the key idea and steps join the search
  // text as the answers arrive in the background.
  function text(el) { return el ? el.textContent : ''; }
  var names = {};   // the filter names, in index order: data-t="3" on a row is the fourth of data-topics on the table
  FILTERS.forEach(function (k) { names[k] = (table.getAttribute('data-' + k + 's') || '').split(' '); });
  var rows = [].map.call(tbody.rows, function (tr, i) {
    var ds = tr.dataset, q = text(tr.querySelector('summary'));
    return {
      el: tr, id: tr.id.slice(2), topic: names.topic[+ds.t], level: names.level[+ds.lv], length: names.length[+ds.ln], nature: names.nature[+ds.na],
      o: i + 1, t: +ds.t, lv: +ds.lv, ln: +ds.ln, na: +ds.na,
      q: q.toLowerCase(),
      s: (q + ' ' + ds.sub).toLowerCase().replace(/\s+/g, ' '),
      box: tr.querySelector('input[type=checkbox]')
    };
  });
  rows.forEach(function (r) { if (r.box) r.box.checked = !!done[r.id]; });

  // ---- state <-> URL ----
  function defaults() { return { topic: '', level: '', length: '', nature: '', q: '', sort: 'num', dir: 'asc', hidedone: false }; }
  function fromUrl() {
    var p = new URLSearchParams(location.search), s = defaults();
    FILTERS.forEach(function (k) {
      var v = p.get(k) || '';
      if (v && form.elements[k].querySelector('option[value="' + v.replace(/"/g, '') + '"]')) s[k] = v;
    });
    s.q = p.get('q') || '';
    if (SORTS[p.get('sort')]) s.sort = p.get('sort');
    s.dir = p.get('dir') === 'desc' ? 'desc' : 'asc';
    s.hidedone = p.get('hidedone') === '1';
    return s;
  }
  function toUrl(s) {
    var p = new URLSearchParams();
    FILTERS.forEach(function (k) { if (s[k]) p.set(k, s[k]); });
    if (s.q) p.set('q', s.q);
    if (s.sort !== 'num') p.set('sort', s.sort);
    if (s.dir === 'desc') p.set('dir', 'desc');
    if (s.hidedone) p.set('hidedone', '1');
    var qs = p.toString();
    try { history.replaceState(null, '', location.pathname + (qs ? '?' + qs : '') + location.hash); } catch (e) {}
  }
  function fromForm() {
    FILTERS.forEach(function (k) { state[k] = form.elements[k].value; });
    state.q = form.elements.q.value;
    state.hidedone = form.elements.hidedone.checked;
  }
  function toForm() {
    FILTERS.forEach(function (k) { form.elements[k].value = state[k]; });
    if (form.elements.q.value !== state.q) form.elements.q.value = state.q;
    form.elements.hidedone.checked = state.hidedone;
  }

  // ---- render ----
  var state = fromUrl();
  var lastSort = 'num:asc';
  function apply() {
    var words = state.q.toLowerCase().split(/\s+/).filter(Boolean);
    var shown = 0, ndone = 0;
    rows.forEach(function (r) {
      var ok = FILTERS.every(function (k) { return !state[k] || r[k] === state[k]; }) &&
        words.every(function (w) { return r.s.indexOf(w) > -1; }) &&
        !(state.hidedone && done[r.id]);
      r.el.hidden = !ok;
      if (ok) shown++;
      if (done[r.id]) ndone++;
    });
    var key = state.sort + ':' + state.dir;
    if (key !== lastSort) {
      var f = SORTS[state.sort], m = state.dir === 'desc' ? -1 : 1;
      var sorted = rows.slice().sort(function (a, b) {
        var x = a[f], y = b[f];
        var c = x < y ? -1 : x > y ? 1 : 0;
        return c * m || a.o - b.o;
      });
      var frag = d.createDocumentFragment();
      sorted.forEach(function (r) { frag.appendChild(r.el); });
      tbody.appendChild(frag);
      lastSort = key;
    }
    [].forEach.call(table.tHead.querySelectorAll('th[data-k]'), function (th) {
      var on = th.getAttribute('data-k') === state.sort;
      th.setAttribute('aria-sort', on ? (state.dir === 'asc' ? 'ascending' : 'descending') : 'none');
      var shown = on && !(state.sort === 'num' && state.dir === 'asc'); // no arrow for the default order
      th.querySelector('span').textContent = shown ? (state.dir === 'asc' ? ' ▲' : ' ▼') : '';
    });
    d.getElementById('shown').textContent = shown;
    d.getElementById('ndone').textContent = ndone;
    retro.forEach(function (r) { r.sync(); });
    if (typeof measure === 'function') { measure(); onScroll(); }
    toUrl(state);
  }

  // ---- Windows 95-style dropdowns ----
  // A real <select>'s open list is drawn by the operating system and can't be styled, so each filter
  // <select> gets an old-style button + list on top. The <select> stays (hidden) as the source of truth.
  var retro = [].map.call(form.querySelectorAll('select'), function (sel) {
    var wrap = d.createElement('span'), btn = d.createElement('button'), list = d.createElement('ul');
    var opts = [].slice.call(sel.options), active = 0, typed = '', typedAt = 0;
    wrap.className = 'rs';
    btn.type = 'button';
    btn.className = 'rs-btn';
    btn.setAttribute('aria-haspopup', 'listbox');
    btn.setAttribute('aria-expanded', 'false');
    btn.innerHTML = '<span class="rs-val"></span><span class="rs-arr" aria-hidden="true"></span>';
    list.className = 'rs-list';
    list.setAttribute('role', 'listbox');
    list.hidden = true;
    opts.forEach(function (o, i) {
      var li = d.createElement('li');
      li.setAttribute('role', 'option');
      li.textContent = o.text;
      li.addEventListener('mousedown', function (e) { e.preventDefault(); choose(i); });
      li.addEventListener('mousemove', function () { highlight(i); });
      list.appendChild(li);
    });
    sel.parentNode.insertBefore(wrap, sel);
    wrap.appendChild(sel); wrap.appendChild(btn); wrap.appendChild(list);
    sel.className += ' rs-native';
    sel.tabIndex = -1;
    btn.setAttribute('aria-label', (sel.parentNode.parentNode.textContent || '').trim().split(/\s/)[0] || sel.name);

    function sync() {
      btn.querySelector('.rs-val').textContent = sel.options[sel.selectedIndex].text;
      [].forEach.call(list.children, function (li, i) { li.setAttribute('aria-selected', i === sel.selectedIndex ? 'true' : 'false'); });
    }
    function highlight(i) {
      active = Math.max(0, Math.min(opts.length - 1, i));
      [].forEach.call(list.children, function (li, j) { li.className = j === active ? 'on' : ''; });
      var li = list.children[active];
      if (li.offsetTop < list.scrollTop) list.scrollTop = li.offsetTop;
      else if (li.offsetTop + li.offsetHeight > list.scrollTop + list.clientHeight) list.scrollTop = li.offsetTop + li.offsetHeight - list.clientHeight;
    }
    function open() {
      retro.forEach(function (r) { if (r.close !== close) r.close(); });
      list.hidden = false;
      btn.setAttribute('aria-expanded', 'true');
      highlight(sel.selectedIndex);
    }
    function close() { list.hidden = true; btn.setAttribute('aria-expanded', 'false'); }
    function choose(i) {
      close();
      if (sel.selectedIndex !== i) {
        sel.selectedIndex = i;
        sel.dispatchEvent(new Event('change', { bubbles: true }));
      }
      sync();
      btn.focus();
    }
    btn.addEventListener('click', function () { if (list.hidden) open(); else close(); });
    btn.addEventListener('blur', close);
    btn.addEventListener('keydown', function (e) {
      var k = e.key, isOpen = !list.hidden;
      if (k === 'ArrowDown' || k === 'ArrowUp') {
        e.preventDefault();
        var step = k === 'ArrowDown' ? 1 : -1;
        if (isOpen && !e.altKey) highlight(active + step);
        else if (e.altKey) open();
        else choose(Math.max(0, Math.min(opts.length - 1, sel.selectedIndex + step)));
      } else if (k === 'Enter' || k === ' ') {
        e.preventDefault();
        if (isOpen) choose(active); else open();
      } else if (k === 'Escape' && isOpen) {
        e.preventDefault(); close();
      } else if (k === 'Home' || k === 'End') {
        e.preventDefault();
        var t = k === 'Home' ? 0 : opts.length - 1;
        if (isOpen) highlight(t); else choose(t);
      } else if (k.length === 1 && /\S/.test(k)) {
        var now = Date.now();
        typed = now - typedAt < 700 ? typed + k.toLowerCase() : k.toLowerCase();
        typedAt = now;
        for (var j = 0; j < opts.length; j++) {
          if (opts[j].text.toLowerCase().indexOf(typed) === 0) { if (isOpen) highlight(j); else choose(j); break; }
        }
      }
    });
    sync();
    return { sync: sync, close: close };
  });

  // ---- events ----
  form.addEventListener('input', function () { fromForm(); if (state.q) preloadAnswers(); apply(); });
  form.addEventListener('change', function () { fromForm(); apply(); });
  form.addEventListener('submit', function (e) { e.preventDefault(); });
  var hd = form.elements.hidedone;
  if (hd && !form.contains(hd)) hd.addEventListener('change', function () { fromForm(); apply(); });

  // ---- "Go to #": jump to a question by its number. Digits only; Go stays greyed out until the number exists. ----
  function target(box) {
    var n = /^\d+$/.test(box.value) ? parseInt(box.value, 10) : 0;
    return n >= 1 && n <= rows.length ? rows.filter(function (x) { return x.o === n; })[0] : null;
  }
  function goTo(box) {
    var r = target(box);
    if (!r) return;
    if (location.hash === '#' + r.el.id) openHash(); else location.hash = r.el.id;
  }
  function wireGo(box, btn) {
    if (!box || !btn) return;
    box.maxLength = String(rows.length).length;
    var check = function () { btn.disabled = !target(box); };
    box.addEventListener('input', function (e) {
      e.stopPropagation(); // not a filter: keep it out of the form's search/filter handler
      var v = box.value.replace(/\D+/g, '');
      if (v !== box.value) box.value = v;
      check();
    });
    box.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); goTo(box); } });
    btn.addEventListener('click', function () { goTo(box); });
    check();
  }
  wireGo(form.elements['goto'], d.getElementById('go'));

  // ---- floating "Go to" box: appears once the reader has scrolled past the first 20 questions ----
  var fl = d.getElementById('float'), fin = d.getElementById('fgoto'), threshold = Infinity, ticking = false;
  function measure() {
    var vis = rows.filter(function (r) { return !r.el.hidden; });
    threshold = vis.length > 20 ? vis[20].el.getBoundingClientRect().top + window.scrollY : Infinity;
  }
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () { ticking = false; if (fl) fl.hidden = window.scrollY < threshold; });
  }
  if (fl) {
    d.getElementById('ftop').addEventListener('click', function () { window.scrollTo(0, 0); fin.blur(); });
    wireGo(fin, d.getElementById('fgo'));
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', function () { measure(); onScroll(); });
  }

  table.tHead.addEventListener('click', function (e) {
    var a = e.target.closest('th[data-k] a');
    if (!a) return;
    e.preventDefault();
    var k = a.parentNode.getAttribute('data-k');
    if (state.sort === k) state.dir = state.dir === 'asc' ? 'desc' : 'asc';
    else { state.sort = k; state.dir = 'asc'; }
    apply();
  });

  tbody.addEventListener('change', function (e) {
    var t = e.target;
    if (t.type !== 'checkbox') return;
    var id = t.closest('tr').id.slice(2);
    if (t.checked) done[id] = 1; else delete done[id];
    saveDone();
    apply();
  });

  function each(fn) { rows.forEach(function (r) { if (!r.el.hidden) { var dt = r.el.querySelector('details'); if (dt) fn(dt); } }); }
  d.getElementById('expand').addEventListener('click', function (e) {
    e.preventDefault();
    each(function (dt) { dt.open = true; });
  });
  d.getElementById('collapse').addEventListener('click', function (e) { e.preventDefault(); each(function (dt) { dt.open = false; }); });
  d.getElementById('reset').addEventListener('click', function (e) { e.preventDefault(); state = defaults(); toForm(); apply(); });

  // Topic index links filter in place instead of reloading.
  [].forEach.call(d.querySelectorAll('a[data-topic]'), function (a) {
    a.addEventListener('click', function (e) {
      if (e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      state = defaults();
      state.topic = a.getAttribute('data-topic');
      toForm(); apply();
      d.getElementById('questions').scrollIntoView();
    });
  });

  // ---- answers: fetched from /a/<id>.html the first time a question is opened ----
  function loadAnswer(dt, then) {
    var box = dt.querySelector('.ans'), tr = dt.closest('tr');
    if (!box || box.getAttribute('data-loaded')) { if (then) then(); return; }
    box.setAttribute('data-loaded', '1');
    fetch(B + '/a/' + tr.id.slice(2) + '.html').then(function (r) { return r.ok ? r.text() : null; }).then(function (html) {
      if (html) box.innerHTML = html; else box.removeAttribute('data-loaded');
      if (then) then();
    }).catch(function () { box.removeAttribute('data-loaded'); });
  }

  // ---- single-page navigation: /#q-<id> opens and scrolls to that question ----
  var REDIRECTS = /*REDIRECTS*/{}; // retired id -> new id, from data/redirects.json (filled in at build time)
  function openHash() {
    if (location.hash.indexOf('#q-') !== 0) return;
    var moved = REDIRECTS[location.hash.slice(3)];
    if (moved) { try { history.replaceState(null, '', '#q-' + moved); } catch (x) { location.hash = 'q-' + moved; return; } }
    var tr = d.getElementById(location.hash.slice(1));
    if (!tr) return;
    if (tr.hidden) { state = defaults(); toForm(); apply(); }   // make sure it is visible
    var dt = tr.querySelector('details');
    if (dt) { dt.open = true; loadAnswer(dt, function () { tr.scrollIntoView(); }); }
    tr.scrollIntoView();
  }
  window.addEventListener('hashchange', openHash);

  // Opening a question loads its answer. It does not change the address bar (otherwise a refresh
  // would reopen it); links come from the "#" number and "Link to this question". Closing the
  // question that a shared link opened clears that link, so a refresh doesn't reopen it.
  tbody.addEventListener('toggle', function (e) {
    var dt = e.target;
    if (dt.tagName !== 'DETAILS') return;
    if (dt.open) { loadAnswer(dt); return; }
    if (location.hash === '#' + dt.closest('tr').id) {
      try { history.replaceState(null, '', location.pathname + location.search); } catch (x) {}
    }
  }, true);

  // A random question from the current view (filters and "Hide done" apply; the whole list if nothing
  // is visible). It works like a shuffled deck: no question comes up again until every question in the
  // view has had its turn. The deck is shared with /random/ through sessionStorage.
  var rnd = d.getElementById('random'), lastRandom = null;
  if (rnd) rnd.addEventListener('click', function (e) {
    var answered = function (r) { return r.el.dataset.st !== 'draft'; };
    var pool = rows.filter(function (r) { return !r.el.hidden && answered(r); });
    if (!pool.length) pool = rows.filter(answered);
    if (!pool.length) return;
    e.preventDefault();
    var seen = {};
    try { (JSON.parse(sessionStorage.getItem('mlqs-seen')) || []).forEach(function (id) { seen[id] = 1; }); } catch (x) {}
    var fresh = pool.filter(function (r) { return !seen[r.id]; });
    if (!fresh.length) { seen = {}; fresh = pool.filter(function (r) { return r !== lastRandom; }); if (!fresh.length) fresh = pool; }
    var r = fresh[Math.floor(Math.random() * fresh.length)];
    seen[r.id] = 1;
    try { sessionStorage.setItem('mlqs-seen', JSON.stringify(Object.keys(seen))); } catch (x) {}
    if (lastRandom && lastRandom !== r) { var od = lastRandom.el.querySelector('details'); if (od) od.open = false; }
    lastRandom = r;
    if (location.hash === '#q-' + r.id) openHash(); else location.hash = 'q-' + r.id;
  });

  // Press "/" to jump to the search box.
  d.addEventListener('keydown', function (e) {
    if (e.key === '/' && !/^(INPUT|SELECT|TEXTAREA)$/.test(d.activeElement.tagName)) {
      e.preventDefault();
      form.elements.q.focus();
    }
  });

  // ---- background preload: answers also come in chunks of CHUNK questions per topic, in list order
  // (answers/<topic>-<n>.json). A chunk is fetched once one of its questions comes near the screen, and
  // fitted into the closed questions in small batches during idle time, so clicking a question is instant.
  // Typing a search fetches every chunk, because the search also looks inside answers. With Data Saver on,
  // nothing is preloaded until a search; a clicked question still loads on its own from /a/<id>.html. ----
  var CHUNK = /*CHUNK*/40;
  var idle = window.requestIdleCallback || function (fn) { return setTimeout(function () { fn({ timeRemaining: function () { return 8; } }); }, 30); };
  var chunkRows = {}, chunkState = {}, perTopic = {};   // chunk name -> rows; chunk name -> 'loading' | 'done'
  rows.slice().sort(function (a, b) { return a.o - b.o; }).forEach(function (r) {
    var n = perTopic[r.topic] = (perTopic[r.topic] || 0) + 1;
    r.chunk = r.topic + '-' + Math.floor((n - 1) / CHUNK);
    (chunkRows[r.chunk] = chunkRows[r.chunk] || []).push(r);
  });
  function searchText(r, box) {
    var k = box.querySelector('.k'), st = box.querySelector('.st');
    r.s = (r.q + ' ' + r.el.dataset.sub + ' ' + (k ? k.textContent : '') + ' ' + (st ? st.textContent : '')).toLowerCase().replace(/\s+/g, ' ');
  }
  function loadChunk(name) {
    if (chunkState[name] || !chunkRows[name]) return;
    chunkState[name] = 'loading';
    fetch(B + '/answers/' + name + '.json', { priority: 'low' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (all) {
      if (!all) { delete chunkState[name]; return; }
      var queue = chunkRows[name].slice();
      (function step(deadline) {
        while (queue.length && deadline.timeRemaining() > 2) {
          var r = queue.shift(), box = r.el.querySelector('.ans');
          if (box && !box.getAttribute('data-loaded') && all[r.id]) { box.innerHTML = all[r.id]; box.setAttribute('data-loaded', '1'); }
          if (box && box.getAttribute('data-loaded')) searchText(r, box);
        }
        if (queue.length) idle(step); else { chunkState[name] = 'done'; if (state.q) apply(); }
      })({ timeRemaining: function () { return 8; } });
    }).catch(function () { delete chunkState[name]; });
  }
  function preloadAnswers() { Object.keys(chunkRows).forEach(loadChunk); }   // used by the search box
  var saveData = navigator.connection && navigator.connection.saveData;
  function startPreload() {
    if (saveData) return;
    if (!('IntersectionObserver' in window)) { idle(preloadAnswers, { timeout: 1500 }); return; }
    var byEl = new Map();
    rows.forEach(function (r) { byEl.set(r.el, r); });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        var name = byEl.get(e.target).chunk;
        chunkRows[name].forEach(function (r) { io.unobserve(r.el); });
        idle(function () { loadChunk(name); }, { timeout: 1500 });
      });
    }, { rootMargin: '800px 0px' });
    rows.forEach(function (r) { io.observe(r.el); });
  }
  if (d.readyState === 'complete') startPreload(); else window.addEventListener('load', startPreload);

  // ---- "Copy" beside study-with-ai.txt: put the instructions for AI assistants on the clipboard ----
  (function () {
    var btn = d.getElementById('ai-copy'), src = d.getElementById('ai-text'), note = d.getElementById('ai-note');
    if (!btn || !src) return;
    var say = note.textContent, timer;
    function oldCopy(t) {   // for browsers, or plain http pages, without the clipboard API
      var ta = d.createElement('textarea'), ok = false;
      ta.value = t; ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
      d.body.appendChild(ta); ta.select();
      try { ok = d.execCommand('copy'); } catch (e) {}
      d.body.removeChild(ta); btn.focus();
      return ok;
    }
    function show(ok) {
      btn.textContent = ok ? 'Copied' : 'Copy';
      note.textContent = ok ? 'Copied. Now paste it into your AI assistant and say what you want to study.'
        : 'Your browser did not allow copying. Open the file, select all, and copy it from there.';
      clearTimeout(timer);
      timer = setTimeout(function () { btn.textContent = 'Copy'; note.textContent = say; }, 6000);
    }
    btn.addEventListener('click', function () {
      var t = JSON.parse(src.textContent);
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(t).then(function () { show(true); }, function () { show(oldCopy(t)); });
      } else show(oldCopy(t));
    });
  })();

  toForm();
  apply();
  if (state.q) preloadAnswers();   // a search that came in the link also looks inside answers
  openHash();
})();
