// Text with $inline$ and $$display$$ LaTeX -> HTML (rendered by KaTeX at build time, so no JS is needed in the browser).
// Write \$ for a literal dollar sign, `code` for commands, file names and other code,
// and *word* for emphasis.
const katex = require('katex');

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

const CODE = /`([^`]+)`/g;
// *word* or *a few words* for emphasis: only next to spaces and punctuation, so a lone * (as in Q* or 3 * 4) is left alone.
const EMPH = /(^|[\s(])\*([A-Za-z][^*`\n]{0,80}?)\*(?=[\s.,;:!?)’'-]|$)/g;
// Plain text to HTML: `code` and *emphasis*; nothing inside code is touched.
function textHtml(s) {
  return esc(s).split(/(`[^`]+`)/).map((p) => (/^`[^`]+`$/.test(p) ? `<code>${p.slice(1, -1)}</code>` : p.replace(EMPH, '$1<i>$2</i>'))).join('');
}

// Split into [{type:'text'|'inline'|'display', value}]
function tokenize(src) {
  const out = [];
  let buf = '';
  let i = 0;
  const s = String(src == null ? '' : src);
  while (i < s.length) {
    if (s[i] === '\\' && s[i + 1] === '$') { buf += '$'; i += 2; continue; }
    if (s[i] === '$') {
      const display = s[i + 1] === '$';
      const open = display ? 2 : 1;
      const close = findClose(s, i + open, display);
      if (close > -1) {
        if (buf) { out.push({ type: 'text', value: buf }); buf = ''; }
        out.push({ type: display ? 'display' : 'inline', value: s.slice(i + open, close) });
        i = close + open;
        continue;
      }
    }
    buf += s[i];
    i++;
  }
  if (buf) out.push({ type: 'text', value: buf });
  return out;
}

function findClose(s, from, display) {
  for (let j = from; j < s.length; j++) {
    if (s[j] === '\\') { j++; continue; }
    if (s[j] === '$') {
      if (!display) return j;
      if (s[j + 1] === '$') return j;
    }
  }
  return -1;
}

// Returns HTML with maths as MathML, which every modern browser draws natively, so the site ships no
// maths JavaScript, CSS or fonts. errors[] collects KaTeX parse problems (used by the validator).
function renderMath(src, errors) {
  return tokenize(src).map((t) => {
    if (t.type === 'text') return textHtml(t.value);
    try {
      const html = katex.renderToString(t.value, { displayMode: t.type === 'display', throwOnError: true, output: 'mathml', strict: 'ignore' });
      // Drop the TeX source annotation (saves bytes) and KaTeX's wrapper spans.
      const m = html.match(/<math[\s\S]*<\/math>/);
      const math = (m ? m[0] : html).replace(/<annotation[\s\S]*?<\/annotation>/, '').replace(/<\/?semantics>/g, '').replace(' xmlns="http://www.w3.org/1998/Math/MathML"', '');
      return t.type === 'display' ? `<span class="mathd">${math}</span>` : math;
    } catch (e) {
      if (errors) errors.push(`${e.message} in "${t.value}"`);
      return `<code>${esc(t.value)}</code>`;
    }
  }).join('');
}

function hasMath(src) {
  return tokenize(src).some((t) => t.type !== 'text');
}

// Rough plain-text version of LaTeX for <title>, meta descriptions and search.
const SYMBOLS = {
  alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', varepsilon: 'ε', theta: 'θ', lambda: 'λ', mu: 'μ',
  sigma: 'σ', tau: 'τ', pi: 'π', rho: 'ρ', phi: 'φ', psi: 'ψ', omega: 'ω', eta: 'η', kappa: 'κ', nabla: '∇', partial: '∂',
  Sigma: 'Σ', Delta: 'Δ', Theta: 'Θ', Lambda: 'Λ', Omega: 'Ω', Phi: 'Φ',
  sum: 'Σ', prod: 'Π', int: '∫', infty: '∞', le: '≤', leq: '≤', ge: '≥', geq: '≥', neq: '≠', ne: '≠', approx: '≈',
  in: '∈', to: '→', rightarrow: '→', cdot: '·', times: '×', top: 'ᵀ', lVert: '‖', rVert: '‖', Vert: '‖', mid: '|',
  propto: '∝', sim: '~', ell: 'ℓ', ldots: '…', cdots: '…', quad: ' ', qquad: ' ', nu: 'ν', xi: 'ξ', zeta: 'ζ', chi: 'χ', varphi: 'φ', emptyset: '∅', cap: '∩', cup: '∪', forall: '∀', exists: '∃', sqrt: '√',
};
function texToText(tex) {
  let s = tex;
  for (let k = 0; k < 3; k++) s = s.replace(/\\[dt]?frac\{([^{}]*)\}\{([^{}]*)\}/g, '$1/$2');
  s = s.replace(/\\(mathbb|mathrm|mathcal|operatorname|text|mathbf|boldsymbol)\{([^{}]*)\}/g, '$2');
  s = s.replace(/\\(left|right|big|Big|bigg|Bigg|displaystyle|hat|bar|tilde|underbrace|overbrace)\b/g, '');
  s = s.replace(/\\([a-zA-Z]+)/g, (m, name) => (SYMBOLS[name] != null ? SYMBOLS[name] : name));
  s = s.replace(/\\[,;:! ]/g, ' ').replace(/[{}]/g, '').replace(/\^ᵀ/g, 'ᵀ');
  return s.replace(/\s+/g, ' ').trim();
}

function plain(src) {
  return tokenize(src).map((t) => (t.type === 'text' ? t.value.replace(CODE, '$1').replace(EMPH, '$1$2') : texToText(t.value))).join('').replace(/\s+/g, ' ').trim();
}

module.exports = { esc, renderMath, hasMath, plain };
