# Reddit

Read each subreddit's rules before posting; several require flair, forbid self-promotion on certain days, or ask for a text post rather than a link. Post as a text post with the link inside, and stay in the thread for the day.

## r/ProductManagement

Title: I built a free tool that turns a support export into jobs, pains and gains, after removing the personal data in your browser

Text:

The exports we get from the help desk and the survey tool are full of names and emails, so they never reach an AI, and reading them by hand finds the loudest complaints rather than the frequent ones. I built Painfold to fix the first half of that problem and then do the second.

It opens a CSV or Excel file, an interview transcript, a Word document or a PDF in your browser, finds the personal data (names, emails, phone numbers, IBANs, addresses, in German and English), replaces each value with a placeholder, and lets you review every finding. The cleaned file comes back in the format you opened. Nothing is uploaded; there is no server. Then, with your own AI key or a local model, it tags each text with the customer's jobs, pains and gains, counts them in code, and shows where each theme comes from (channel, plan, country) and how it changes over time. Quotes are verified word for word before they appear. The report exports as CSV for Jira or Notion, or as Markdown.

It fills the customer side of the value proposition canvas; the value map stays with the team. Accuracy is measured and published with the known gaps (painfold.com/accuracy). Open source, MIT, free; the analysis costs what your provider charges.

There is a built-in example with invented tickets if you want to see the report without a key: painfold.com

What would you need the report to answer that it does not yet?

## r/CustomerSuccess

Title: A way to analyse support tickets with an AI without handing it your customers' names

Text:

If you have wanted to run your tickets through an AI to see what people actually struggle with, but could not because of the names and emails in them: Painfold removes the personal data first, in your browser, and shows you every finding before you download the cleaned file. There is no upload and no server.

After that, with your own API key (or a local model), it sorts the cleaned feedback into what customers are trying to do, what frustrates them and what they wish for, with counts made in code and quotes checked word for word. The report shows which channel or plan a theme comes from and whether it is growing.

It is free and open source. The detection is measured and published, with the known gaps, at painfold.com/accuracy. The built-in example shows the whole thing without an account: painfold.com

I would like to know which kinds of personal data show up in your tickets that it should catch and does not.

## r/privacy

Title: Painfold: remove personal data from customer feedback files in the browser, with the privacy claims tested in CI

Text:

I built a static web app that finds and removes personal data in customer feedback (CSV, Excel, Word, PDF and transcripts): names and places through a multilingual NER model running in the browser (transformers.js, served from the site, pinned by hash), and emails, phone numbers, IBANs (mod-97), card numbers (Luhn), Austrian social security numbers (checksum), VAT IDs, URLs, IPs, addresses and dates of birth through validated rules. German and English.

The privacy design, with the test behind each claim:

- There is no server that receives the file. The content security policy's connect-src names only the site and the preset AI endpoints.
- An end-to-end test cleans a file from import to download and fails on any request that is not a GET for the site's own files. Every end-to-end test fails if the page contacts any other origin.
- Excel, Word and PDF files are written new from the cleaned text, never edited, so properties, comments, tracked changes and hidden sheets of the original are not in them. The cleaning report lists what a document carried, by kind.
- The analysis is optional. Only the cleaned text you reviewed is sent, straight from the browser to the provider you chose with your own key, after a consent step that shows the exact payload. Ollama keeps it on your machine.
- No analytics, no cookies, no third-party scripts, self-hosted fonts, no NEL or Report-To headers.

docs/privacy.md in the repository lists every claim with its test. MIT. I would welcome a critical read of the policy and the tests: github.com/akojif/painfold

Limits, stated on the site: detection can miss values, so you review every finding; the accuracy page publishes the numbers per type and the known gaps.
