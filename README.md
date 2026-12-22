# Core Machine Learning and Language Model Questions

A one-page bank of questions on machine learning, LLMs and agents, each with the best way to answer it and links to the best free reading.
It deliberately looks like a late-1990s web page as Netscape showed it on Windows: Times New Roman, blue underlined
links, bevelled tables, Windows 95-style dropdowns, a tumbling clip-art dice and an old-style promo box.

Live at **https://ml-questions.shreyanbasuray.com/** (the old `shreyan1.github.io/ml-questions/` address redirects there).

It is for students first: every topic runs from L1 (one idea, school maths) to L5 (graduate proofs), easy questions come
first, and every answer has been checked. See "Levels and lengths" below for what each level promises.

- **One page.** `index.html` holds everything: sorting, filters, search, expandable answers, "mark as done", a random
  question, and previous/next within each topic. Its CSS and JS are inline, and it has no framework or runtime dependencies.
- **One data folder.** Everything comes from `data/topics/<topic>.json`, one small file per topic. Edit one, push, and
  the site rebuilds. No code changes are needed.
- **Works without JavaScript.** All questions and answers are plain HTML. JavaScript only adds sort, filter, search and URL state.
- **Study with an AI.** `study-with-ai.txt`, at the top of the home page, is a file of instructions that a student copies
  into ChatGPT, Claude or any other assistant, which then quizzes, interviews or teaches them from this site.
- **Share pages.** Every question also gets `/q/<id>/`, a small static page with its own title, description and
  Open Graph tags, so links shared on X or WhatsApp get a large card: a screenshot of the site in a 1990s Netscape window.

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
| `npm run validate` | Checks the data: unique ids, allowed values, required fields, valid URLs, LaTeX, redirects, review records |
| `npm run build` | Validates, then builds the site into `dist/` (stops on any error) |
| `npm test` | Runs the tests: data rules, a full build with size budgets, redirects, and a 5,000-question scale build |
| `npm run serve` | Serves `dist/` at http://localhost:8080/ml-questions/ |
| `npm run dev` | Build + serve |
| `npm run check-ids` | After a build: checks that every question id on the live site is still served (needs internet) |
| `npm run check-links` | Visits every reading link; reports broken ones apart from sites that just block bots (needs internet) |
| `npm run export-csv` | Prints the data as CSV (`npm run export-csv > data/questions.csv` to switch to CSV) |
| `npm run make-gifs` | Redraws the dice and arrow GIFs in `src/static/img/` (only if you change their pixel art) |
| `npm run make-icons` | Redraws the favicon and home-screen icon: the header's yellow "?" on a navy screen in a Windows 95 bevel |
| `npm run make-og` | After a build, remakes the share-card image: a screenshot of the page in a 1990s Netscape window (needs Chrome and ImageMagick) |

---

## Add a question

Open the topic's file in `data/topics/`, e.g. `data/topics/supervised-learning.json`. It is a list of questions; copy an
existing entry, paste it after another one (mind the commas), and edit it:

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
| `topic` | Must be one of the topics in `site.config.json`, and match the file it is in. |
| `subtopic` | Free text. Shown on share pages and included in search. |
| `question` | Free text with optional LaTeX. |
| `level` | Difficulty: `Beginner` (L1), `Elementary` (L2), `Intermediate` (L3), `Advanced` (L4), `Expert` (L5) |
| `length` | `One-liner`, `Short`, `Medium`, `Long` (shown as full words) |
| `nature` | `Theoretical` (Th), `Mathematical` (Mat), `Both` (Th+Mat) |
| `status` | `draft` (question shown, answer says "coming soon"), `sample` (an example entry, marked "(Sample)"), `done` |
| `approach` | Required for `sample` and `done`. `steps` must be a non-empty list; `pitfalls` may be empty. Optional for `draft`. |
| `links` | 1–3 best free resources. `note` is optional. A `done` question with no links gives a warning. |
| `review` | Optional record of the last content check: `{ "status": "verified", "date": "2026-12-04", "by": "Shreyan", "notes": "..." }`. `status` is `verified` or `needs-review`. A verified answer shows "Last checked on 4 December 2026." |

