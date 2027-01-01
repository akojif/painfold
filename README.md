# Painfold

Find what hurts your customers, without exposing who they are. **[painfold.com](https://painfold.com)**

Painfold turns support tickets, surveys, reviews and interviews into a customer profile (the jobs, pains and gains of the Value Proposition Canvas). Personal data is removed in your browser first; only cleaned text you have reviewed ever reaches an AI, and only the one you choose.

![The sample flow in 35 seconds: the start page, the sample file opened, personal data found, one value removed in the review (it turns into its placeholder), the cleaned file downloaded, the Analyze step with the stored demo run, the report with its jobs, pains and gains, segments and trends, and the report downloaded as Markdown. The sidebar's "What leaves your browser" counter stays at 0 bytes throughout.](docs/media/demo.gif)

## Try it

- **See the demo report:** [painfold.com/demo](https://painfold.com/demo/) opens a finished analysis of 1,000 tickets (invented, German and English). No key, nothing sent.
- **Clean your own file:** [painfold.com/app](https://painfold.com/app/). Open a CSV, Excel, transcript (TXT, VTT, SRT) or Word file, review every finding, and download the cleaned file with its cleaning report. No key needed.
- **Analyze:** on the Analyze step, use your own API key (Anthropic, OpenAI, xAI or Mistral) or a local model with Ollama; the step shows how to set each one up.

What happens in each step: [docs/how-it-works.md](docs/how-it-works.md).

## Privacy

- Your file never leaves your browser; there is no server that receives it. Every end-to-end test fails if a page contacts another site.
- No cookies, analytics or tracking.
- Only cleaned text you have reviewed is sent, straight from your browser to the AI you chose.

The claims and the tests behind them: [docs/privacy.md](docs/privacy.md). What is stored in your browser and who is responsible: [painfold.com/imprint](https://painfold.com/imprint/). Report a problem privately: [SECURITY.md](SECURITY.md).

## Accuracy

97 % of test names are removed, at least 92 % in every name-origin group. The analysis finds 77 % of the pains and 64 % of the gains customers mention under the right theme. The test texts are synthetic, so read these as optimistic: [painfold.com/accuracy](https://painfold.com/accuracy/) and [docs/accuracy.md](docs/accuracy.md).

## Self-host or run locally

```sh
docker build -t painfold . && docker run --rm -p 8080:8080 painfold   # the whole app, offline, on :8080
```

Step by step, with a local model: [painfold.com/self-host](https://painfold.com/self-host/). To develop, with Node 24 (`.nvmrc`): `nvm use && npm install && npm run dev`. Tests, build, CI and hosting: [docs/development.md](docs/development.md).

## Status

Version 1.5 (released 2026-12-19, [changelog](CHANGELOG.md)): cleaning, names, analysis, the report with segments, trends, comparisons and exports, transcripts and Word documents, your own identifiers, a Docker image, and the website. Planned next: better name detection ([#82](https://github.com/akojif/painfold/issues/82)) and PDF documents ([#88](https://github.com/akojif/painfold/issues/88)). [Roadmap](https://painfold.com/roadmap/).

## Links

[Contributing](CONTRIBUTING.md) · [Discussions](https://github.com/akojif/painfold/discussions) · [AI providers](docs/ai-providers.md) · License: [MIT](LICENSE) (fonts: Geist and Geist Mono, SIL Open Font License 1.1, in `app/assets/fonts/`)
