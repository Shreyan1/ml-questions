# Core Machine Learning Questions

A one-page question bank of core ML questions, each with the best way to answer it and links to the best free reading.
It deliberately looks like a late-1990s web page as Netscape showed it on Windows: Times New Roman, blue underlined
links, bevelled tables, Windows 95-style dropdowns, a tumbling clip-art dice and an old-style promo box.

Live at **https://mlqs.shreyanbasuray.com**

- **One page.** `index.html` holds everything: sorting, filters, search, expandable answers, "mark as done", a random
  question, and previous/next within each topic. Its CSS and JS are inline, and it has no framework or runtime dependencies.
- **One data file.** Everything comes from `data/questions.json` (or `data/questions.csv`). Edit it, push, and the site rebuilds.
  No code changes are needed.
- **Works without JavaScript.** All questions and answers are plain HTML. JavaScript only adds sort, filter, search and URL state.
- **Share pages.** Every question also gets `/q/<id>/`, a small static page with its own title, description and
  Open Graph tags, so links shared on X get a proper card.

---

## Run it locally

You need Node.js 18 or newer.

```bash
npm install
```

```bash
npm run dev
```

Open http://localhost:8080. After editing data, stop the server (Ctrl+C) and run `npm run dev` again.

| Command | What it does |
|---|---|
| `npm run validate` | Checks the data: unique ids, allowed values, required fields, valid URLs, LaTeX, and warns on questions with no links |
| `npm run build` | Validates, then builds the site into `dist/` (stops on any error) |
| `npm run serve` | Serves `dist/` at http://localhost:8080 |
| `npm run dev` | Build + serve |
| `npm run check-links` | Optional: visits every reading link and reports broken ones (needs internet) |
| `npm run export-csv` | Prints the data as CSV (`npm run export-csv > data/questions.csv` to switch to CSV) |
| `npm run make-gifs` | Redraws the dice and arrow GIFs in `src/static/img/` (only if you change their pixel art) |

---

## Add a question

Open `data/questions.json`. It is a list of questions; copy an existing entry, paste it after another one (mind the commas),
and edit it:

```json
{
  "id": "svm-margin-derivation",
  "topic": "Supervised learning",
  "subtopic": "Support vector machines",
  "question": "How do you derive the hard-margin SVM objective, and why is the margin $\\frac{2}{\\lVert w \\rVert}$?",
  "level": "Intermediate",
  "length": "Long",
  "nature": "Mathematical",
  "status": "done",
  "approach": {
    "asked": "What the question is really testing.",
    "key_idea": "The one idea the answer hangs on.",
    "steps": ["First step.", "Second step.", "Third step."],
    "pitfalls": ["A common mistake.", "Another one."],
    "answer_length_hint": "A 5–10 minute whiteboard derivation."
  },
  "links": [
    { "title": "Stanford CS229 Lecture Notes", "url": "https://cs229.stanford.edu/main_notes.pdf", "note": "SVM chapter." }
  ]
}
```

Then run `npm run validate`. It tells you exactly what is wrong and where.

| Field | Rules |
|---|---|
| `id` | Lowercase letters, digits and hyphens. Unique. **Never change it once published**: it is the question's URL. |
| `topic` | Must be one of the topics in `site.config.json`. |
| `subtopic` | Free text. Shown on share pages and included in search. |
| `question` | Free text with optional LaTeX. |
| `level` | Difficulty: `Beginner` (L1), `Elementary` (L2), `Intermediate` (L3), `Advanced` (L4), `Expert` (L5) |
| `length` | `One-liner`, `Short`, `Medium`, `Long` (shown as full words) |
| `nature` | `Theoretical` (Th), `Mathematical` (Mat), `Both` (Th+Mat) |
| `status` | `draft` (question shown, answer says "coming soon"), `sample` (an example entry, marked "(Sample)"), `done` |
| `approach` | Required for `sample` and `done`. `steps` must be a non-empty list; `pitfalls` may be empty. Optional for `draft`. |
| `links` | 1–3 best free resources. `note` is optional. A `done` question with no links gives a warning. |

**Order.** Questions are listed by topic, in the order of the `topics` list in `site.config.json`; within a topic, in the
order they appear in the file. The `#` numbers follow that order. To add a topic, add it to that list.

**Writing style.** Write for a student who may be missing prerequisites: short sentences, explain every symbol the
first time it appears, and say *why* each step is done. Use Indian English (British spelling: -ise, colour, centre,
modelling, maths), sentence case (capitalise only the first word and names), questions ending in "?", and a full
stop at the end of every step and pitfall.

**Math.** Use `$...$` for inline math and `$$...$$` for display math. In JSON, every backslash is written twice:
`\frac` becomes `"\\frac"`. Write `\\$` for a literal dollar sign. LaTeX mistakes show up as warnings in `npm run validate`.

**What's in the file now.** 152 questions: 132 `done`, 18 `sample` (the original examples, marked "(Sample)" on the
page) and 2 `draft` (`data-leakage`, `bagging-vs-boosting`, waiting for answers). The `done` questions were written by
AI agents, checked by a second, independent model (Gemini via `agy`) and by a reading scout who checked each answer
against its sources; every error they found was fixed. Still, read them before you rely on them, and edit freely.