### Levels and lengths

This site is for students first. A level is a promise about what a question asks of them: a beginner should always
feel like a beginner, never like this is a site of hard questions only. Pick the level by the student, not the topic.

| Level | What it asks | Answer length | Steps |
|---|---|---|---|
| **L1 Beginner** | One idea: a definition and the intuition behind it. School maths only; at most one tiny calculation with friendly numbers; no derivation. A student with no ML course can answer after reading one good resource. | One-liner or Short | at most 5 |
| **L2 Elementary** | Apply one standard result (first-course material, or stated in the question) with a small hand computation. No derivations, no chains of results, nothing bigger than a 2×2 inverse, no eigendecompositions, duals or KKT. | One-liner, Short or Medium | at most 6 |
| **L3 Intermediate** | A standard derivation from a first full ML course, or a computation that chains several results. | Short, Medium or Long | |
| **L4 Advanced** | Deeper reasoning: optimisation behaviour, architecture trade-offs, design case studies. | Medium or Long | |
| **L5 Expert** | Graduate-level proofs and theory. | Medium or Long | |

Length is the length of the answer the *student* writes, and `answer_length_hint` must agree with it:
**One-liner** one or two sentences (at most 3 steps); **Short** three to six lines, under 2 minutes (at most 5 steps);
**Medium** about half a page, 2–5 minutes (at most 7 steps); **Long** about a page or a whiteboard derivation,
5–10 minutes (at most 8 steps). `npm run validate` enforces the level–length pairs, the step limits and the minutes in
the hint.

If an easy question has a hard answer, don't move it up and lose the easy question: rewrite the answer at its level,
and put the harder part in its own L3 or L4 question.

**Renaming or removing a question.** Its id is its public URL, and people share those links. If you must retire an id,
add it to `data/redirects.json` with the question that replaces it: `{ "old-id": "new-id" }`. The old `/q/old-id/` page
and `/#q-old-id` links then forward to the new question. Every deploy compares the new build with the live site and
stops if a published id would disappear without a redirect.

**Adding a topic.** Add it to the `topics` list in `site.config.json`, and put its questions in
`data/topics/<topic-slug>.json` (the slug is the name in lowercase with hyphens, e.g. `ml-system-design.json`).

**Order.** Questions are listed by topic, in the order of the `topics` list in `site.config.json`; within a topic, from
L1 (Beginner) to L5 (Expert), so beginners meet the easier questions first; within a level, in the order they appear in the file. The `#` numbers follow that order. To add a topic, add it to that list.

**Writing style.** Write for a student who may be missing prerequisites: short sentences, explain every symbol the
first time it appears, and say *why* each step is done. Use Indian English (British spelling: -ise, colour, centre,
modelling, maths), sentence case (capitalise only the first word and names), questions ending in "?", and a full
stop at the end of every step and pitfall.

**Math.** Use `$...$` for inline math and `$$...$$` for display math. In JSON, every backslash is written twice:
`\frac` becomes `"\\frac"`. Write `\\$` for a literal dollar sign, put code, commands and file names between backticks, and `*word*` for emphasis (`**bold**` is not supported). LaTeX mistakes show up as warnings in `npm run validate`.

