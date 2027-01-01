# How Painfold works

Painfold turns customer feedback into an evidence-backed customer profile: the jobs customers are trying to get done, their pains and their gains. Personal data is removed in your own browser before any AI sees it, including German-language and Austrian data. The interface is in English and German ([painfold.com/de/](https://painfold.com/de/)).

[Try it at painfold.com](https://painfold.com), with your own file or the built-in sample of 200 made-up support tickets.

## Cleaning a file

Painfold removes personal data from a CSV or XLSX file, an interview transcript (TXT, VTT or SRT), a Word document (DOCX) or a PDF, in your browser, and lets you download the cleaned file. An Excel file comes back as an Excel file with one sheet, the cleaned table; cells that look like formulas are stored as text, and CSV is offered too. A Word document is read as paragraphs with their page; its properties, comments, tracked changes, headers, footers and images never reach the cleaned text, and the cleaning report lists them by kind. A PDF is read the same way, with pdf.js (Mozilla, Apache-2.0), which is loaded from Painfold's own site when you open a PDF. A PDF only stores pieces of text and their positions, so Painfold puts the lines and paragraphs back together; its headers and footers are part of that text and are checked with it. Properties, comments, form fields, attached files and images are left out and listed. A scan has no text to read: Painfold says so, and names the number of pages without text in a mixed file. The cleaned document downloads in the format you opened, and as PDF, Word, text or Markdown. The PDF and Word files are written new from the cleaned text, so nothing of the original file is in them: the paragraphs and pages stay, the layout does not. In the PDF, emoji and letters outside the Western European alphabets are placed as small pictures that still copy as text; scripts that join their letters, such as Arabic, are better downloaded as text. A transcript is read as turns: the speaker labels become placeholders (or stay, if you choose), the times are never checked, and the cleaned transcript downloads as text or Markdown.

- Finds email addresses, phone numbers (Austrian, German and international), IBANs, card numbers, Austrian social security numbers (SV-Nummer), VAT IDs, links, IP addresses, dates of birth, street addresses and postcodes, in German and English.
- Finds your company's own identifiers (customer numbers, contract IDs, ticket numbers) by patterns you write on the import step, as a plain example (`KD-#####`) or a regular expression; their findings are named after the pattern and get a placeholder made from its name, such as `[CUSTOMER_NUMBER_1]`. Patterns are not measured on the Accuracy page: a pattern finds exactly what you wrote.
- Finds names and places with a name model that runs in your browser. It is downloaded once (153 MB, only when you ask), from this site, and kept in the browser until you remove it. Names are checked in the background while you review the other findings.
- You choose per column what is checked, kept as is or dropped, then review every finding by value or by row, and mark anything that was missed.
- Needs a screen at least 768 pixels wide (a laptop or desktop). On a phone, Painfold shows what it does: the start screen, roadmap and accuracy page read fine, and the tool itself opens on a bigger screen.
- The same value always gets the same placeholder, such as `[EMAIL_3]`.

## Exporting the report

The report exports the themes per text as a CSV and the whole report as Markdown, and since v1.3 the themes as files for the tools a team tracks its work in. Both hold one row per theme with at least 5 texts (the report's rule for a count), built from the counts, the intensity, up to three verified quotes with their rows, and for pains and gains the "How might we" question and the suggested next step; never the original values.

- **Jira:** the columns its CSV importer maps by name, in any instance language: `Summary` (the theme), `Issue Type` (Task), `Description` (the kind with its numbers, the question, the next step, the quotes), `Labels` (`painfold`, the kind, the step), `Priority` from the intensity (strong → High, moderate → Medium, mild → Low). If your project uses other field names, map the columns in the importer's second step.
- **Notion:** imports as a database. The first column, `Name`, is the title; `Kind`, `Texts`, `Share`, `Intensity`, `Next step`, `Quotes` and `Question` become text properties you can retype after the import.

Nothing is sent to Jira or Notion: both are downloads.

Names and places are new in v0.2. Finding customer jobs, pains and gains is new in v0.3. See the [roadmap](../ROADMAP.md) and the [changelog](../CHANGELOG.md).

What you download, and what Painfold stores, is in [privacy.md](privacy.md). The AI providers for the analysis are in [ai-providers.md](ai-providers.md).

## Screenshots

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="media/review-dark.png">
  <img alt="The review step: the steps and filters in the sidebar, the findings as three figures, the values in a table with their status, and the selected value on the right with Remove and Keep and the row it appears in" src="media/review-light.png">
</picture>

| | Light | Dark |
| --- | --- | --- |
| Start | ![Start screen, light](media/start-light.png) | ![Start screen, dark](media/start-dark.png) |
| Columns | ![Column step, light](media/columns-light.png) | ![Column step, dark](media/columns-dark.png) |
| Review | ![Review step, light](media/review-light.png) | ![Review step, dark](media/review-dark.png) |
| Report | ![The demo report, light](media/report-light.png) | ![The demo report, dark](media/report-dark.png) |
| Accuracy | ![Accuracy page, light](media/accuracy-light.png) | ![Accuracy page, dark](media/accuracy-dark.png) |
