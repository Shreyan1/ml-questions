#!/usr/bin/env node
// Tiny local static server for dist/ (mimics GitHub Pages: /path/ -> /path/index.html, 404.html fallback).
// Usage: npm run serve   (PORT=8080 by default)
const http = require('http');
const fs = require('fs');
const path = require('path');

const DIST = path.join(__dirname, '..', 'dist');
const PORT = Number(process.env.PORT) || 8080;
// On a GitHub project page the site lives under a path such as /ml-questions; serve it there too.
const BASE = new URL(require('../site.config.json').baseUrl).pathname.replace(/\/+$/, '');
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.xml': 'application/xml',
  '.txt': 'text/plain; charset=utf-8', '.woff2': 'font/woff2', '.json': 'application/json',
  '.png': 'image/png', '.gif': 'image/gif', '.ico': 'image/x-icon' };

http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (BASE && (p === '/' || p === BASE)) { res.writeHead(302, { Location: BASE + '/' }); return res.end(); }
  if (BASE && p.startsWith(BASE + '/')) p = p.slice(BASE.length);
  let file = path.join(DIST, path.normalize(p).replace(/^(\.\.[/\\])+/, ''));
  if (!file.startsWith(DIST)) file = DIST;
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) {
    if (!p.endsWith('/')) { res.writeHead(301, { Location: p + '/' }); return res.end(); }
    file = path.join(file, 'index.html');
  }
  let status = 200;
  if (!fs.existsSync(file)) { status = 404; file = path.join(DIST, '404.html'); }
  res.writeHead(status, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
  // A rebuild can delete files mid-request; answer with an error instead of crashing.
  fs.createReadStream(file).on('error', () => { if (!res.headersSent) res.writeHead(503); res.end('Rebuilding, refresh in a moment.'); }).pipe(res);
}).listen(PORT, () => console.log(`Serving dist/ at http://localhost:${PORT}${BASE}/  (Ctrl+C to stop)`));