**What's in the data now.** 1,709 questions, all `done`, across 16 topics, from L1 to L5 in every topic. Eleven topics cover
core theory. Five are about practice: Applied machine learning, LLM engineering, Agents and harness engineering (agent
harnesses, agent memory and the building blocks at https://llm-functions.shreyanbasuray.com/), Evaluation and
observability (evals, model judges, changes in hosted models, traces, metrics and alerts), and ML system design, with
classic and LLM case studies. Every topic has at least 15% L1 and 40% L1–L2 questions. Each answer was checked against its
sources by an independent reviewer and every error found was fixed; 546 answers carry a `review` record. Still, read them
before you rely on them, and edit freely.

### Prefer a spreadsheet? Use CSV instead

Run `npm run export-csv > data/questions.csv`, then **delete the `data/topics/` folder**. The build refuses to run if
both exist, so you never edit the wrong one. In the CSV, `approach_steps` and `approach_pitfalls` hold one item per line
inside the cell (Alt+Enter in Excel, Ctrl+Enter in Google Sheets). Links go in `link1_title`, `link1_url`, `link1_note`, up to `link3_*`.

---

## Settings: `site.config.json`

| Key | Meaning |
|---|---|
| `title`, `description`, `author`, `authorUrl` | Header text and meta tags |
| `x` | Your X handle and profile URL (header, footer, "Follow" link, X card tags) |
| `promo` | The promo box beside the topics: `enabled`, `url`, `badge` (starburst text), `kicker`, `title`, `byline`, `text`, `extra`, `cta`. Set `"enabled": false` to hide it |
| `baseUrl` | `https://ml-questions.shreyanbasuray.com`, used for canonical links, Open Graph tags and the sitemap. A path in it (e.g. `https://shreyan1.github.io/ml-questions`) becomes the prefix of every link |
| `sharePages` | `true` builds `/q/<id>/` share pages; `false` makes the site truly one file |
| `topics` | The allowed topics, in display order (sentence case) |
| `analytics` | Off by default. For Cloudflare Web Analytics set `"provider": "cloudflare"` and `"cloudflareToken"`; for Plausible set `"provider": "plausible"` and `"plausibleDomain": "ml-questions.shreyanbasuray.com"` |

---

## How it stays fast

The page loads in stages, so that it opens as fast with thousands of questions as with a hundred. The script is
`src/static/app.js`; the files are written by `src/build.js`.

1. **The first 40 questions at once.** `index.html` holds the top of the page, the first 40 questions, the CSS and the JS:
   about 54 KB gzipped for 1,709 questions, with no fonts, no frameworks, and only three tiny GIFs with their sizes set.
   It also carries a compact list of facts about every question (id, topic, level, length, nature), so filters, sorting,
   counts, "Go to #" and links to a question work before the text of the other questions is there.
2. **The other questions in the background.** Once the page is up, their text arrives in files of 40
   (`rows/<topic>-<n>.json`, about 5 KB gzipped each), three at a time at low priority. A file is fetched straight away
   if the reader gets there first.
3. **Rows only near the reader.** The table is cut into groups of 40 rows. A group becomes real rows about two screens
   before it is reached; until then one empty row of about the right height stands in for it. The page therefore stays at a
   few thousand elements instead of 73,000, which keeps filtering and sorting instant on a phone. When a group above the
   screen is filled in, the script holds the scroll position itself, because Safari does not.
4. **Answers where you are reading.** Answers come in files of the same 40 questions (`answers/<topic>-<n>.json`, about
   42 KB gzipped each), fetched when a reader stays near them for a moment, so scrolling past hundreds of questions does not
   download their answers. An answer is put into the page when its question is opened. If someone clicks sooner, that one
   answer is fetched from `/a/<id>.html`.
5. **Search when you search.** `search.json` (about 230 KB gzipped) lists which words are in which questions: questions,
   subtopics, key ideas and steps. It is fetched when someone goes to the search box.

- **Data Saver and very slow connections:** nothing is fetched ahead except the questions the reader comes to.
- **Bad connections:** a part that fails to load says so, with a "try again" link, and tries again by itself when the
  connection is back.
- **Updates:** every data file is requested with a version (`?v=`), so a new page never gets an old file from a cache.
- **Find in page (Ctrl+F) and printing** first put every question of the current view into the page.
- **Maths is MathML.** Formulas are converted to MathML at build time, which every current browser draws natively.
  No maths JavaScript, CSS or fonts are downloaded. (KaTeX is only a build-time tool, in `devDependencies`.)
- **The table has a fixed layout** with set column widths, so the browser lays it out without measuring every cell.
  It's the same trick 1990s pages used so Netscape could draw long tables as they arrived.
- **GitHub Pages** serves everything from its CDN with gzip compression.
- **No JavaScript, and search engines:** the page shows the first 40 questions and links to a plain page per topic
  (`/topic/<topic>/`) that lists all of its questions; each question's share page has the full answer.

## Deploy: GitHub Pages

Live at **https://ml-questions.shreyanbasuray.com/**. Everything runs on GitHub. On every push to `main`, the
workflow in `.github/workflows/pages.yml` runs the tests, builds the site, checks that no published question URL would
disappear, and publishes `dist/` to GitHub Pages. If any step fails, the live site stays as it was (the error is in the
**Actions** tab).

### Keeping it healthy

- **Pull requests** (and pushes to other branches) run the same checks in `.github/workflows/check.yml`, so a problem
  shows up before it reaches `main`.
- **Size budgets.** `npm test` fails if `index.html` grows past 100 KB gzipped, a file of questions past 20 KB, a file of
  answers past 100 KB, `search.json` past 500 KB, or a share page past 80 KB. The page grows by about 10 KB for every 1,000
  questions. The scale test builds a synthetic 5,000-question bank and fails if its page would be over 120 KB. If
  `search.json` is the first to reach its limit, leave the steps out of it (in `src/build.js`).
- **Broken links.** Every Monday, `.github/workflows/links.yml` checks every reading link. Broken ones are listed in one
  open GitHub issue labelled `broken-links`, updated weekly and closed by itself once everything works. Sites that only
  refuse automated checks are listed separately, since they usually still work in a browser.
- **Dependencies.** Dependabot proposes monthly updates to the GitHub Actions and KaTeX; each update runs the tests.

The site can live under a path (`/ml-questions/`) or at the root of a domain. `baseUrl` in `site.config.json` decides
which: the build prefixes every link with its path, and writes a `CNAME` file only for a custom domain.

### Turn on GitHub Pages (once)

Repo **Settings → Pages → Source:** `GitHub Actions`. The repo must be public for Pages on the free plan.

### Custom domain: ml-questions.shreyanbasuray.com

The site lives at the root of `ml-questions.shreyanbasuray.com`. Setting it up took three steps, in this order:

1. At GoDaddy (https://dcc.godaddy.com/domains → **shreyanbasuray.com** → **DNS** → **Add New Record**), one record,
   touching nothing else (the `A` records serve the main site, `www` and `machine-unlearning` serve the other sites, and
   the `MX`, `secureserver` and `_domainkey` records run email):

   | Type | Name | Value | TTL |
   |---|---|---|---|
   | `CNAME` | `ml-questions` | `shreyan1.github.io` | 1 Hour |

   Wait until `dig +short ml-questions.shreyanbasuray.com CNAME` prints `shreyan1.github.io.`
2. `"baseUrl": "https://ml-questions.shreyanbasuray.com"` in `site.config.json`, pushed to `main`. With no path in the
   address, links have no `/ml-questions` prefix.
3. Repo **Settings → Pages → Custom domain:** `ml-questions.shreyanbasuray.com` → **Save**, then, once the certificate
   is ready (minutes, up to an hour), tick **Enforce HTTPS**. Because the site deploys with GitHub Actions, this setting
   (not the `CNAME` file the build writes) is what GitHub uses.

Do steps 2 and 3 within a minute or two of each other: in between, links on one of the two addresses point to the
wrong path. Old `shreyan1.github.io/ml-questions/...` links redirect to the new domain, so shared links keep working.
After the switch, `npm run build && npm run make-og` retakes the share card so its Location bar shows the new address.

### Search engines and AI assistants

- **Every topic has its own page** (`/topic/<topic>/`) that lists and links all of its questions.
- **Every question has its own page** (`/q/<id>/`) with the full answer as plain HTML, and `<h2>` headings for each part.
- **Structured data:** each question page has schema.org JSON-LD (`LearningResource` with a `Question` and `acceptedAnswer`,
  level, topic, citations and breadcrumbs). The home page has `WebSite`, `Person` and `CollectionPage`.
- **`sitemap.xml`** lists every question page. **`robots.txt`** welcomes search engines and the main AI crawlers (GPTBot,
  ClaudeBot, PerplexityBot, Google-Extended and others), and points to the sitemap and to `llms.txt`.
- **`/llms.txt`** follows llmstxt.org: a summary and a link to every question, grouped by topic.
  **`/llms-full.txt`** has every question and answer as Markdown.
- **`/study-with-ai.txt`** is written for students to paste into an AI assistant: how to be their tutor, how to run a quiz,
  a mock interview or a study plan, how to mark an answer, and where the questions are. Edit the wording in
  `src/static/study-with-ai.txt`; the build fills in `{{questions}}`, `{{topics}}`, `{{files}}`, `{{date}}` and the
  addresses, so the counts never go stale. The Copy button on the home page copies exactly this file.
- **`/study/<topic>.txt`** lists a topic's questions, and **`/study/<topic>-l1.txt`** to **`-l5.txt`** hold the full answers
  of one level. They are cut into parts of about 60 KB, because an assistant can open only so much text at once
  (`llms-full.txt` is far too big for that).
- **Telling search engines:** submit the sitemap in Google Search Console and Bing Webmaster Tools (add the site there,
  then submit `https://ml-questions.shreyanbasuray.com/sitemap.xml`).

## After deploying: checklist

Open https://ml-questions.shreyanbasuray.com/ and check:

- [ ] **Header:** the title, description, "by Shreyan Basu Ray" (links to shreyanbasuray.com) and "Last updated" with today's date.
- [ ] **Sort:** click **Level** and the rows go L1 → L5, with ▲ beside the header. Click again for L5 → L1 (▼). Do the same for **Length** (One-liner → Long), **Nature** (Th → Mat → Th+Mat) and **Topic** (the config order, not alphabetical).
- [ ] **Filter:** open the Level dropdown (Windows 95 style: white list, navy highlight) and pick L5 Expert. "Showing N of 1709 questions" updates and the address bar shows `?level=expert`. Try the keyboard too: arrows, Enter, Escape.
- [ ] **Yellow means changed:** any filter, the search box, Hide done or a sorted column header turns yellow when it is not at its default. **Reset** clears them all and the yellow goes.
- [ ] **Search:** type `jensen`. Only questions mentioning Jensen's inequality in the question, key idea or steps remain.
- [ ] **URL state:** copy the address with a filter, sort and search, open it in a private window, and the same view appears.
- [ ] **Topics index:** the topics under Topics and in the Topic filter are in A to Z order (question numbers still follow the config order). Click "Deep learning" under Topics. The table filters to it.
- [ ] **Expand:** click a question. The `[+]` turns into `[−]`, the answer opens and its formulas render. Refreshing the page does not reopen it.
- [ ] **Question links:** open `https://ml-questions.shreyanbasuray.com/#q-elbo-derivation` in a new tab. It scrolls to that question and opens it.
- [ ] **Previous / Next:** inside an open answer, "Next in Foundations" jumps to the next question in the topic.
- [ ] **Random:** the tumbling dice beside "A random question" opens one. `https://ml-questions.shreyanbasuray.com/random/` does the same.
- [ ] **Promo box:** the black-and-white Machine Unlearning promo box sits beside the topics and links to machine-unlearning.shreyanbasuray.com.
- [ ] **X:** "Share this page on X" (top) and "Share on X" (inside an answer) open X's compose box with the text and link filled in. "Follow @shreyanbr on X" opens your profile.
- [ ] **Long list:** drag the scroll bar to the middle: questions appear within a moment, never a lasting gap. Scroll up slowly from there: the text does not jump. Reload: the same question is at the top.
- [ ] **Length filter:** pick Long, and open `/?length=long`: both show the same shorter list.
- [ ] **Done:** tick a box. "You have marked 1 of 1709 done" appears. Reload and it is still ticked. Tick "Hide done" and it disappears.
- [ ] **Speed and maths:** the question list appears at once, and question #350 (least squares as a classifier) shows a proper fraction in its title. In the Network tab, the small `rows/` files and `answers/foundations-0.json` load after the page (more answers load as you scroll), `search.json` loads only when you click in the search box, and no maths library, font or CDN file is downloaded. Opening any question is instant.
- [ ] **NPTEL:** open the SVM question. Its reading list includes the NPTEL lecture (IIT Madras, Week 4) and an MIT OCW lecture.
- [ ] **Share page:** open `https://ml-questions.shreyanbasuray.com/q/svm-margin-derivation/`. It shows the full answer with rendered math, tags linking to filtered views, and previous/next.
- [ ] **Share card:** paste that share link into the X post composer (or https://www.opengraph.xyz) and confirm the large card shows the Netscape-window screenshot, with the title and description.
- [ ] **Icon:** the browser tab shows the yellow "?" on navy in a grey Windows 95 bevel; on a phone, "Add to Home Screen" uses the large version.
- [ ] **Phones:** open the site on a phone. It shows the full desktop page (zoomed out, as in the 1990s) and a Windows 95 "Notice" box saying the site is kept for personal computers. OK closes it, and it does not come back during that visit.
- [ ] **Print:** filter to a topic, click "Expand all", then print (Ctrl/Cmd+P). The preview shows only the filtered questions and answers, without checkboxes, filters or navigation, and links print as plain black text.
- [ ] **No JavaScript:** disable JavaScript in your browser and reload. Every question and answer is still readable (math as TeX source), and share pages still show rendered math.
- [ ] **Floating Go to:** scroll past question 20, and a small grey box appears at the bottom right with Top, a number field and Go. Both Go to boxes take digits only, and Go stays greyed out until the number is between 1 and the last question.
- [ ] **llms.txt:** `https://ml-questions.shreyanbasuray.com/llms.txt` and `/llms-full.txt` open as plain text.
- [ ] **Study with an AI:** at the top of the home page, clicking `study-with-ai.txt` opens the instructions, and **Copy** says "Copied". Paste them into an AI assistant with web access and ask for a three-question quiz: it should open a `/study/` file and link the questions it uses.
- [ ] **404:** open `https://ml-questions.shreyanbasuray.com/nope`. You get the plain "Page not found" page.
- [ ] **SEO:** `https://ml-questions.shreyanbasuray.com/sitemap.xml` lists `/` plus every `/q/<id>/`, and `/robots.txt` points to the sitemap.
- [ ] **Other sites:** https://shreyanbasuray.com and https://machine-unlearning.shreyanbasuray.com still load.

---

## Project layout

```
data/topics/*.json       the files you normally edit: one per topic (or data/questions.csv)
data/redirects.json      retired question ids and their replacements (optional)
site.config.json         title, URL, topic order, share pages on/off, analytics
src/build.js             builds dist/ (validates first)
src/validate.js          data checks (npm run validate)
src/lib/                 loading (JSON/CSV), enums, math rendering, HTML templates
src/static/style.css     the whole look (inlined into each page)
src/static/app.js        sort/filter/search/URL state/done/random/Windows 95 dropdowns (inlined into index.html)
src/static/study-with-ai.txt  the instructions for AI assistants (template; the build fills in counts and addresses)
src/static/img/          dice and arrow GIFs, icons and the share card (src/tools/make-gifs.js, make-icons.js, make-og.js)
src/serve.js             local static server
src/check-links.js       reading-link checker (weekly in CI)
src/check-ids.js         stops a deploy that would drop a published question id
test/                    node:test suite (npm test)
.github/workflows/       pages.yml (deploy), check.yml (pull requests), links.yml (weekly link check)
dist/                    build output (not committed)
```
