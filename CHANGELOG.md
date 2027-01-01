# Changelog

All notable changes to Painfold. Versions follow the stages in [ROADMAP.md](ROADMAP.md).

## 1.8.0: Excel and Word export (2027-01-01)

Every cleaned file comes back in the format you opened.

### Added

- **Excel export**: a cleaned Excel file downloads as Excel, one sheet with the cleaned table. Cells that look like formulas are stored as text. CSV stays available.
- **Word export**: a cleaned Word document downloads as Word, with its headings, paragraphs and pages. A PDF can be saved as Word too.

Both files are written new in the browser from the cleaned text, so the original's properties, comments, formulas, formatting and other sheets are not in them.

### Changed

- The download page has one main button for the cleaned file and a short row, "Also as", for the other formats.

## 1.7.0: PDF in, PDF out (2027-01-01)

A cleaned PDF can be saved as a PDF, and the first screen shows every kind of file Painfold opens.

### Added

- **PDF export**: a file opened as a PDF downloads as a PDF, with text and Markdown next to it; a Word document can be saved as a PDF too. The PDF is written new from the cleaned text, in the browser, so nothing of the original file is in it. Paragraphs and pages stay, the original layout does not.

### Changed

- **Opening a file**: one card, "Open your file", to drop a file or choose it, with the formats listed: CSV, TSV and Excel; Word and PDF; VTT, SRT and TXT. Before, the button named only CSV and Excel.
- Updated: transformers.js 4.4.0 with ONNX Runtime 1.31.1. The name model is now a 153 MB download. Browsers that already have the model download only the new runtime (15 MB), and the old one is deleted.

### Fixed

- The name model's large files are downloaded once. Before, the library requested the model twice and could use up to 61 MB more than the size shown ([#341](https://github.com/akojif/painfold/issues/341)).

## 1.6.0: PDF documents (2027-01-01)

