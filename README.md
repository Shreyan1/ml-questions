# Core Machine Learning Questions

A one-page question bank of core ML questions, each with the best way to answer it and links to the best free reading.
It deliberately looks like a late-1990s web page as Netscape showed it on Windows: Times New Roman, blue underlined
links, bevelled tables, Windows 95-style dropdowns, a tumbling clip-art dice and an old-style promo box.

Live at **https://shreyan1.github.io/ml-questions/**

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

Open http://localhost:8080/ml-questions/. After editing data, stop the server (Ctrl+C) and run `npm run dev` again.

| Command | What it does |
|---|---|
| `npm run validate` | Checks the data: unique ids, allowed values, required fields, valid URLs, LaTeX, and warns on questions with no links |
| `npm run build` | Validates, then builds the site into `dist/` (stops on any error) |
| `npm run serve` | Serves `dist/` at http://localhost:8080/ml-questions/ |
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
| `baseUrl` | `https://shreyan1.github.io/ml-questions`, used for canonical links, Open Graph tags, the sitemap and the path prefix of every link |
| `sharePages` | `true` builds `/q/<id>/` share pages; `false` makes the site truly one file |
| `topics` | The allowed topics, in display order (sentence case) |
| `analytics` | Off by default. For Cloudflare Web Analytics set `"provider": "cloudflare"` and `"cloudflareToken"`; for Plausible set `"provider": "plausible"` and `"plausibleDomain": "mlqs.shreyanbasuray.com"` |

---

## How it stays fast

- **The page is just the question list.** `index.html` holds the table of 693 questions with its CSS and JS inlined.
  That is about 100 KB over the network with Brotli. It has no fonts, no frameworks, and only three tiny GIFs with
  their sizes set.
- **Answers load in the background.** Once the page has appeared, `answers.json`, holding every answer, is fetched at
  low priority and fitted into the closed questions in small batches during idle time. By the time anyone clicks, the
  answer is already there. If someone clicks sooner, that one answer is fetched from `/a/<id>.html` straight away.
- **Maths is MathML.** Formulas are converted to MathML at build time, which every current browser draws natively.
  No maths JavaScript, CSS or fonts are downloaded. (KaTeX is only a build-time tool, in `devDependencies`.)
- **The table has a fixed layout** with set column widths, so the browser lays it out without measuring every cell.
  It's the same trick 1990s pages used so Netscape could draw long tables as they arrived.
- **Search** covers question titles straight away, and the key ideas and steps once the answers have arrived.
- **GitHub Pages** serves everything from its CDN with gzip compression.
- **No JavaScript:** the table still shows every question, and each question's share page has the full answer.

## Deploy: GitHub Pages

Live at **https://shreyan1.github.io/ml-questions/** for now. Everything runs on GitHub. On every push to `main`, the
workflow in `.github/workflows/pages.yml` validates the data, builds the site and publishes `dist/` to GitHub Pages. If
the data has an error, the build fails and the live site stays as it was (the error is in the **Actions** tab).

The site can live under a path (`/ml-questions/`) or at the root of a domain. `baseUrl` in `site.config.json` decides
which: the build prefixes every link with its path, and writes a `CNAME` file only for a custom domain.

### Turn on GitHub Pages (once)

Repo **Settings → Pages → Source:** `GitHub Actions`. The repo must be public for Pages on the free plan.

### Later: moving to your own domain

When you want it at, say, `mlqs.shreyanbasuray.com`:

