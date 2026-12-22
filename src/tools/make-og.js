#!/usr/bin/env node
// Makes the share-card image (src/static/img/og-image.png, 1200 × 630): a real screenshot of the home page,
// shown in a 1990s Netscape window on the teal Windows 95 desktop, with the site's address in the Location bar.
// Run it after `npm run build` whenever the top of the page changes (for example, new topic counts):
//   npm run build && npm run make-og
// Needs Google Chrome (or set CHROME=/path/to/chrome) and ImageMagick 7 (`magick`). The site build does not.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn, execFileSync } = require('child_process');

const ROOT = path.join(__dirname, '..', '..');
const DIST = path.join(ROOT, 'dist');
const OUT = path.join(ROOT, 'src', 'static', 'img', 'og-image.png');
const cfg = require(path.join(ROOT, 'site.config.json'));
const BASE = new URL(cfg.baseUrl).pathname.replace(/\/+$/, '');
const ADDRESS = cfg.baseUrl.replace(/\/?$/, '/');
const PORT = 8790;

const CHROME = process.env.CHROME || [
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
].find((p) => fs.existsSync(p));
const FONTS = ['/System/Library/Fonts/Supplemental', '/usr/share/fonts/truetype/msttcorefonts'].find((d) => fs.existsSync(path.join(d, 'Tahoma.ttf')));

// How much of the page to show, in CSS pixels from the top: the header, the file for AI assistants, the topics and the
// promo box, ending just below the grey rule before "Questions". Adjust if the top of the page changes height.
const SHOW_HEIGHT = 540;

function fail(msg) { console.error(`make-og: ${msg}`); process.exit(1); }
if (!fs.existsSync(path.join(DIST, 'index.html'))) fail('run `npm run build` first.');
if (!CHROME) fail('Google Chrome not found; set CHROME=/path/to/chrome.');
if (!FONTS) fail('Tahoma.ttf not found (it ships with macOS; on Linux install ttf-mscorefonts).');
try { execFileSync('magick', ['-version'], { stdio: 'ignore' }); } catch (e) { fail('ImageMagick 7 (`magick`) not found.'); }

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mlqs-og-'));
const t = (f) => path.join(tmp, f);
const magick = (...args) => execFileSync('magick', args.flat(), { stdio: 'inherit' });