### Prefer a spreadsheet? Use CSV instead

Run `npm run export-csv > data/questions.csv`, then **delete `data/questions.json`**. The build refuses to run if both
exist, so you never edit the wrong one. In the CSV, `approach_steps` and `approach_pitfalls` hold one item per line
inside the cell (Alt+Enter in Excel, Ctrl+Enter in Google Sheets). Links go in `link1_title`, `link1_url`, `link1_note`, up to `link3_*`.

---

## Settings: `site.config.json`

| Key | Meaning |
|---|---|
| `title`, `description`, `author`, `authorUrl` | Header text and meta tags |
| `x` | Your X handle and profile URL (header, footer, "Follow" link, X card tags) |
| `promo` | The promo box beside the topics: `enabled`, `url`, `badge` (starburst text), `kicker`, `title`, `byline`, `text`, `extra`, `cta`. Set `"enabled": false` to hide it |
| `baseUrl` | `https://mlqs.shreyanbasuray.com`, used for canonical links, Open Graph tags and the sitemap |
| `sharePages` | `true` builds `/q/<id>/` share pages; `false` makes the site truly one file |
| `topics` | The allowed topics, in display order (sentence case) |
| `analytics` | Off by default. For Cloudflare Web Analytics set `"provider": "cloudflare"` and `"cloudflareToken"`; for Plausible set `"provider": "plausible"` and `"plausibleDomain": "mlqs.shreyanbasuray.com"` |

---

## How it stays fast

- **Single page.** `index.html` includes its own CSS and JS (about 10 KB) plus KaTeX's CSS (22 KB). The questions are the rest.
- **Math.** KaTeX is self-hosted in `dist/assets/` (no CDN). On the main page, math is stored as TeX and rendered in the
  browser: question titles render on load, and each answer renders the first time you open it. This keeps the page light
  even with 1,000 questions. Without JavaScript, the main page shows the TeX source, while share pages are
  pre-rendered at build time and show formulas with no JavaScript at all.
- **Caching.** KaTeX files are versioned and cached for a year (`dist/_headers`).
- **Speed.** A 1,000-question build takes under a second.

---

## Deploy: Cloudflare Pages + mlqs.shreyanbasuray.com

