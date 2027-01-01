# Product Hunt

## Name

Painfold

## Tagline (60 characters at most; this is 58)

Find what hurts your customers, without exposing who they are

## Description (260 characters at most; this is 249)

Painfold removes names, emails, phone numbers, IBANs and more from a customer feedback file, in your browser, with nothing uploaded. Then, with your own AI key, it finds your customers' jobs, pains and gains, counted in code, quoted word for word.

## Topics

Privacy, Customer feedback, Product management, Open source, Developer tools

## Maker's first comment

Hi, I'm Francis, and I built Painfold on my own.

The problem: the feedback that would tell a team what to build next sits in exports from the help desk, the survey tool and the app store, with names, emails and phone numbers in the text. Pasting that into an AI is not allowed, and reading a thousand tickets by hand finds the loudest complaints, not the most frequent ones.

What Painfold does:

1. Clean. Open a CSV or Excel file, an interview transcript, a Word document or a PDF. Painfold finds the personal data in it, in German and English, and replaces each value with a placeholder. You review every finding and get the cleaned file back in the format you opened. The file never leaves your browser: there is no server, and a test proves it on every change to the code.
2. Find. With your own API key (Anthropic, OpenAI, xAI, Mistral) or Ollama on your computer, the cleaned text is tagged with jobs, pains and gains. You see exactly what is sent before anything leaves.
3. Read. The report ranks the themes with quotes, shows where they come from (a channel, a plan, a country) and how they change over time, and exports as CSV and Markdown. Every number is counted in code.

How well it works is measured and published: on 2026-11-30, 97 % of test names removed, at least 96 % of the values in the hard cases, 77 % of pains found (numbers from the Accuracy page; check the page on the day of posting). The known gaps are listed next to the numbers.

Open source (MIT), no analytics, no cookies. The cleaning is free and needs no account; the analysis costs what your provider charges you.

I would like to know which kinds of personal data you meet in feedback that Painfold does not cover yet.

## The usual questions, with answers

**Is my data safe?** Your file stays in your browser. Nothing is uploaded during cleaning; a test fails the build if any request leaves the page. For the analysis, only the cleaned text you have reviewed goes to the AI provider you chose, straight from your browser with your key. docs/privacy.md lists every claim with the test behind it.

**Which AI does it use?** The one you choose: Anthropic, OpenAI, xAI or Mistral, or Ollama on your computer. The published accuracy numbers belong to Claude Haiku 5.5.

**Which files does it open?** CSV, TSV and Excel (.xlsx), Word (.docx) and PDF, and transcripts as TXT, VTT or SRT. Excel, Word and PDF files come back in their own format, written new from the cleaned text, without the original layout. Scanned PDFs need text recognition first.

**Does it work in German?** Yes: German and English, mixed text included, with Austrian formats (social security numbers, VAT IDs, phone numbers).

**Is it free?** Cleaning is free and open source. The analysis uses your own API key, billed by your provider, or Ollama at no cost.

**Can we self-host it?** Yes. It is a static site, so it runs anywhere that serves files, and there is a Docker image with the name model inside that works offline (two commands, in the README).

**How accurate is it?** Published per type on painfold.com/accuracy, with confusion tables and known gaps. A missed name is worse than an extra placeholder, so the detectors lean towards finding more, and you review every finding.
