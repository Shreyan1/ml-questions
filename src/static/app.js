/* Core ML Questions: sort, filter, search, URL state and "mark as done". Vanilla JS, no dependencies.
   The page works without this file; it only adds interactivity. */
(function () {
  var d = document;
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
  // Search covers the question, subtopic, key idea and steps, read from the page itself
  // (before KaTeX renders, so maths is searchable as its TeX source).
  function text(el) { return el ? el.textContent : ''; }
  var rows = [].map.call(tbody.rows, function (tr) {
    var ds = tr.dataset, q = text(tr.querySelector('summary'));
    return {
      el: tr, id: ds.id, topic: ds.topic, level: ds.level, length: ds.length, nature: ds.nature,
      o: +ds.o, t: +ds.t, lv: +ds.lv, ln: +ds.ln, na: +ds.na,
      q: q.toLowerCase(),
      s: [q, ds.sub, text(tr.querySelector('.k')), text(tr.querySelector('.st'))].join(' ').toLowerCase().replace(/\s+/g, ' '),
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
      th.querySelector('span').textContent = on ? (state.dir === 'asc' ? ' ▲' : ' ▼') : '';
    });
    d.getElementById('shown').textContent = shown;
    d.getElementById('ndone').textContent = ndone;
    retro.forEach(function (r) { r.sync(); });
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
  form.addEventListener('input', function () { fromForm(); apply(); });
  form.addEventListener('change', function () { fromForm(); apply(); });
  form.addEventListener('submit', function (e) { e.preventDefault(); });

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
    var id = t.closest('tr').dataset.id;
    if (t.checked) done[id] = 1; else delete done[id];
    saveDone();
    apply();
  });

  function each(fn) { rows.forEach(function (r) { if (!r.el.hidden) { var dt = r.el.querySelector('details'); if (dt) fn(dt); } }); }
  d.getElementById('expand').addEventListener('click', function (e) {
    e.preventDefault();
    each(function (dt) { dt.open = true; math(dt); });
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

  // ---- math: KaTeX (self-hosted, deferred) renders <span class="m">TeX</span> ----
  // Question titles render on load; an answer renders the first time it is opened,
  // which keeps the page fast with 1000+ questions.
  function math(root) {
    if (!window.katex) return;
    [].forEach.call(root.querySelectorAll('span.m:not(.r)'), function (el) {
      try { katex.render(el.textContent, el, { displayMode: / d\b/.test(el.className), throwOnError: false }); } catch (e) {}
      el.className += ' r';
    });
  }
  function mathStart() {
    [].forEach.call(table.querySelectorAll('summary, details[open]'), math);
  }
  if (window.katex) mathStart(); else d.addEventListener('DOMContentLoaded', mathStart);

  // ---- single-page navigation: /#q-<id> opens and scrolls to that question ----
  function openHash() {
    if (location.hash.indexOf('#q-') !== 0) return;
    var tr = d.getElementById(location.hash.slice(1));
    if (!tr) return;
    if (tr.hidden) { state = defaults(); toForm(); apply(); }   // make sure it is visible
    var dt = tr.querySelector('details');
    if (dt) dt.open = true;
    tr.scrollIntoView();
  }
  window.addEventListener('hashchange', openHash);

  // Opening a question renders its maths. It does not change the address bar (otherwise a refresh
  // would reopen it); links come from the "#" number and "Link to this question". Closing the
  // question that a shared link opened clears that link, so a refresh doesn't reopen it.
  tbody.addEventListener('toggle', function (e) {
    var dt = e.target;
    if (dt.tagName !== 'DETAILS') return;
    if (dt.open) { math(dt); return; }
    if (location.hash === '#' + dt.closest('tr').id) {
      try { history.replaceState(null, '', location.pathname + location.search); } catch (x) {}
    }
  }, true);

  // A random question, picked from finished ones (or samples while none are finished).
  var rnd = d.getElementById('random');
  if (rnd) rnd.addEventListener('click', function (e) {
    var pool = rows.filter(function (r) { return r.el.dataset.st === 'done'; });
    if (!pool.length) pool = rows.filter(function (r) { return r.el.dataset.st === 'sample'; });
    if (!pool.length) return;
    e.preventDefault();
    var r = pool[Math.floor(Math.random() * pool.length)];
    if (location.hash === '#q-' + r.id) openHash(); else location.hash = 'q-' + r.id;
  });

  // Press "/" to jump to the search box.
  d.addEventListener('keydown', function (e) {
    if (e.key === '/' && !/^(INPUT|SELECT|TEXTAREA)$/.test(d.activeElement.tagName)) {
      e.preventDefault();
      form.elements.q.focus();
    }
  });

  toForm();
  apply();
  openHash();
})();