The plan: code lives in a GitHub repo; Cloudflare Pages rebuilds the site on every push to `main`; GoDaddy (where
shreyanbasuray.com's DNS is) gets one new `CNAME` record. **Nothing else in your DNS changes.** Your main site
(the four GitHub Pages `A` records on `@`) and `machine-unlearning` (CNAME → `shreyan1.github.io`) are not touched.

### 1. Put the code on GitHub

Create an **empty** repository on GitHub (no README), e.g. `ml-questions`. Then, in this folder:

```bash
git init -b main
```

```bash
git add -A && git commit -m "Initial site"
```

```bash
git remote add origin https://github.com/<your-username>/ml-questions.git
```

```bash
git push -u origin main
```

### 2. Create the Cloudflare Pages project

1. Log in at https://dash.cloudflare.com (a free account is enough; your domain does **not** need to move to Cloudflare).
2. Go to **Workers & Pages → Create → Pages → Connect to Git** (wording may read "Import an existing Git repository").
3. Authorize GitHub and pick the `ml-questions` repository.
4. Settings:
   - **Project name:** `mlqs` (this gives `mlqs.pages.dev`; if taken, Cloudflare picks a variant, so use whatever it shows)
   - **Production branch:** `main`
   - **Framework preset:** `None`
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
   - **Environment variable (optional):** `NODE_VERSION` = `20` (the repo's `.nvmrc` already asks for Node 20)
5. Click **Save and Deploy**. When it finishes, open the `https://<project>.pages.dev` URL it shows and check the site.

From now on, every push to `main` rebuilds and deploys automatically (about a minute). If the data has an error, the build
fails and the previous version stays live. The build log shows the validator's message.

### 3. Attach mlqs.shreyanbasuray.com

Do these in this order: Cloudflare first, then GoDaddy. A CNAME pointing at Pages before the domain is added to the
project gives a 522 error.

**In Cloudflare:**

1. Open the Pages project → **Custom domains** → **Set up a custom domain**.
2. Enter `mlqs.shreyanbasuray.com` → **Continue**.
3. Because the DNS is not on Cloudflare, it asks you to add a CNAME record yourself. Leave the page open.

**In GoDaddy:**

1. Go to https://dcc.godaddy.com/domains → click **shreyanbasuray.com** → the **DNS** tab (DNS Records).
2. Click **Add New Record** and enter:

   | Type | Name | Value | TTL |
   |---|---|---|---|
   | `CNAME` | `mlqs` | `<project>.pages.dev` (e.g. `mlqs.pages.dev`) | 1 Hour (default) |

3. Save. Do **not** edit or delete any other record.

**Back in Cloudflare:** click **Check DNS records** (or **Activate domain**). The status moves from *Verifying* to
*Active*, usually within 5–30 minutes. GoDaddy changes can occasionally take a few hours.

### 4. Check that HTTPS is issued

Cloudflare issues the certificate automatically once the CNAME is found. Your domain has no CAA records, so nothing blocks it.

```bash
dig +short CNAME mlqs.shreyanbasuray.com
```

This should print `<project>.pages.dev.`

```bash
curl -sI https://mlqs.shreyanbasuray.com | head -1
```

This should print `HTTP/2 200`. If you get a certificate error, the certificate is still being issued: wait 15 minutes and retry.
In the dashboard, **Custom domains** should show `mlqs.shreyanbasuray.com` as **Active** with SSL enabled.
Finally, open the site in a browser and check for the padlock.

Also check that the other sites still load:

```bash
curl -sI https://shreyanbasuray.com | head -1
```

```bash
curl -sI https://machine-unlearning.shreyanbasuray.com | head -1
```

---

## After deploying: checklist

Open https://mlqs.shreyanbasuray.com and check:

- [ ] **Header:** the title, description, "by Shreyan Basu Ray" (links to shreyanbasuray.com) and "Last updated" with today's date.
- [ ] **Sort:** click **Level** and the rows go L1 → L5, with ▲ beside the header. Click again for L5 → L1 (▼). Do the same for **Length** (One-liner → Long), **Nature** (Th → Mat → Th+Mat) and **Topic** (the config order, not alphabetical).
- [ ] **Filter:** open the Level dropdown (Windows 95 style: white list, navy highlight) and pick L5 Expert. "Showing N of 152 questions" updates and the address bar shows `?level=expert`. Try the keyboard too: arrows, Enter, Escape.
- [ ] **Search:** type `jensen`. Only questions mentioning Jensen's inequality in the question, key idea or steps remain.
- [ ] **URL state:** copy the address with a filter, sort and search, open it in a private window, and the same view appears.
- [ ] **Topics index:** click "Deep Learning" under Topics. The table filters to it.
- [ ] **Expand:** click a question. The `[+]` turns into `[−]`, the answer opens and its formulas render. Refreshing the page does not reopen it.
- [ ] **Question links:** open `https://mlqs.shreyanbasuray.com/#q-elbo-derivation` in a new tab. It scrolls to that question and opens it.
- [ ] **Previous / Next:** inside an open answer, "Next in Foundations" jumps to the next question in the topic.
- [ ] **Random:** the tumbling dice beside "A random question" opens one. `https://mlqs.shreyanbasuray.com/random/` does the same.
- [ ] **Promo box:** the black-and-white Machine Unlearning promo box sits beside the topics and links to machine-unlearning.shreyanbasuray.com.
- [ ] **X:** "Share this page on X" (top) and "Share on X" (inside an answer) open X's compose box with the text and link filled in. "Follow @shreyanbr on X" opens your profile.
- [ ] **Done:** tick a box. "You have marked 1 of 152 done" appears. Reload and it is still ticked. Tick "Hide done" and it disappears.
- [ ] **KaTeX:** question #9 (SVM) shows a proper fraction in its title. Your browser's Network tab shows KaTeX loading from `mlqs.shreyanbasuray.com/assets/…` and nothing from a CDN.
- [ ] **Share page:** open `https://mlqs.shreyanbasuray.com/q/svm-margin-derivation/`. It shows the full answer with rendered math, tags linking to filtered views, and previous/next.
- [ ] **Share card:** paste that share link into the X post composer (or https://www.opengraph.xyz) and confirm the title and description appear.
- [ ] **Mobile:** open the site on a phone. The text reflows, each question appears with its tags on a line below, there is no sideways scrolling, and the dropdowns are the phone's native pickers.
- [ ] **Print:** filter to a topic, click "Expand all", then print (Ctrl/Cmd+P). The preview shows only the filtered questions and answers, without checkboxes, filters or navigation, and links print as plain black text.
- [ ] **No JavaScript:** disable JavaScript in your browser and reload. Every question and answer is still readable (math as TeX source), and share pages still show rendered math.
- [ ] **404:** open `https://mlqs.shreyanbasuray.com/nope`. You get the plain "Page not found" page.
- [ ] **SEO:** `https://mlqs.shreyanbasuray.com/sitemap.xml` lists `/` plus every `/q/<id>/`, and `/robots.txt` points to the sitemap.
- [ ] **Other sites:** https://shreyanbasuray.com and https://machine-unlearning.shreyanbasuray.com still load.

---

## Project layout

```
data/questions.json      the only file you normally edit (or questions.csv)
site.config.json         title, URL, topic order, share pages on/off, analytics
src/build.js             builds dist/ (validates first)
src/validate.js          data checks (npm run validate)
src/lib/                 loading (JSON/CSV), enums, math rendering, HTML templates
src/static/style.css     the whole look (inlined into each page)
src/static/app.js        sort/filter/search/URL state/done/random/Windows 95 dropdowns (inlined into index.html)
src/static/img/          dice and arrow GIFs (drawn by src/tools/make-gifs.js)
src/serve.js             local static server
src/check-links.js       optional link checker
dist/                    build output (not committed)
```