const server = spawn(process.execPath, [path.join(ROOT, 'src', 'serve.js')], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
const helper = path.join(DIST, 'og-shot.html');
try {
  execFileSync('sleep', ['1']);
  // The page shows a "not for phones" notice to small or touch screens, and headless Chrome looks like one.
  // This helper marks the notice as seen for the session, then opens the home page.
  fs.writeFileSync(helper, `<!doctype html><script>sessionStorage.setItem('pcnote','1');location.replace('${BASE}/')</script>`);
  execFileSync(CHROME, ['--headless=new', '--disable-gpu', '--hide-scrollbars', `--user-data-dir=${t('profile')}`,
    '--window-size=1200,900', '--force-device-scale-factor=2', '--virtual-time-budget=4000',
    `--screenshot=${t('page.png')}`, `http://localhost:${PORT}${BASE}/og-shot.html`], { stdio: 'ignore' });
} finally {
  fs.rmSync(helper, { force: true });
  server.kill();
}

// ---- layout ----
const F = (name) => path.join(FONTS, name);
const X = 40, Y = 27, W = 1120, H = 576;          // the window on the 1200 × 630 desktop
const TITLE = { top: Y + 4, height: 30 };
const LOC = { top: Y + 40 };
const CONTENT = { left: X + 8, top: LOC.top + 32, width: W - 16, bottom: Y + H - 6 };
const contentHeight = CONTENT.bottom - CONTENT.top;

// The whole 1200 px wide page (2400 in the 2× capture), scaled to the window width.
magick(t('page.png'), '-crop', `2400x${SHOW_HEIGHT * 2}+0+0`, '+repage', '-filter', 'Lanczos', '-resize', `${CONTENT.width}x`,
  '-background', 'white', '-gravity', 'north', '-extent', `${CONTENT.width}x${contentHeight}`, t('content.png'));

// A Windows 95 raised button for the title bar.
const button = (file, ...draw) => magick('-size', '24x22', 'xc:#c0c0c0', '-fill', 'white', '-draw', 'line 0,0 22,0', '-draw', 'line 0,0 0,20',
  '-fill', '#808080', '-draw', 'line 1,20 22,20', '-draw', 'line 22,1 22,20', '-fill', 'black', '-draw', 'line 0,21 23,21', '-draw', 'line 23,0 23,21', ...draw, file);
button(t('min.png'), '-fill', 'black', '-draw', 'rectangle 6,14 14,15');
button(t('max.png'), '-fill', 'none', '-stroke', 'black', '-draw', 'rectangle 5,4 16,15', '-draw', 'line 5,5 16,5');
button(t('close.png'), '-fill', 'black', '-font', F('Tahoma Bold.ttf'), '-pointsize', '17', '-annotate', '+6+17', 'x');

const line = (x1, y1, x2, y2) => ['-draw', `line ${x1},${y1} ${x2},${y2}`];
magick('-size', '1200x630', 'xc:#008080',
  // window frame with a raised bevel
  '-fill', '#c0c0c0', '-draw', `rectangle ${X},${Y} ${X + W - 1},${Y + H - 1}`,
  '-fill', '#dfdfdf', line(X, Y, X + W - 2, Y), line(X, Y, X, Y + H - 2),
  '-fill', 'white', line(X + 1, Y + 1, X + W - 3, Y + 1), line(X + 1, Y + 1, X + 1, Y + H - 3),
  '-fill', '#808080', line(X + 1, Y + H - 2, X + W - 2, Y + H - 2), line(X + W - 2, Y + 1, X + W - 2, Y + H - 2),
  '-fill', 'black', line(X, Y + H - 1, X + W - 1, Y + H - 1), line(X + W - 1, Y, X + W - 1, Y + H - 1),
  // title bar
  '-fill', '#000080', '-draw', `rectangle ${X + 4},${TITLE.top} ${X + W - 5},${TITLE.top + TITLE.height - 1}`,
  '-font', F('Tahoma Bold.ttf'), '-pointsize', '17', '-fill', 'white', '-annotate', `+${X + 34}+${TITLE.top + 21}`, `${cfg.title} - Netscape`,
  path.join(ROOT, 'src', 'static', 'img', 'favicon.ico[0]'), '-geometry', `+${X + 11}+${TITLE.top + 7}`, '-composite',
  t('min.png'), '-geometry', `+${X + W - 88}+${TITLE.top + 4}`, '-composite',
  t('max.png'), '-geometry', `+${X + W - 62}+${TITLE.top + 4}`, '-composite',
  t('close.png'), '-geometry', `+${X + W - 32}+${TITLE.top + 4}`, '-composite',
  // Location bar with a sunken address field
  '-font', F('Tahoma.ttf'), '-pointsize', '15', '-fill', 'black', '-annotate', `+${X + 10}+${LOC.top + 19}`, 'Location:',
  '-fill', 'white', '-draw', `rectangle ${X + 84},${LOC.top + 2} ${X + W - 12},${LOC.top + 25}`,
  '-fill', '#808080', line(X + 84, LOC.top + 2, X + W - 12, LOC.top + 2), line(X + 84, LOC.top + 2, X + 84, LOC.top + 25),
  '-fill', 'black', '-annotate', `+${X + 92}+${LOC.top + 19}`, ADDRESS,
  // the page, in a sunken frame
  '-fill', '#808080', line(CONTENT.left - 2, CONTENT.top - 2, CONTENT.left + CONTENT.width, CONTENT.top - 2),
  line(CONTENT.left - 2, CONTENT.top - 2, CONTENT.left - 2, CONTENT.bottom),
  t('content.png'), '-geometry', `+${CONTENT.left}+${CONTENT.top}`, '-composite',
  '-depth', '8', '-strip', OUT);

fs.rmSync(tmp, { recursive: true, force: true });
console.log(`wrote src/static/img/og-image.png (${(fs.statSync(OUT).size / 1024).toFixed(0)} KB)`);
