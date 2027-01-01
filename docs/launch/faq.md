# Answers to the questions that will come

To paste from, in replies. Each answer says where its proof is. Numbers are those of 2026-11-30; check the Accuracy page before quoting them.

**Does my file leave my browser?** No. There is no server that receives it. The site's content security policy allows requests to no host but the site itself and the AI endpoint you choose. An end-to-end test cleans a file from import to download and fails on any request that is not for the site's own files. Proof: docs/privacy.md, "How we prove it".

**Which files does it open, and what do I get back?** CSV, TSV and Excel (.xlsx), Word (.docx) and PDF, and interview transcripts as TXT, VTT or SRT. Excel, Word and PDF files come back in the format you opened; they are written new from the cleaned text, so the paragraphs, pages and table cells stay and the original layout does not. Properties, comments and tracked changes are left out and listed in the cleaning report. A scanned PDF has no text to read: run text recognition on it first. Proof: docs/how-it-works.md.

**Does it work on a phone?** The site does, and the demo report can be read there. Working on a file needs a screen at least 768 pixels wide.

**What is sent to the AI?** Only the cleaned text you have reviewed, under short ids, after you pressed Send. Not your file, not the removed values, not the column names, not short values such as a channel or a plan. The consent step shows the exact payload before sending, and the "What leaves your browser" panel lists every request. Proof: tests/e2e/consent.spec.ts, tests/unit/payload.test.ts (a mutation check switches redaction off and must then find the leak).

**Which AI providers?** Anthropic, OpenAI, xAI or Mistral, each with your own key straight from the browser; or Ollama on your computer, where nothing leaves. The consent step names the provider's published terms on training and retention with the date they were checked. Browser access is undocumented for OpenAI, xAI and Mistral, and the page says so.

**How accurate is it?** Measured on a labelled set of invented feedback and published per type with confusion tables and known gaps at painfold.com/accuracy. On 2026-11-30: 97 % of 325 test names removed, at least 92 % in each of 13 name-origin groups; at least 96 % of the values removed in the hard cases, in each language; 77 % of pains found by the analysis (Claude Haiku 5.5, prompt version 1). The evaluation texts were written by a Claude model during development, which likely makes the scores optimistic; an English test set of real, published complaints comes next, labelled by hand (planned for 15 January 2027); its plan is pre-registered in the repository.

**What does it miss?** The Accuracy page lists the known gaps: nicknames after a greeting that are not on the first-name list, names at the start of a sentence, some multi-part names, small towns next to a name, spelled-out emails, English addresses starting with a flat number. Anything missed can be marked in the review with one key.

**German and Austrian data?** Yes: German and English text, mixed is normal. Austrian social security numbers (with their checksum), VAT IDs, German and Austrian phone formats, postcodes and street addresses, dates of birth, and names from 13 name-origin groups in the test set.

**Is it GDPR compliant?** It removes the personal data a reviewer approves, in the browser, and never stores or transmits the file. Whether a use is compliant depends on the use; the tool cannot promise that. What it promises is listed with its tests in docs/privacy.md.

**Is it free?** Cleaning is free, open source (MIT), and needs no account. The analysis uses your own API key, billed by your provider, or Ollama at no cost. Painfold has no pricing and no telemetry.

**Can we self-host it?** Yes. It is a static site that runs anywhere that serves files; the CSP and security headers are documented in docs/development.md. There is also a Docker image: `docker build -t painfold . && docker run --rm -p 8080:8080 painfold` serves the site with the same headers as painfold.com, with the name model inside, so it works offline and holds no `node_modules`.

**Why placeholders like [NAME_1] and not just deletion?** Consistent placeholders keep the text readable and keep the same person as the same placeholder within a row, so the analysis and the quotes still make sense.

**Which model finds the names?** Davlan/distilbert-base-multilingual-cased-ner-hrl (AFL-3.0), served from the site, run in the browser, pinned by hash and checked at build time. Its training data includes CoNLL-2003, whose licensing is a gray area for models trained on it; the Accuracy page says so.

**Who made it?** Francis Akoji, on his own, as an open-source portfolio project. The German interface text has not yet been reviewed by a native speaker (issue #110 in the repository).
