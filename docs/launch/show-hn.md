# Show HN

Title (80 characters at most on HN; this is 74):

    Show HN: Painfold – Remove personal data from customer feedback, in the browser

Alternative, if the first is taken or reads flat:

    Show HN: Painfold – Find what hurts your customers without exposing who they are

URL: https://painfold.com

## Text (Show HN posts with a URL get no body; this is the first comment)

Painfold takes customer feedback (support tickets, survey comments, reviews as CSV or Excel; interview transcripts; Word and PDF documents), finds the personal data in it (names, emails, phone numbers, IBANs, Austrian social security numbers, addresses, dates of birth, and more) and replaces each value with a placeholder like [NAME_1]. You review every finding, then download the cleaned file, in the format you opened. All of that runs in the browser: there is no server that receives the file, and the site's content security policy allows requests to no host but the site itself and, if you choose one, your own AI provider.

The analysis is optional. With your own API key (Anthropic, OpenAI, xAI or Mistral) or Ollama on your machine, the cleaned text goes straight from the browser to that provider, which tags each text with the customer's jobs, pains and gains. Every count in the report is made in code, and every quote is checked word for word against the cleaned text before it is shown.

Some details that may interest this crowd:

- Names and places come from a multilingual NER model (distilbert, AFL-3.0) that runs in the browser with transformers.js, served from the site, pinned by hash. German and English, mixed text is normal; Austrian formats are covered.
- The rule-based detectors validate what they find: IBAN mod-97, Luhn for card numbers, the checksum of Austrian social security numbers. Order numbers that look like phone numbers are the kind of false positive the tests cover.
- Accuracy is measured on a labelled set of invented feedback and published per type on the Accuracy page, with the confusion tables and the known gaps. On 2026-11-30: 97 % of 325 test names removed, at least 92 % in each of 13 name-origin groups; at least 96 % of the values removed in the hard cases, in each language; 77 % of pains found by the analysis (Claude Haiku 5.5, prompt version 1). The evaluation texts were written by a Claude model during development, which the page says, and which likely makes the scores optimistic; an English test set of real, published complaints comes next, labelled by hand (planned for 15 January 2027).
- Excel, Word and PDF files are written new from the cleaned text instead of edited, so the original's properties, comments, tracked changes and hidden sheets cannot be left behind. The price: the original layout is not kept.
- Every privacy claim has a test: an end-to-end test cleans a file from import to download and fails on any request that is not for the site's own files; every end-to-end test fails if the page contacts any other origin. docs/privacy.md lists each claim with its test.
- Static site (Nuxt, Tailwind), MIT, no analytics, no cookies, self-hosted fonts. A Docker image for self-hosting: the static build and a small static server with the same headers, the name model inside, no node_modules.

I built it because the feedback that would answer "what should we build next" usually sits in exports full of names, and pasting that into an AI is not allowed. I'd like to hear where the detection misses on your data (invented data, please) and what you'd want the report to answer.

## Things not to say

- Do not call it GDPR compliant. It removes personal data a reviewer approves; what counts as compliant depends on the use.
- Do not quote accuracy from memory; copy the numbers from the Accuracy page on the day.
- Do not say "nothing leaves your browser" without the qualifier: nothing leaves during cleaning; the analysis sends cleaned text to the provider you choose.