Painfold opens PDFs. They are read in the browser like every other file and never uploaded. This completes Stage 5, transcripts and documents ([#88](https://github.com/akojif/painfold/issues/88)).

### Added

- **PDF documents**: the text by paragraph and page, reviewed like a Word document and downloaded as TXT or Markdown. An email address, link or number broken at the end of a line is put back together, so it can be found. Properties, comments, filled-in form fields, attached files, images and pages without text are left out and listed by kind in the cleaning report. A scan, a PDF with a password and a damaged file each say what to do.
- **PDF accuracy**: the document evaluation also runs on PDFs. All 351 paragraphs come back as composed, and names are found as often as in Word documents (0.98 in German, 0.97 in English). On the [Accuracy page](https://painfold.com/accuracy/) and in [docs/accuracy.md](docs/accuracy.md).

### Changed

- New dependency: **pdf.js** (`pdfjs-dist` 6.5.438, Mozilla, Apache-2.0), served from Painfold's own site and loaded only when a PDF is opened. The content security policy is unchanged.
- The README's recording and the screenshots show the current design, and the script that makes them starts at /app.
- Updated: vue 3.5.48, vue-router 5.7.7, vue-tsc 3.4.5, wrangler 4.177.0, Playwright 1.66.1.

### Fixed

- On a phone, the workspace's top bar no longer runs off the screen in German, and a long German word stays in its box on the Accuracy page.

### Known limits

- A scan has no text to read: run text recognition (OCR) on it first.
- Headers and footers are part of a PDF's text, so they are checked and stay in the cleaned file.
- A value that starts on one page and ends on the next is not joined. PDFs with tables or unusual fonts can come back less tidy than the evaluation's.
- The German interface text has not been reviewed by a native speaker yet ([#110](https://github.com/akojif/painfold/issues/110)).

## 1.5.1: Dependency security updates (2026-12-31)

Development dependencies updated after new high-severity advisories made the daily dependency audit fail. Nothing in the website or the app changes; none of these packages is part of the static site.

### Fixed

- **ws 8.23.4** (GHSA-w7p6-25gg-jppr, GHSA-rx28-c24h-x234, GHSA-8862-65x6-997w, GHSA-25qv-j4h4-x525), used by Cloudflare's local Worker runtime (miniflare, through wrangler). The newest wrangler still pins ws 8.23.1, so an npm override raises it to the patched release in the same major version; the override goes once miniflare ships a fixed ws.
- **node-forge 1.7.0** (six advisories, GHSA-9qhm-wq3j-j774 and others), used by Nuxt's local development server (listhen).
- **js-yaml 4.3.3** (GHSA-2xrw-5p2q-h55j), used by the development tooling.

## 1.5.0: New website (2026-12-19)

painfold.com gets the website Francis designed: a home page, pages for self-hosting and for privacy and the imprint, and new Roadmap and Accuracy pages, in English and German. The app itself moves to painfold.com/app. From the design canvas "Painfold website — final design" in [#307](https://github.com/akojif/painfold/issues/307); it also settles the start page parked since 1 December ([#97](https://github.com/akojif/painfold/issues/97)).

### Added

- **Home** (/): the promise in one line, a five-step tour over one invented German ticket (find, review, download, analyze, report) with the network panel beside it, the strongest job, pain and gain of the demo's stored run with a verified quote, a table of where each step runs and what leaves the browser, and three figures from the stored evaluation results.
- **Self-host** (/self-host): a diagram of the app inside your network, a three-step quick start with a Copy button (build the image from the repository, open it, add a local model with Ollama), the three choices for the analysis step, moving the image to a machine with no internet, and questions from IT.
- **Privacy and imprint** (/imprint): what happens in the browser, what Cloudflare sees, every key Painfold stores in the browser and when, the AI providers the content security policy allows, what Painfold cannot protect against, your rights, and the disclosure under § 25 MedienG.
- **Demo report** (/demo): opens the report of the stored demo run directly; nothing is sent.

### Changed

- **The app is at /app** ("Open Painfold" in the header); / is the website's home. Links to the old start page lead to the home, which links to the app.
- **Roadmap** and **Accuracy** follow the new design: a stats band, the four columns and a release timeline; the three figures, two result tabs, the known gaps and how it's measured. Every number is still counted from the roadmap data and the stored evaluation results. The Accuracy page shows both languages added up; the per-language numbers stay in [docs/accuracy.md](docs/accuracy.md).
- **Header and footer** on the public pages: a glass header with the navigation, the bytes counter, GitHub, the language and the theme; a footer with three columns of links. The workspace keeps its own top bar.
- **Colours and type**: the design's palette (one brand green, jobs blue, pains orange, gains green, the found mark in orange) and Geist alone; Bricolage Grotesque is removed. The colour-blindness check now keeps the three category colours apart from each other ([#312](https://github.com/akojif/painfold/pull/312)).

### Known limits

- There is no published Docker image yet; the self-host page builds it from the repository.
- llms.txt is no longer linked in the footer; it is linked from the hosting section of the privacy page and still served at painfold.com/llms.txt.
- The German interface text has not been reviewed by a native speaker yet ([#110](https://github.com/akojif/painfold/issues/110)).

## 1.4.0: All themes (2026-12-19)

The report's explorer: every theme with a count in one table, sorted and filtered the way the reader wants. From the dashboard prototype's list in [#211](https://github.com/akojif/painfold/issues/211).

### Added

- **All themes** ([#211](https://github.com/akojif/painfold/issues/211)): a section at the end of the report with one table of every theme that has at least 5 texts, sortable by any column (theme, kind, texts, share, intensity, negative share), narrowed by kind, intensity, confidence and "mostly negative", with the count of matching themes. Each row shows the kind with its colour mark and name, the numbers the report already counted, the share of negative texts with a bar, and the strongest verified quote; a row opens the theme's drawer. The first 25 rows by default, the rest on request.

### Known limits

- The table shows what the report counted; it adds no new numbers. Differences smaller than the analysis' own error are not findings.
- PDF documents are recognised but not read; they need a text-extraction library ([#88](https://github.com/akojif/painfold/issues/88)).
- The German interface text has not been reviewed by a native speaker yet ([#110](https://github.com/akojif/painfold/issues/110)).

## 1.3.0: Exports for Jira and Notion (2026-12-19)

The report's themes as files a team can import where it tracks its work. The third item of the roadmap's "Later" list.

### Added

- **Exports for Jira and Notion** ([#298](https://github.com/akojif/painfold/issues/298)): two more downloads in the report, one row per theme with at least 5 texts, built from the counts, the intensity, up to three verified quotes with their rows, and for pains and gains the "How might we" question and the suggested next step. The Jira file has the columns its CSV importer maps by name (Summary, Issue Type, Description, Labels, Priority from the intensity); the Notion file imports as a database (Name, Kind, Texts, Share, Intensity, Next step, Quotes, Question). Never the original values: both are built from the cleaned text and the counts only. The column mapping is in [docs/how-it-works.md](docs/how-it-works.md).

### Known limits

- The files are downloads; nothing is sent to Jira or Notion, which would need a token and a request to a third party from the browser.
- PDF documents are recognised but not read; they need a text-extraction library ([#88](https://github.com/akojif/painfold/issues/88)).
- The German interface text has not been reviewed by a native speaker yet ([#110](https://github.com/akojif/painfold/issues/110)).

## 1.2.0: Compare (2026-12-19)

Any two groups of the analysed texts side by side in the report: two periods, two values of a column kept as is, or one of each. The second item of the roadmap's "Later" list; comparing two files follows once a saved analysis exists.

### Added

- **Compare** ([#293](https://github.com/akojif/painfold/issues/293)): a section in the report with two pickers, A and B, each a period of the trend or a group of a segment column. One table, themes as rows, with the count and share on both sides, a bar in the category colour next to each, and the difference in share, sorted by the largest difference; a theme with fewer than 5 texts on one side has no share there and no difference. The same rules as the rest of the report: a group needs 10 texts, a count is shown from 5. The last two periods are chosen to start with, else the two largest groups of the first column. The Markdown export carries the comparison as chosen.

### Fixed

- The changelog and the roadmap dated release 1.1.0 to 2026-12-19; it was released on 2026-12-18.

### Known limits

- Two files cannot be compared yet; that needs a saved analysis and a way to line up themes between runs.
- PDF documents are recognised but not read; they need a text-extraction library ([#88](https://github.com/akojif/painfold/issues/88)).
- The German interface text has not been reviewed by a native speaker yet ([#110](https://github.com/akojif/painfold/issues/110)).

## 1.1.0: Custom patterns (2026-12-18)

Identifiers only your company knows (customer numbers, contract IDs, ticket numbers) can now be found by patterns you write, in the browser like everything else. The first item of the roadmap's "Later" list.

### Added

- **Company identifiers** ([#287](https://github.com/akojif/painfold/issues/287)): a section on the import step where you write patterns for your own identifiers, as a plain example (`KD-#####`: `#` a digit, `?` a letter, `*` anything up to a space) or as a regular expression. Each pattern shows how often it matches the first texts of the file, and what is wrong with it before it runs. Matches are reviewed and replaced like every other finding, under the pattern's own name, with a placeholder made from it (`[CUSTOMER_NUMBER_1]`); the cleaning report and the privacy report count them per pattern. Patterns stay in memory for the visit; "Remember on this device" keeps them in this browser's storage only.
- The Accuracy page says that patterns you write are not measured: a pattern finds exactly what you wrote.

### Changed

- The launch drafts in docs/launch/ say that the Docker image exists.

### Known limits

- A pattern matches a shape only; check digits are not verified.
- PDF documents are recognised but not read; they need a text-extraction library ([#88](https://github.com/akojif/painfold/issues/88)).
- The German interface text has not been reviewed by a native speaker yet ([#110](https://github.com/akojif/painfold/issues/110)).

## 1.0.0: Launch (2026-12-18)

Stage 6: anyone can try Painfold in 30 seconds, and teams can run it themselves. The demo mode (a finished analysis of 1,000 invented tickets, no key needed), the README with its recording and accuracy numbers, and now a Docker image for self-hosting complete the stage.

### Added

- **Docker image for self-hosting** ([#75](https://github.com/akojif/painfold/issues/75)): `docker build -t painfold . && docker run --rm -p 8080:8080 painfold` serves the site with the same security headers as painfold.com, with the name model and the ONNX runtime inside, so it works offline. The image holds only the static build and the small static server: no `node_modules`, no npm, no sharp or libvips. CI builds the image on every change and checks it: nothing it must not hold, every header against `deploy/headers.ts`, and the security end-to-end test against the running container ([docs/development.md](docs/development.md#self-hosting-with-docker)).

### Known limits

- PDF documents are recognised but not read; they need a text-extraction library ([#88](https://github.com/akojif/painfold/issues/88)).
- Painfold's published accuracy belongs to Claude Haiku 5.5 with prompt version 1; prompt version 2 waits for a human-labelled test run ([#178](https://github.com/akojif/painfold/issues/178)).
- The German interface text has not been reviewed by a native speaker yet ([#110](https://github.com/akojif/painfold/issues/110)).

## 0.5.1: Word documents (2026-12-18)

Stage 5, second part: a Word document (`.docx`) is cleaned from import to download in the browser, with everything it carries besides its text left out and listed. PDF follows once a text-extraction library is agreed on.

### Added

- **Word documents** ([#88](https://github.com/akojif/painfold/issues/88)): a `.docx` opens as paragraphs with their page and heading style, read in the browser without a new dependency (a ZIP reader on the browser's own decompression). The import step lists what the document carries besides its text: the properties that have a value (by name, never the value), comments, tracked changes, headers and footers, images. None of it reaches the cleaned file; the cleaning report lists it by kind and count. The review shows "Paragraph 2" with its page; the cleaned document downloads as text (with a mark where the page changes) or Markdown (headings from the styles). Tracked insertions are kept as text, deletions are dropped.
- **Accuracy on documents:** 36 invented documents composed from the labelled hard cases and test names, built as real `.docx` files with invented properties, a comment and a header, read through the same reader and adapter as in the app: every paragraph read intact and every metadata value kept out of the exported text ([docs/accuracy.md](docs/accuracy.md), the Accuracy page).

### Changed

- The review's words follow the file: rows, turns or paragraphs, in the heading, the drawer, the filter and the table.

### Known limits

- PDF, DOC, ODT and RTF are recognised but not read yet; PDF needs a text-extraction library ([#88](https://github.com/akojif/painfold/issues/88)).
- Images in a document are left out whole; their own metadata is never read.
- The German interface text has not been reviewed by a native speaker yet ([#110](https://github.com/akojif/painfold/issues/110)).

## 0.5.0: Interview transcripts (2026-12-18)

Stage 5, first part: feedback that does not come as a table. Interview transcripts as TXT, VTT and SRT are cleaned from import to download, with the speakers and times kept apart from the text. Documents (DOCX, PDF) follow in the next release.

### Added

- **Transcripts** ([#87](https://github.com/akojif/painfold/issues/87)): a `.vtt`, `.srt` or spoken `.txt` file opens as turns, each with its speaker label and time. The import step asks one thing: replace the speaker names with placeholders (each speaker becomes the same placeholder in every turn, such as `[NAME_1]`, reviewed like any other finding) or keep them (the report can group by speaker). The review shows "Turn 7" with its time; the cleaned transcript downloads as plain text or Markdown in the original order, and the cleaning report lists the turns and the speaker labels replaced. Times never reach the detectors. A `.txt` that reads as a table still opens as a table.
- **Accuracy on transcripts:** 44 invented interviews composed from the labelled hard cases and test names (no new evaluation text), read through the same parser and adapter as in the app and scored by value, with the speaker labels and the turns read intact counted on their own ([docs/accuracy.md](docs/accuracy.md), the Accuracy page).

### Fixed

- The VTT parser dropped everything in angle brackets, so an address written as `<anna@example.com>` vanished from a cue; it now drops only WebVTT's own tags. Found by the transcript evaluation.

### Known limits

- Documents (DOCX, PDF) are recognised but not read yet ([#88](https://github.com/akojif/painfold/issues/88)).
- A plain-text transcript has no cue markers, so a line inside a turn that looks like "Name:" starts a new turn; VTT and SRT carry their structure. The Accuracy page measures both.
- The German interface text has not been reviewed by a native speaker yet ([#110](https://github.com/akojif/painfold/issues/110)).

## 0.4.4: Maintenance (2026-12-18)

Dependencies and tests only; nothing changes for people using Painfold.

### Changed

- Playwright 1.65.2 with its CI image pinned by digest, actions/setup-node 7.2.0, Nuxt 4.7.1, Nuxt i18n 10.8.0, Vue 3.5.47, vue-router 5.7.1, ESLint 10.16, Vitest 5.1.2, vue-tsc 3.4.1 (the open Dependabot PRs, taken through the release branch).
- The audit's picomatch exception is removed: npm no longer reports the advisory for the versions in use ([#167](https://github.com/akojif/painfold/issues/167)).
- The 5,000-row review-warnings test compares its time with a 1,000-row run instead of the clock, so a busy machine cannot fail it ([#219](https://github.com/akojif/painfold/issues/219)).

## 0.4.3: The new look, findings and opportunities (2026-12-18)

Painfold's own visual language and the workspace as a dashboard; the report opens with three findings chosen by the counts and ends its customer profile with the strongest pains and gains as questions for the team's value map; dated prices for every offered provider; the README shows the product as it is, from a recording made by a script. Releases 0.4.2 and 0.4.3 were prepared on 1 December and ship together here. The start page keeps its content and structure. Azure OpenAI leaves the provider list until there is a resource to test it with.

### Added

- **Three findings** at the top of the report: the most frequent pain, the most frequent job, and the theme that grew most between the last two periods (or, without dates, the most frequent gain), as sentences with the counted numbers. Chosen in code, never written by the AI ([core/ai/summary.ts](core/ai/summary.ts)).
- **Opportunities:** the three strongest pains and two strongest gains as "How might we…" questions, each with the theme's texts, share and intensity and a suggested next step (investigate, quick fix, roadmap candidate) from a rule over the counts. Labelled as suggestions: what to build stays with the team. Both sections are in the Markdown export.
- **Dated prices** for the OpenAI, xAI and Mistral models, typed from their price lists on 2026-12-01, so the consent step estimates their cost too and names the list and its date ([#210](https://github.com/akojif/painfold/issues/210), the measured overheads still open).
- **Demo assets** ([#223](https://github.com/akojif/painfold/issues/223)): `scripts/demo-media.ts` records the sample walkthrough in English and German (35 seconds each, attached to this release as `demo-en.mp4` and `demo-de.mp4`) and takes the README screenshots, from the sample file and the stored demo run; the script fails if any request leaves the page.
- **Design rules** ([docs/design.md](docs/design.md), [docs/design/redesign-brief.md](docs/design/redesign-brief.md)): the palette in both themes with every role designed for dark, not inverted; the type scale with Bricolage Grotesque (SIL OFL 1.1, self-hosted) for headings and figures; layered radii; the category colours checked by a unit test for contrast and for distance under protanopia and deuteranopia. A build test fails on any request to another origin.
- **The workspace as a dashboard:** one sidebar for Import, Review, Analyze, Download and Report, with the open file, the steps as rows with done ticks and counts, the page's own groups and the bytes that left the browser. Review shows its findings, reviewed and left as figure tiles; the report opens with the analyzed count and the model, one tile per kind in its colour, and sections as cards with a table or cards view. Below 1,024 px the steps are a row above the page.
- **Start page below the hero** (from 2026-11-30, unreleased until now): the dashed boundary around the live example, the proof lines each linked to the test that checks them, Before Painfold, the principles, the questions, and "How it works" as three steps that stick and stack while scrolling (with reduced motion they scroll normally).
- **Accuracy page:** the figures first, the explanations one click away; the roadmap with a one-line intro; shorter leads on Analyze, Download and the report.
- **Launch kit** in [docs/launch/](docs/launch/): drafts for Show HN, Product Hunt, LinkedIn, Reddit, short posts and the answers to expected questions. Published by nobody but Francis.

### Changed

- **Evaluation plan for prompt v2:** English only for now; GermEval is dropped and German is a follow-up, recorded with the reason in the plan's history ([data/eval/analysis/runs-log.md](data/eval/analysis/runs-log.md)). Prompt v1 stays the default.
- The roadmap's Report item is released with this version.
- The audit's December advisories are fixed: node-tar 8 (by override, for the build tools that pin 7), wrangler 4.176 (ws), vue-i18n 11.5, cross-spawn 7.1.2.

### Removed

- **Azure OpenAI** is not offered until there is a resource of ours to test it with (decided 2026-12-01, [#181](https://github.com/akojif/painfold/issues/181)). Its host leaves the content security policy, which now names exactly Anthropic, OpenAI, xAI, Mistral and Ollama's two local origins ([deploy/headers.ts](deploy/headers.ts)). The research stays in [docs/ai-providers.md](docs/ai-providers.md).

### Fixed

- cross-spawn 7.1.2 for the critical advisory GHSA-ghv9-86vm-4v8m.
- The German Analyze page wrote a `<name>` placeholder literally in the Azure note ([#237](https://github.com/akojif/painfold/pull/237)); the note is gone with Azure.

### Known limits

- The estimate for the OpenAI-compatible providers counts the JSON answer alone; a model that reasons before answering costs more than it says.
- The German interface text has not been reviewed by a native speaker yet ([#110](https://github.com/akojif/painfold/issues/110)).

## 0.4.1: More AI providers (2026-11-30)

The analysis can now run with OpenAI, xAI, Mistral or your own Azure OpenAI resource, with your own key, straight from the browser. Anthropic and Ollama stay as they were, and the cleaning step is unchanged: nothing new leaves the browser before you choose where the cleaned text goes.

### Added

- **Providers:** OpenAI, xAI and Mistral through their OpenAI-compatible APIs, and Azure OpenAI through a resource you name (only `<resource>.openai.azure.com`, nothing else). The models are listed from the provider with your key; Azure takes the deployment name and the model it runs. One request shape for all of them, with strict JSON answers.
- **Where the text goes, stated before sending:** the consent step names the provider, the model and the host, the provider's published terms on training and retention with the date they were checked, and for Mistral asks you to confirm that the account's training setting is off. Browser access is undocumented for OpenAI, xAI and Mistral, and the page says so; a request that is blocked reads differently from a wrong key.
- **Keys per provider**, in memory unless you choose to remember them on this device. The content security policy allows exactly these hosts and no other ([deploy/headers.ts](deploy/headers.ts)).
- **The exported report** names the provider and host the cleaned text went to, in the same words as the consent step.
- docs/privacy.md has a section "Where the cleaned text can go", and llms.txt carries it.

### Fixed

- For a model Painfold has no stored price for, the consent step said the analysis was free; it now says there is no stored price and to check the provider's pricing. Only Ollama is free.
- The provider terms links on the Analyze step are named in the interface language; the German page showed them in English.

### Known limits

- Painfold's published accuracy belongs to Claude Haiku 5.5 with prompt version 1; the other models are not evaluated, and the Accuracy page and the Analyze step say so.
- No stored prices for the OpenAI, xAI, Mistral and Azure models yet, so no cost estimate for them ([#210](https://github.com/akojif/painfold/issues/210)).
- Custom endpoints are not offered on painfold.com; they come with the self-hosted image ([#75](https://github.com/akojif/painfold/issues/75)).
- The German interface text has not been reviewed by a native speaker yet ([#110](https://github.com/akojif/painfold/issues/110)).

## 0.4.0: Segments, trends and export (2026-11-30)

The report now shows where its themes come from and how they change over time, exports what it found, and its demo runs on a larger file. Every number is still counted in code, and nothing new leaves the browser.

### Added

- **Segments:** the strongest jobs, pains and gains by one column of your file at a time (a channel, a plan, a country, a rating), with the count and share per group. One rule for counts everywhere, stated on the page: a group with fewer than 10 texts is merged into Other, and a theme's count within a group is shown from 5 texts. The page says how many texts are hidden, that such counts can sometimes be inferred by subtraction, never the texts, and links to how accurate the analysis is.
- **Over time:** by month, or by week for a short span, from a kept date column: the texts per period, each strong theme's count and share, and what is more frequent than in the period before. A change between two periods, never a forecast.
- **Export:** the themes per text as a CSV, and the report as Markdown, built only from the cleaned text as it was sent, the values you kept, and the counts. Never the original values; a test proves it.
- **The theme drawer** lists a theme's sentiment and type counts as words and numbers.
- **A larger demo:** "See a finished analysis" on the start page shows a stored run on 1,000 invented tickets over ten months, so segments and trends have enough texts. The 200-row sample stays for cleaning, with its own stored run.

### Changed

- Checked short columns (a channel, a plan) count as segments by their cleaned value: a removed finding is a placeholder there and lands in Other, never a heading.

### Known limits

- The analysis prompts are unchanged (version 1), so the measured accuracy still applies; prompt version 2 follows in a later version, after the new test set has been labelled by people and the pre-registered targets are met ([#178](https://github.com/akojif/painfold/issues/178)).
- The German interface text has not been reviewed by a native speaker yet ([#110](https://github.com/akojif/painfold/issues/110)).

## 0.3.2 (2026-11-30)

Small follow-ups to the workspace redesign, the evaluation-text disclosures, and housekeeping. Nothing about what is found, sent or counted has changed.

### Changed

- **Review at 768 px:** below 1,024 px the filters start collapsed to one row, with Show filters, so the table starts higher; the heading says how many filters are on, and Clear filters stays at hand (#189).
- **The roadmap page's "Current version"** now reads the app's own version, so a patch release shows there too.

### Fixed

- **Who wrote the evaluation texts is now stated, on the Accuracy page, in the docs and in llms.txt.** The analysis texts and the personal-data test texts (hard cases, names, long texts and warnings) were written by a Claude model (Claude Opus 5.5) during development, in the same working session that wrote the prompts and the detection rules; before, the page said they were written by "the same person" or "hand-written". The labels were made by people. Both are listed as known weaknesses: the texts are synthetic, so the scores are likely optimistic. Version 0.4 measures the analysis on a separately sourced test set, and an independently written name test set is planned (#82). (#190 for the analysis texts, #191 for the personal-data test texts)

### Housekeeping

- The dependency audit's picomatch exception is extended to 1 January 2027, with the same reasoning: no fixed release exists yet (#188, #167).
- Playwright 1.65.1, with the matching browser image in CI (#193), and dependency updates (#195).
- The v0.4 analysis test set is pre-registered before any test text exists: sources, split, handling, measures and targets (#192).

## 0.3.1: Workspace redesign (2026-11-20)

Import, Review, Analyze and Report now work as one workspace: a top bar with the four steps, the page's context and filters at the side, tables you can sort, and details in a panel beside them. Nothing about what is found, sent or counted has changed.

### Changed

- **One workspace with a top bar.** Once a file is open, a top bar shows Painfold, the four steps (Import, Review, Analyze, Report) and the language, theme, "What leaves your browser" and Start over controls.
  - Each step is a link once it can be reached, and says what it holds now: how many findings are left, an analysis running, how many themes.
  - Steps you have finished are marked done.
  - The demo report shows the steps too, without claiming an import.
- **Import:** a sidebar with the file, its rows and columns, and what happens to each column, next to the column table and the preview.
- **Review:** a filter sidebar (type, status, warnings) with counts, and a sortable table with one row per distinct value. A value's details open in a panel beside the table: where it appears and the decision. N and P move through the values the filters show.
- **Analyze** comes in two steps:
  - first, where the analysis runs; once the connection test works, it shows as connected, with Change and Disconnect;
  - then, check and send. The cleaned texts that will be sent open in a panel on request instead of a long list, and the privacy notice sits in the sidebar.
- **Report:** jobs, pains and gains as tables (theme, texts, share, intensity). A theme's quotes and all its texts open in the panel. The sidebar has the sections with their counts and the cleaned file.
- **Charts:** the report's share bars and the Accuracy page's bars are drawn the same way, in colours checked for contrast in light and dark. Every bar has its number written beside it, and a bar below its target also says "below target" in words.
- **Roadmap page** (/roadmap/): released versions, what is being built now, what comes next and later, and ideas, each linked to its issue or release.
- **No sideways scrolling at 768 px**, the narrowest width the working flow supports, in English and German. After an analysis, the top bar rounds the bytes sent to kB so the German steps still fit; screen readers hear the exact count.

### Fixed

- **Opening a step directly with nothing open** (a shared link, a bookmark, a reload of Review, Download, Analyze or Report) no longer shows the step for a moment before the start page. The served pages hold nothing of the step, and the start page it leads to is laid out as on a fresh load: before, it could keep the step's layout, squeezing the headline to one word per line.

### Documentation

- **Security policy** (SECURITY.md): how to report a privacy leak or security problem privately, and what counts.
- **How we prove it** in docs/privacy.md: a data-flow diagram, each privacy claim with the test that checks it, and what Painfold doesn't protect against.
- **Feedback** (docs/feedback.md): no analytics or tracking, what the host sees, and where to ask questions and share ideas (GitHub Discussions).
- Contributing guide, issue templates with a warning never to paste real personal data, and a quick start in the README.
- **painfold.com/llms.txt**: what Painfold is, its privacy model, accuracy and roadmap, built from the site's own sources.

### Known limits

- The analysis prompts, parsing and scoring are unchanged from 0.3.0, so the measured accuracy still applies.
- The German interface text has not been reviewed by a native speaker yet ([#110](https://github.com/akojif/painfold/issues/110)).

## 0.3.0: Jobs, pains and gains (2026-11-18)

Painfold now finds what your customers are trying to get done, what hurts and what they wish for, with an AI you choose. Only cleaned text is sent, after you have seen exactly what goes, and every count and quote in the report is checked in code.

### Added

- **Analysis** of the cleaned feedback into customer jobs, pains and gains, each with sentiment and type (bug, feature request, question, praise, complaint, other). Texts are sent in batches, and every answer is checked before it is used.
- **Your choice of AI:** your own Anthropic API key, sent straight from your browser to Anthropic and held in memory unless you choose "Remember on this device", or a local model with Ollama, where nothing leaves your machine.
- **What will be sent, before it is sent:** the consent step shows every cleaned text, the instructions and the number of items, with a download of exactly what goes.
- **The first report:** ranked jobs, pains and gains with counts, share, intensity and two to three quotes each. Counts are computed in code from the tagged texts, never by the AI, and every quote is verified to exist word for word in the cleaned text.
- **Demo mode:** a stored real run on the sample file, replayed without a request or an API key.
- **Warnings for text that could identify someone** together with other details: exact ages, "the only …", job titles with a place, and roles held by one person. They are shown in the review and never removed on their own. (Announced for 0.2.1, released here.)
- **The flow** is Import, Review, Analyze, Report.
- **Accuracy for the analysis** on the Accuracy page and in docs/accuracy.md, with its known weaknesses.

### Changed

- Every file becomes a list of feedback items behind the existing screens, so detection, review and export no longer depend on rows and columns. This prepares transcripts and documents (v0.5).
- On a phone, the start screen explains what Painfold does; the tool itself needs a screen 768 px or wider.
- "What Painfold does" is a full-width strip on the start page, with statuses from the roadmap.
- Page and section headings are set in Sora; text stays in Geist.
- The footer is one identical line on every page, and the start page states the privacy promise less often.
- The name model downloads from a copy in a GitHub release first, and retries when Hugging Face is busy.
- The README is shorter; the details moved into docs/.

### Measured

- Analysis, on the test split (60 hand-labeled texts per language), run once with the plan published beforehand, and with each theme Painfold found matched to the labels by hand: under the right theme, Painfold finds 88 % of jobs, 77 % of pains and 64 % of gains, and 58 %, 68 % and 47 % of what it reports match the labels (both languages together). Sentiment is right for 88 % of texts, type for 92 %, and 100 % of quotes were found word for word. Details: docs/accuracy.md and the Accuracy page.
- Warnings for text that could identify someone, on a small hand-written test split: every labeled warning found, and no wrong warning.

### Known limits

- Gains are the weakest kind: wishes phrased as a question or as something missing are missed, and general praise is sometimes counted as a gain.
- Painfold reports more jobs than people labeled, and its themes are often broader than the labeled ones.
- Results vary between two runs on the same texts, and the model takes no temperature setting that could reduce this.
- The sample is small, and the German labels were made with the English labels available. All known weaknesses, with numbers, are on the Accuracy page.
- The German interface text has not been reviewed by a native speaker yet ([#110](https://github.com/akojif/painfold/issues/110)).

## 0.2.0: Names (2026-11-12)

Names and places are found too, with a model that runs in your browser, and the interface is in English and German. Nothing is uploaded.

### Added

- **Names and places**, found by a multilingual name model (Davlan/distilbert-base-multilingual-cased-ner-hrl, AFL-3.0) in your browser, plus rules for names after greetings, titles, thanks, sign-offs and introductions, with a first-name list covering 13 communities living in Austria. Long texts are checked in full, in overlapping parts.
- **The name model download** is explained before it starts, with its size (152 MB). It comes from Painfold's own site, hash-checked, shows progress with Cancel, is kept in the browser and can be removed; offline, failure and full-storage cases are handled, and the rules keep working without it.
- **Names in the background:** rule findings can be reviewed at once while names arrive, without moving focus; the download waits until names are checked, and Stop asks first. The cleaning report says whether names were checked.
- **German interface** under /de/, with a language switch that keeps your work.
- **Accuracy page** in the app (/accuracy/): how well every kind of personal data is found, names per language and per name-origin group, names in long texts, the known gaps, and the model's licence.
- **Drop a file anywhere**, on any step. Documents and transcripts (DOCX, PDF, VTT, SRT and more) get a note that they are on the roadmap; other file types say which files work.
- **Start over** from any step, with a question first when work would be lost, and the browser's own warning when closing the tab mid-review.
- **On a phone**, the start screen explains Painfold and suggests a bigger screen; Copy link or Continue anyway.
- **The example** on the start screen reveals what each placeholder replaced, on hover, focus or tap.

### Changed

- **New address: [painfold.com](https://painfold.com).** The site is now hosted on Cloudflare, with the same security headers; painfold.vercel.app no longer works. Page addresses end in a slash (/roadmap/, /de/), and the address without it redirects there.
- Back on the column step, the review and its decisions are kept; changing column choices asks before resetting them.
- Messages about files that did not open are toasts, so nothing on the page moves.
- Links no longer end in arrows; the footer says "Built by Francis Akoji".

### Measured

- Names on the hand-written test split, measured in the browser once after tuning: 97 % removed (German 0.98, English 0.96), at least 92 % in every one of 13 name-origin groups, against a target of 90 %. Without the first-name list: 90 %. Details and known gaps: docs/accuracy.md and the Accuracy page.
- Names in a 5,000-row file are checked in 70 to 115 seconds with the model in the browser.

### Known limits

- Lowercase nicknames that are not on the first-name list, names at the very start of a sentence without a greeting, some multi-part names and particles ("Saif ur Rehman"), and small towns can be missed; see the known gaps.
- Names are not checked on small screens, where the model is not offered.
- Warnings for indirect identifiers (job title plus small town, exact ages, rare roles) follow in v0.2.1.
- The German interface has not been reviewed by a native speaker yet; that review follows in v0.2.1.

## 0.1.0: Clean (2026-11-09)

The first release: remove personal data from a feedback file in the browser and download the cleaned file. Nothing is uploaded.

### Added

- **Import** CSV (any common delimiter and encoding, including German Excel exports) and XLSX files, with a sheet picker for workbooks. Files are read in the browser; a bundled sample of 200 made-up support tickets is available.
- **Column step:** choose per column whether it is checked, kept as is or dropped. Columns that look personal are dropped by default and their sample values are masked; empty columns are kept. The feedback column is guessed and can be changed in place. A column kept as is that holds personal data gets a warning with the count and a one-click fix.
- **Detection**, in a Web Worker, of email addresses, phone numbers (Austrian, German and international), IBANs (mod-97), card numbers (Luhn and network prefixes), Austrian SV-Nummern (official check digit), Austrian and German VAT IDs, links, IP addresses, dates of birth (with context), street addresses and postcodes, in German and English. Numbers are found with spaces, dashes or dots between groups, as people write them.
- **Review:** every value once, grouped by type, or every row as written. Remove or keep a value everywhere with one key (R, K), remove all of a type, undo (Z), and mark missed text (M); possible forms of marked names are flagged. Consistent placeholders such as `[EMAIL_3]`.
- **Download** the cleaned CSV (data only, with protection against formula injection) and a separate cleaning report.
- **Privacy:** a strict Content-Security-Policy, no cookies, no analytics, and a "What leaves your browser" panel that lists every network request. The only stored setting is the theme.
- **Interface:** light and dark themes (or follow the system), full keyboard operation of the review, reduced motion respected, tested at 320px wide.
- **Roadmap page** in the app: what v0.1 does and what comes next, kept in step with ROADMAP.md by a test.
- **A 404 page** for unknown addresses, with a real 404 status.
- **Measured quality:** detection recall and precision per type and language on a generated set and on hand-written hard cases, published in docs/accuracy.md and checked in CI; a 5,000-row file is cleaned in about 1.5 seconds.

### Known limits

- Names and places are not detected yet (v0.2). Look for them in the review and mark them with M.
- Email addresses spelled out to fool spam filters and English addresses that start with a flat number are missed; see docs/accuracy.md.
- Rarely, a document number written like an SV-Nummer with a dash (`2024-010106`) is removed as one.
