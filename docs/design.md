# Design rules

How Painfold's interface is designed and written, so that every page looks and reads like the same product. The hard rules on privacy and evaluation live in [privacy.md](privacy.md) and [accuracy.md](accuracy.md); nothing here loosens them.

## The split: public pages show and link, docs explain and prove

- **Public pages** (the start page, the roadmap, the top of the Accuracy page, the 404) show the product and link to the proof. One idea per section; at most one or two short sentences of running text per section besides headings, captions and labels; a visual for every section.
- **Docs and the Accuracy page** explain and prove: the tests behind each privacy claim, the measured numbers with their confusion tables, the known gaps.
- **Honesty is unchanged.** Every claim on a public page matches the code and the stored results exactly. Its proof is one click away as a small link ("Checked by a test"), never a paragraph on the page. Every number shown comes from a script or a stored result, never typed by hand.
- **The privacy message is said once per page**, strongly, with its proof links. The header's "What leaves your browser" indicator carries it on every page.

## Visuals

- Every section has one: a live demo element (the ticket cleaning itself), real product UI with invented data, a diagram or a chart. No section is text only.
- Every visual has a text alternative: the numbers in a table or a one-sentence description for screen readers.
- Invented data says so ("An invented example"). Real numbers link to where they are measured.
- **Category colours** for jobs, pains and gains are tokens (`--color-jobs`, `--color-pains`, `--color-gains`), the same in every chart, bar, dot and tag, with light and dark values that keep 3:1 against the canvas and the surface and stay apart from each other for colour-blind readers (checked in `tests/unit/design-tokens.test.ts`). Colour never carries meaning alone: a label or a heading always names the category.
- The other colours keep their one meaning each: the accent for actions and focus, red for errors and risk, amber only for personal data waiting for review, near-black for placeholders.

## Word budget

Visible words in the page's main content, with disclosures collapsed, in English and German, checked by an end-to-end test:

| Page | Budget |
|---|---|
| Start page | 370 |
| Roadmap, above the columns | 150 |
| Accuracy page, above the tables | 150 |
| 404 | 60 |

## Motion

- Motion where it explains something: a value turning into its placeholder, steps stacking while scrolling, a popover growing from its trigger. Never as decoration.
- Every animation has a `prefers-reduced-motion` fallback: the change happens instantly (opacity at most) or the page simply scrolls.
- Only `transform`, `opacity` and `clip-path`; transitions over keyframes for anything that can be interrupted; `--ease-out` for entrances and feedback, `--ease-in-out` for movement on screen, never ease-in. Durations: press 100 to 160 ms, small popovers 125 to 200 ms, panels and dialogs 200 to 300 ms. Actions repeated many times a session get no animation or a nearly instant one.

## Type, space and edges

- Geist for the interface, Geist Mono for placeholders, key caps, counts in tables and other tokens, Bricolage Grotesque for page and section headings and big figures. All self-hosted. Sizes from the scale in `app/assets/css/main.css`; line length under 80 characters; sentence case; tabular numbers wherever numbers line up.
- Hairline borders over shadows; depth only for something genuinely raised. Radii: 6 px for controls and panels, 4 px for small elements, full only for status dots.
- Every interactive element responds: hover (behind `(hover: hover) and (pointer: fine)`), a visible focus ring, `scale(0.97)` on press.

## Writing

- Plain language, sentence case, "Sie" in German. Buttons say what happens ("Analyze 1,284 items"), never "Ask AI".
- No "AI-powered", "unlock", "supercharge", "seamless"; no AI persona, no chat interface.
- German texts are written with the English and listed for review before a release (#110).

## Never

Gradients as decoration (the start page's one hero light is a token and the exception), glassmorphism, purple-blue "AI" palettes, sparkle icons, robot or brain imagery, emoji in the interface, all-caps eyebrow labels, middle-dot meta strings, arrows on links or buttons, identical rounded cards with soft shadows, fade-and-slide-up on every section, `transition: all`, `ease-in`, external fonts, images or scripts.
