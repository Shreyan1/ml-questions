// Code that runs both in the build and in the page, so the two can never drift apart. The build copies the source of
// these functions into src/static/app.js, so each one may use only its arguments and the others in this file.

// One row of the question table. r = { id, num, html, topic, level, length, nature }, all of it ready-made HTML;
// level, length and nature are [code, name]. base is the site path prefix.
function rowHtml(r, base) {
  var c = function (x) { return '<td class="c">' + (x[0] === x[1] ? x[0] : '<abbr title="' + x[1] + '">' + x[0] + '</abbr>') + '</td>'; };
  return '<tr id="q-' + r.id + '"><td class="x js"><input type="checkbox" aria-label="Mark as done"></td>' +
    '<td class="n"><a href="#q-' + r.id + '">' + r.num + '</a></td>' +
    '<td class="q"><details><summary>' + r.html + '</summary>' +
    '<blockquote class="ans"><p><a href="' + base + '/q/' + r.id + '/">Read the answer</a></p></blockquote></details></td>' +
    '<td class="t">' + r.topic + '</td>' + c(r.level) + c(r.length) + c(r.nature) + '</tr>';
}

// The words of a text or of a search: lower case, split at spaces and slashes, without the punctuation around them.
// All kinds of dashes and apostrophes count as the ones on a keyboard, so "bias-variance" finds "bias–variance".
function searchWords(s) {
  return s.toLowerCase().replace(/[\u2010-\u2015\u2212]/g, '-').replace(/\u2019/g, "'").split(/[\s/]+/).map(function (w) { return w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}+#]+$/gu, ''); }).filter(Boolean);
}

// The search file: every word used in the bank, and for each word the questions it is in. texts[i] belongs to question i.
// { words: 'a b c', lists: 'one line per word' }; a line holds the gaps between question numbers in base 36, and a gap
// of 1 is left empty.
function searchIndex(texts) {
  var lists = new Map();
  texts.forEach(function (t, i) {
    new Set(searchWords(t)).forEach(function (w) { if (!lists.has(w)) lists.set(w, []); lists.get(w).push(i); });
  });
  var words = Array.from(lists.keys()).sort();
  return {
    words: words.join(' '),
    lists: words.map(function (w) {
      var last = -1;
      return lists.get(w).map(function (i) { var gap = i - last; last = i; return gap === 1 ? '' : gap.toString(36); }).join(' ');
    }).join('\n'),
  };
}

// Which of the n questions contain every word of the search, also as part of a longer word ("boost" finds "xgboost").
// Returns an array of 0 and 1, or null when there is nothing to search for.
function searchFind(index, search, n) {
  if (!index.w) { index.w = index.words.split(' '); index.l = index.lists.split('\n'); index.seen = {}; }
  var all = null;
  searchWords(search).forEach(function (word) {
    var hit = index.seen[word];
    if (!hit) {
      hit = index.seen[word] = new Uint8Array(n);
      index.w.forEach(function (w, k) {
        if (w.indexOf(word) < 0) return;
        var i = -1;
        index.l[k].split(' ').forEach(function (gap) { i += gap ? parseInt(gap, 36) : 1; hit[i] = 1; });
      });
    }
    all = all ? all.map(function (x, i) { return x & hit[i]; }) : hit;
  });
  return all;
}

module.exports = { rowHtml, searchWords, searchIndex, searchFind };
