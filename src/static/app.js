/* Core Machine Learning and Language Model Questions: loading, sort, filter, search, URL state and "mark as done". Vanilla JS, no dependencies.

   How the page loads, in this order:
   1. index.html brings the first CHUNK questions as ordinary HTML, and a short list of facts about all of them
      (id, topic, level ...), which is enough to filter, sort, count and jump.
   2. Once the page is up, the text of the other questions arrives in the background, one small file at a time
      (rows/<topic>-<n>.json).
   3. The table is cut into groups of rows. A group becomes real rows only when the reader comes near it; until then
      one empty row of about the right height stands in for it, so the page stays small however long the list is.
   4. Answers (answers/<topic>-<n>.json) are fetched when a reader stays near their questions, and put into the page
      when a question is opened. A question opened sooner fetches its own answer (a/<id>.html).
   5. The search file (search.json) is fetched when someone goes to the search box. */
(function () {
  var d = document;
  var B = d.documentElement.getAttribute('data-base') || ''; // site path prefix on a GitHub project page
  var table = d.getElementById('qs');
  var form = d.getElementById('f');
  if (!table || !form) return;
  var FILTERS = ['topic', 'level', 'length', 'nature'];
  var SORTS = { num: 'o', question: 'al', topic: 't', level: 'lv', length: 'ln', nature: 'na' };
  var STORE = 'mlqs-done';
  var CHUNK = /*CHUNK*/40;
  var LIST = JSON.parse(d.getElementById('list').textContent);
  /*SHARED*/

  // ---- done (localStorage; ignored if unavailable) ----
  var done = {};
  try { (JSON.parse(localStorage.getItem(STORE)) || []).forEach(function (id) { done[id] = 1; }); } catch (e) {}
  function saveDone() { try { localStorage.setItem(STORE, JSON.stringify(Object.keys(done))); } catch (e) {} }

  // ---- all the questions, from the list in the page ----
  // o: number in the default order, al: place in alphabetical order, chunk: name of the file its text and answer are in,
  // html: the question (once its file has arrived), el: its row (once it has been near the screen).
  var rows = [], byId = {}, chunks = {};
  (function () {
    var ids = LIST.ids.split(' '), i = 0;
    LIST.topics.forEach(function (topic, t) {
      for (var n = 0; n < topic[2]; n++, i++) {
        var r = {
          id: ids[i], o: i + 1, t: t, lv: +LIST.level[i], ln: +LIST.length[i], na: +LIST.nature[i], size: parseInt(LIST.size[i], 36),
          chunk: topic[0] + '-' + Math.floor(n / CHUNK), draft: LIST.drafts.indexOf(i) > -1
        };
        r.topic = topic[0]; r.level = LIST.levels[r.lv][0]; r.length = LIST.lengths[r.ln][0]; r.nature = LIST.natures[r.na][0];
        rows.push(r); byId[r.id] = r;
        (chunks[r.chunk] = chunks[r.chunk] || []).push(r);
      }
    });
    LIST.alpha.forEach(function (k, place) { rows[k].al = place; });
  })();
  var firstBody = table.tBodies[0];      // the rows that came with the page
  [].forEach.call(firstBody.rows, function (tr) { adopt(byId[tr.id.slice(2)], tr); });
  function adopt(r, tr) {
    r.el = tr;
    r.box = tr.querySelector('input[type=checkbox]');
    r.box.checked = !!done[r.id];
  }
  function makeRows(list) {              // builds the rows of these questions that do not exist yet
    list = list.filter(function (r) { return !r.el; });
    var tb = d.createElement('tbody');
    tb.innerHTML = list.map(function (r) {
      return rowHtml({ id: r.id, num: r.o, html: r.html, topic: LIST.topics[r.t][1], level: LIST.levels[r.lv].slice(1), length: LIST.lengths[r.ln].slice(1), nature: LIST.natures[r.na].slice(1) }, B);
    }).join('');
    [].slice.call(tb.rows).forEach(function (tr, i) { adopt(list[i], tr); });
  }

  // ---- state <-> URL ----
  // (Not form.elements[k]: form.elements.length is the number of fields, not the Length filter.)
  function field(k) { return form.elements.namedItem(k); }
  function defaults() { return { topic: '', level: '', length: '', nature: '', q: '', sort: 'num', dir: 'asc', hidedone: false }; }
  function fromUrl() {
    var p = new URLSearchParams(location.search), s = defaults();
    FILTERS.forEach(function (k) {
      var v = p.get(k) || '';
      if (v && field(k).querySelector('option[value="' + v.replace(/["\\]/g, '') + '"]')) s[k] = v;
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
    FILTERS.forEach(function (k) { state[k] = field(k).value; });
    state.q = form.elements.q.value;
    state.hidedone = form.elements.hidedone.checked;
  }
  function toForm() {
    FILTERS.forEach(function (k) { field(k).value = state[k]; });
    if (form.elements.q.value !== state.q) form.elements.q.value = state.q;
    form.elements.hidedone.checked = state.hidedone;
  }

  // ---- fetching: each file once, and again after a failure ----
  var files = {};
  function getFile(name, use) {          // use(content) runs once, before the promise resolves; resolves to true or false
    if (!files[name]) {
      files[name] = fetch(B + '/' + name + '?v=' + LIST.v, { priority: 'low' }).then(function (r) {
        if (!r.ok) throw new Error(r.status);
        return r.json();
      }).then(function (data) { use(data); return true; }).catch(function () { delete files[name]; return false; });
    }
    return files[name];
  }
  function getText(chunk) {
    return getFile('rows/' + chunk + '.json', function (all) {
      chunks[chunk].forEach(function (r) {
        // A question can be missing only if the site was updated while this page was open: show its id, linked to its page.
        r.html = all[r.id] || '<a href="' + B + '/q/' + r.id + '/">' + r.id.replace(/-/g, ' ') + '</a>';
      });
    });
  }
  var answers = {};
  function getAnswers(chunk) {
    return getFile('answers/' + chunk + '.json', function (all) { for (var id in all) answers[id] = all[id]; });
  }
  function hasText(r) { return !!(r.el || r.html); }
  function chunksOf(list, least) {       // the files these questions are in; least: only files with at least that many of them
    var n = {};
    list.forEach(function (r) { n[r.chunk] = (n[r.chunk] || 0) + 1; });
    return Object.keys(n).filter(function (c) { return n[c] >= (least || 1); });
  }

  // ---- groups of rows ----
  // Changes el without moving what the reader is looking at: if el is above the screen, scrolls by the difference.
  // (Browsers call this scroll anchoring; it is switched off for the table in the CSS, because Safari lacks it.)
  function still(el, change) {
    var before = el.getBoundingClientRect();
    change();
    if (before.bottom <= 1) window.scrollBy(0, el.getBoundingClientRect().height - before.height);
  }
  var view = rows, groups = [], expanded = false;
  function setGroups() {                 // cuts the current view into groups, each a <tbody>
    var frag = d.createDocumentFragment(), width = table.tHead.querySelector('th[data-k=question]').clientWidth - 8;
    groups.forEach(function (g) { nearby.unobserve(g.el); close.unobserve(g.el); g.near = false; });
    var old = [].slice.call(table.tBodies);
    groups = [];
    for (var i = 0; i < view.length; i += CHUNK) {
      var g = { rows: view.slice(i, i + CHUNK) };
      if (i === 0 && firstBody && g.rows.length === firstBody.rows.length && g.rows.every(function (r, k) { return r.el === firstBody.rows[k]; })) {
        g.el = firstBody; g.ready = true;  // the page has just opened: keep its rows where they are
      } else {
        g.el = d.createElement('tbody');
        // About 7 pixels a letter and 18 a line, plus the padding and the lines around a cell.
        var h = g.rows.reduce(function (sum, r) { return sum + Math.max(1, Math.ceil((r.size * 20 + 4) * 7 / width), LIST.topics[r.t][1].length > 21 ? 2 : 1) * 18 + 12; }, 0);
        g.what = 'questions ' + (i + 1) + ' to ' + (i + g.rows.length);
        g.el.innerHTML = '<tr class="wait"><td colspan="7" style="height:' + h + 'px">Loading ' + g.what + '...</td></tr>';
        frag.appendChild(g.el);
      }
      groups.push(g);
    }
    old.forEach(function (tb) { if (!groups[0] || tb !== groups[0].el) table.removeChild(tb); });
    firstBody = null;
    table.appendChild(frag);
    if (groups[0]) fill(groups[0]);
    groups.forEach(function (g) { nearby.observe(g.el); close.observe(g.el); });
  }
  function fill(g, then) {               // puts a group's rows in place, as soon as their text is here
    if (g.ready) { if (then) then(); return; }
    var missing = chunksOf(g.rows.filter(function (r) { return !hasText(r); }));
    if (missing.length) {
      Promise.all(missing.map(getText)).then(function (ok) {
        if (groups.indexOf(g) < 0) return;                       // filtered or sorted again in the meantime
        if (ok.every(Boolean)) fill(g, then); else failed(g);
      });
      return;
    }
    g.ready = true;
    makeRows(g.rows);
    still(g.el, function () {
      g.el.textContent = '';
      g.rows.forEach(function (r) { g.el.appendChild(r.el); });
    });
    if (g === groups[0]) measure();
    if (expanded) openGroup(g);
    if (then) then();
  }
  function failed(g) {
    var td = g.el.querySelector('.wait td');
    if (td) td.innerHTML = 'Could not load ' + g.what + '. Check your connection, then <a href="#" class="again">try again</a>.';
  }
  function retry() { groups.forEach(function (g) { if (g.near) fill(g); }); }
  window.addEventListener('online', retry);

  // Rows are built about two screens before they are reached. Answers are fetched only for a reader who stays near
  // them for a moment, so that scrolling quickly past hundreds of questions does not download all their answers.
  var saveData = navigator.connection && (navigator.connection.saveData || /2g/.test(navigator.connection.effectiveType));
  function watch(margin, seen) {
    if (!('IntersectionObserver' in window)) return { observe: function (el) { seen(group(el), true); }, unobserve: function () {} };
    return new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { var g = group(e.target); if (g) seen(g, e.isIntersecting); });
    }, { rootMargin: margin + 'px 0px' });
  }
  function group(el) { return groups.filter(function (g) { return g.el === el; })[0]; }
  var nearby = watch(1500, function (g, near) { g.near = near; if (near) fill(g); });
  var close = watch(500, function (g, near) {
    clearTimeout(g.timer);
    // A file of answers is worth fetching for a group with many of its questions. In a mixed view, where every
    // question is from another file, an answer is fetched when it is opened.
    if (near && !saveData) g.timer = setTimeout(function () { whenLoaded(function () { chunksOf(g.rows, 8).forEach(getAnswers); }); }, 300);
  });
  function whenLoaded(fn) { if (d.readyState === 'complete') fn(); else window.addEventListener('load', fn); }

  // The text of all the other questions, in the background, three files at a time. With Data Saver on or on a very slow
  // connection it is fetched only for the part of the list the reader comes to.
  whenLoaded(function () {
    if (saveData) return;
    var queue = Object.keys(chunks);
    function next() {
      var c = queue.shift();
      if (!c) return;
      if (chunks[c].every(hasText)) next(); else getText(c).then(next);
    }
    setTimeout(function () { next(); next(); next(); }, 200);
  });

  // ---- filter, sort, count ----
  var state = fromUrl();
  var index = null;                      // the search file, once it is here
  var note = d.getElementById('note');
  function getIndex() {
    getFile('search.json', function (x) { index = x; }).then(function (ok) {
      note.textContent = ok || !state.q ? '' : 'The search could not load. Check your connection, then type again.';
      if (ok && state.q) apply();
    });
  }
  function count() {
    d.getElementById('shown').textContent = view.length;
    d.getElementById('ndone').textContent = rows.filter(function (r) { return done[r.id]; }).length;
  }
  // Everything that is not at its default gets the class "set", which style.css colours yellow.
  function markSet() {
    FILTERS.concat('q', 'hidedone').forEach(function (k) { field(k).closest('label').classList.toggle('set', !!state[k]); });
  }
  function apply() {
    markSet();
    var found = state.q && index ? searchFind(index, state.q, rows.length) : null;
    if (state.q && !index) { note.textContent = 'Searching...'; getIndex(); } else note.textContent = '';
    var f = SORTS[state.sort], m = state.dir === 'desc' ? -1 : 1;
    var now = rows.filter(function (r, i) {
      return FILTERS.every(function (k) { return !state[k] || r[k] === state[k]; }) && (!found || found[i]) && !(state.hidedone && done[r.id]);
    });
    now.sort(function (a, b) { return (a[f] - b[f]) * m || a.o - b.o; });
    if (!groups.length || now.length !== view.length || now.some(function (r, i) { return r !== view[i]; })) {
      if (now.length !== view.length) expanded = false;
      view = now;
      setGroups();
    }
    [].forEach.call(table.tHead.querySelectorAll('th[data-k]'), function (th) {
      var on = th.getAttribute('data-k') === state.sort;
      th.setAttribute('aria-sort', on ? (state.dir === 'asc' ? 'ascending' : 'descending') : 'none');
      var shown = on && !(state.sort === 'num' && state.dir === 'asc'); // no arrow for the default order
      th.classList.toggle('set', shown);
      th.querySelector('span').textContent = shown ? (state.dir === 'asc' ? ' ▲' : ' ▼') : '';
    });
    count();
    retro.forEach(function (r) { r.sync(); });
    measure(); onScroll();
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
  form.elements.q.addEventListener('focus', getIndex);   // so that it is usually here by the first letter
  var hd = form.elements.hidedone;
  if (hd && !form.contains(hd)) hd.addEventListener('change', function () { fromForm(); apply(); });

  // ---- "Go to #": jump to a question by its number. Digits only; Go stays greyed out until the number exists. ----
  function target(box) { return (/^\d+$/.test(box.value) && rows[parseInt(box.value, 10) - 1]) || null; }
  function goTo(box) {
    var r = target(box);
    if (!r) return;
    if (location.hash === '#q-' + r.id) openHash(); else location.hash = 'q-' + r.id;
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
    var r = view[20];
    threshold = r && r.el && table.contains(r.el) ? r.el.getBoundingClientRect().top + window.scrollY : Infinity;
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

  function rowOf(el) { var tr = el.closest('tr'); return tr && byId[tr.id.slice(2)]; }
  table.addEventListener('change', function (e) {
    var r = e.target.type === 'checkbox' && rowOf(e.target);
    if (!r) return;
    if (e.target.checked) done[r.id] = 1; else delete done[r.id];
    saveDone();
    if (state.hidedone && done[r.id]) {  // takes out just this row, so the rest of the list stays where it is
      r.el.parentNode.removeChild(r.el);
      view = view.filter(function (x) { return x !== r; });
      groups.forEach(function (g) { g.rows = g.rows.filter(function (x) { return x !== r; }); });
      measure();
    }
    count();
  });
  table.addEventListener('click', function (e) {
    if (e.target.className === 'again') { e.preventDefault(); retry(); }
  });

  // ---- answers ----
  function setAnswer(r, html) {
    r.answered = true;
    still(r.el, function () { r.el.querySelector('.ans').innerHTML = html; });
  }
  function loadAnswer(r, then) {
    if (!r.answered && answers[r.id]) setAnswer(r, answers[r.id]);
    if (r.answered) { if (then) then(); return; }
    if (r.asking) { if (then) r.asking.push(then); return; }
    var waiting = r.asking = then ? [then] : [];   // if this fails, the row keeps its link to the question's own page
    fetch(B + '/a/' + r.id + '.html?v=' + LIST.v).then(function (x) { return x.ok ? x.text() : null; }).catch(function () { return null; }).then(function (html) {
      r.asking = null;
      if (html && !r.answered) setAnswer(r, html);
      waiting.forEach(function (fn) { fn(); });
    });
  }
  function setOpen(r, open) {
    if (open) loadAnswer(r);
    r.el.querySelector('details').open = open;
  }

  // "Expand all" opens every question in the view. In a long view the questions open as the reader reaches them:
  // hundreds of open answers at once would be more than a phone can hold.
  function openGroup(g) {
    Promise.all(chunksOf(g.rows, 8).map(getAnswers)).then(function () {
      if (!expanded || !g.ready) return;
      still(g.el, function () { g.rows.forEach(function (r) { setOpen(r, true); }); });
    });
  }
  d.getElementById('expand').addEventListener('click', function (e) {
    e.preventDefault();
    expanded = true;
    groups.forEach(function (g) {
      if (g.ready) openGroup(g); else if (g.near || view.length <= 5 * CHUNK) fill(g);
    });
  });
  d.getElementById('collapse').addEventListener('click', function (e) {
    e.preventDefault();
    expanded = false;
    view.forEach(function (r) { if (r.el) setOpen(r, false); });
  });
  d.getElementById('reset').addEventListener('click', function () { state = defaults(); toForm(); apply(); });

  // The browser's own "Find in page" and printing see only rows that are in the page, so put them all in first
  // (every row whose text has arrived, which is all of them a few seconds after the page opens).
  function fillAll() { groups.forEach(function (g) { fill(g); }); }
  d.addEventListener('keydown', function (e) { if ((e.ctrlKey || e.metaKey) && !e.altKey && /^[fp]$/i.test(e.key)) fillAll(); });
  window.addEventListener('beforeprint', fillAll);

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

  function groupOf(r) { return groups.filter(function (g) { return g.rows.indexOf(r) > -1; })[0]; }

  // ---- reload and Back: return to the same question ----
  // The browser remembers a distance in pixels, but the rows above have only about their right height until they are
  // filled in. So the page remembers which question was at the top of the screen.
  window.addEventListener('pagehide', function () {
    var top = function (el) { return el.getBoundingClientRect(); };
    var g = groups.filter(function (x) { return x.ready && top(x.el).bottom > 0; })[0];
    var r = g && g.rows.filter(function (x) { return top(x.el).bottom > 0; })[0];
    try { sessionStorage.setItem('mlqs-at', JSON.stringify(r ? [location.href, r.id, top(r.el).top] : [])); } catch (e) {}
  });
  function comeBack() {
    var at = [], how = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
    try { at = JSON.parse(sessionStorage.getItem('mlqs-at')) || []; } catch (e) {}
    if (!how || !/reload|back_forward/.test(how.type) || at[0] !== location.href || location.hash.indexOf('#q-') === 0) return;
    var r = byId[at[1]], g = r && groupOf(r);
    if (!g) return;
    history.scrollRestoration = 'manual';
    whenLoaded(function () { setTimeout(function () { history.scrollRestoration = 'auto'; }, 0); });
    if (!g.ready) g.el.scrollIntoView();
    fill(g, function () { window.scrollBy(0, r.el.getBoundingClientRect().top - at[2]); });
  }

  // ---- single-page navigation: /#q-<id> opens and scrolls to that question ----
  var REDIRECTS = /*REDIRECTS*/{}; // retired id -> new id, from data/redirects.json (filled in at build time)
  function openHash() {
    if (location.hash.indexOf('#q-') !== 0) return;
    var id = location.hash.slice(3), moved = REDIRECTS[id];
    if (moved) { try { history.replaceState(null, '', '#q-' + moved); } catch (x) { location.hash = 'q-' + moved; return; } }
    var r = byId[moved || id];
    if (!r) return;
    if (view.indexOf(r) < 0) { state = defaults(); toForm(); apply(); }   // make sure it is in the list
    var g = groupOf(r);
    var here = function () { if (location.hash === '#q-' + r.id) r.el.scrollIntoView(); };
    if (!g.ready) g.el.scrollIntoView();
    fill(g, function () {
      setOpen(r, true);
      here();
      loadAnswer(r, here);
    });
  }
  window.addEventListener('hashchange', openHash);

  // Opening a question loads its answer. It does not change the address bar (otherwise a refresh
  // would reopen it); links come from the "#" number and "Link to this question". Closing the
  // question that a shared link opened clears that link, so a refresh doesn't reopen it.
  table.addEventListener('toggle', function (e) {
    var r = e.target.tagName === 'DETAILS' && rowOf(e.target);
    if (!r) return;
    if (e.target.open) { loadAnswer(r); return; }
    if (location.hash === '#q-' + r.id) {
      try { history.replaceState(null, '', location.pathname + location.search); } catch (x) {}
    }
  }, true);

  // A random question from the current view (filters and "Hide done" apply; the whole list if nothing
  // is visible). It works like a shuffled deck: no question comes up again until every question in the
  // view has had its turn. The deck is shared with /random/ through sessionStorage.
  var rnd = d.getElementById('random'), lastRandom = null;
  if (rnd) rnd.addEventListener('click', function (e) {
    var answered = function (r) { return !r.draft; };
    var pool = view.filter(answered);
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
    if (lastRandom && lastRandom !== r) { if (lastRandom.el) setOpen(lastRandom, false); }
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
  comeBack();
  openHash();
})();