1. Set `"baseUrl": "https://shreyan1.github.io/ml-questions/"` in `site.config.json`, then commit and push.
2. Repo **Settings → Pages → Custom domain:** `mlqs.shreyanbasuray.com` → **Save**.
3. At GoDaddy (https://dcc.godaddy.com/domains → **shreyanbasuray.com** → **DNS** → **Add New Record**), add one
   record and touch nothing else. Your main site and `machine-unlearning` stay as they are:

   | Type | Name | Value | TTL |
   |---|---|---|---|
   | `CNAME` | `mlqs` | `shreyan1.github.io` | 1 Hour (default) |

4. Wait for HTTPS (minutes, up to an hour), then tick **Enforce HTTPS** in **Settings → Pages**. Check with:

   ```bash
   curl -sI https://shreyan1.github.io/ml-questions/ | head -1
   ```

   It should print `HTTP/2 200`. The old `shreyan1.github.io/ml-questions/` address then redirects to the new one.

### Search engines and AI assistants

- **Every question has its own page** (`/q/<id>/`) with the full answer as plain HTML, and `<h2>` headings for each part.
- **Structured data:** each question page has schema.org JSON-LD (`LearningResource` with a `Question` and `acceptedAnswer`,
  level, topic, citations and breadcrumbs). The home page has `WebSite`, `Person` and `CollectionPage`.
- **`sitemap.xml`** lists every question page. **`robots.txt`** welcomes search engines and the main AI crawlers (GPTBot,
  ClaudeBot, PerplexityBot, Google-Extended and others), and points to the sitemap and to `llms.txt`.
- **`/llms.txt`** follows llmstxt.org: a summary and a link to every question, grouped by topic.
  **`/llms-full.txt`** has every question and answer as Markdown.
- **Telling search engines:** submit the sitemap in Google Search Console and Bing Webmaster Tools (add the site there,
  then submit `https://shreyan1.github.io/ml-questions/sitemap.xml`).

## After deploying: checklist

Open https://shreyan1.github.io/ml-questions/ and check:

- [ ] **Header:** the title, description, "by Shreyan Basu Ray" (links to shreyanbasuray.com) and "Last updated" with today's date.
- [ ] **Sort:** click **Level** and the rows go L1 → L5, with ▲ beside the header. Click again for L5 → L1 (▼). Do the same for **Length** (One-liner → Long), **Nature** (Th → Mat → Th+Mat) and **Topic** (the config order, not alphabetical).
- [ ] **Filter:** open the Level dropdown (Windows 95 style: white list, navy highlight) and pick L5 Expert. "Showing N of 152 questions" updates and the address bar shows `?level=expert`. Try the keyboard too: arrows, Enter, Escape.
- [ ] **Search:** type `jensen`. Only questions mentioning Jensen's inequality in the question, key idea or steps remain.
- [ ] **URL state:** copy the address with a filter, sort and search, open it in a private window, and the same view appears.
- [ ] **Topics index:** click "Deep Learning" under Topics. The table filters to it.
- [ ] **Expand:** click a question. The `[+]` turns into `[−]`, the answer opens and its formulas render. Refreshing the page does not reopen it.
- [ ] **Question links:** open `https://shreyan1.github.io/ml-questions/#q-elbo-derivation` in a new tab. It scrolls to that question and opens it.
- [ ] **Previous / Next:** inside an open answer, "Next in Foundations" jumps to the next question in the topic.
- [ ] **Random:** the tumbling dice beside "A random question" opens one. `https://shreyan1.github.io/ml-questions/random/` does the same.
- [ ] **Promo box:** the black-and-white Machine Unlearning promo box sits beside the topics and links to machine-unlearning.shreyanbasuray.com.
- [ ] **X:** "Share this page on X" (top) and "Share on X" (inside an answer) open X's compose box with the text and link filled in. "Follow @shreyanbr on X" opens your profile.
- [ ] **Done:** tick a box. "You have marked 1 of 152 done" appears. Reload and it is still ticked. Tick "Hide done" and it disappears.
- [ ] **Speed and maths:** the question list appears at once, and question #9 (SVM) shows a proper fraction in its title. In the Network tab, `answers.json` loads after the page, and no maths library, font or CDN file is downloaded. Opening any question is instant.
- [ ] **NPTEL:** open the SVM question. Its reading list includes the NPTEL lecture (IIT Madras, Week 4) and an MIT OCW lecture.
- [ ] **Share page:** open `https://shreyan1.github.io/ml-questions/q/svm-margin-derivation/`. It shows the full answer with rendered math, tags linking to filtered views, and previous/next.
- [ ] **Share card:** paste that share link into the X post composer (or https://www.opengraph.xyz) and confirm the title and description appear.
- [ ] **Mobile:** open the site on a phone. The text reflows, each question appears with its tags on a line below, there is no sideways scrolling, and the dropdowns are the phone's native pickers.
- [ ] **Print:** filter to a topic, click "Expand all", then print (Ctrl/Cmd+P). The preview shows only the filtered questions and answers, without checkboxes, filters or navigation, and links print as plain black text.
- [ ] **No JavaScript:** disable JavaScript in your browser and reload. Every question and answer is still readable (math as TeX source), and share pages still show rendered math.
- [ ] **Floating Go to:** scroll past question 20, and a small grey box appears at the bottom right with Top, a number field and Go. Both Go to boxes take digits only, and Go stays greyed out until the number is between 1 and the last question.
- [ ] **llms.txt:** `https://shreyan1.github.io/ml-questions/llms.txt` and `/llms-full.txt` open as plain text.
- [ ] **404:** open `https://shreyan1.github.io/ml-questions/nope`. You get the plain "Page not found" page.
- [ ] **SEO:** `https://shreyan1.github.io/ml-questions/sitemap.xml` lists `/` plus every `/q/<id>/`, and `/robots.txt` points to the sitemap.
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
.github/workflows/pages.yml  builds and publishes to GitHub Pages on every push to main
src/check-links.js       optional link checker
dist/                    build output (not committed)
```
