# Design rules

How Painfold's interface is designed and written, so that every page looks and reads like the same product. The hard rules on privacy and evaluation live in [privacy.md](privacy.md) and [accuracy.md](accuracy.md); nothing here loosens them.

Since 2026-12-19 the public pages follow Francis's website design ("Painfold website — final design": Home, Self-host, Roadmap, Accuracy, Privacy & imprint, in English and German). Where that design and an older rule differed, the design won and the rule below was rewritten; the workspace (import, review, analyze, report) keeps its flat surfaces and quieter motion.

## The split: public pages show and link, docs explain and prove

- **Public pages** (the start page, the roadmap, the top of the Accuracy page, the 404) show the product and link to the proof. One idea per section; at most one or two short sentences of running text per section besides headings, captions and labels; a visual for every section.
- **Docs and the Accuracy page** explain and prove: the tests behind each privacy claim, the measured numbers with their confusion tables, the known gaps.
- **Honesty is unchanged.** Every claim on a public page matches the code and the stored results exactly. Its proof is one click away as a small link ("Checked by a test"), never a paragraph on the page. Every number shown comes from a script or a stored result, never typed by hand.
- **The privacy message is said once per page**, strongly, with its proof links. The header's "What leaves your browser" indicator carries it on every page.

## Visuals

- Every section has one: a live demo element (the ticket cleaning itself), real product UI with invented data, a diagram or a chart. No section is text only.
- Every visual has a text alternative: the numbers in a table or a one-sentence description for screen readers.
- Invented data says so ("An invented example"). Real numbers link to where they are measured.
- **Colour** (the website design of 2026-12-19; every value in [design/palette.md](design/palette.md), checked against the stylesheet by the token tests): the page is near-black `#0B0D10` with text `#ECEEF0` in the dark theme and `#F4F6F8` with text `#0B0D10` in the light theme; the theme follows the system, with a toggle. One brand green, `#0D8254`, in both themes (`brand`, white text on it): button fills, the mark's fold, the placeholder chips (`token`), the proof band. Green means cleaned and safe; the design's orange (`pending`, `pending-line`: `#FFE3D8` under `#D9541E` in light, `#372320` under `#FF8A65` in dark) means personal data found and waiting for review; red (`danger`) means errors and risk. Link text uses `link` as designed (`#0C794E` in light, the text colour `#ECEEF0` in dark); focus rings and the workspace's actions use `accent`, a green that reaches 4.5:1 as text in each theme.
- **Category colours** for jobs, pains and gains are tokens (`--color-jobs`, `--color-pains`, `--color-gains`), the same in every chart, bar, dot and tag, always with a label. They are the design's values exactly (Francis's decision of 2026-12-19, #312): blue for jobs (`#1D4ED8` / `#8FB8FF`), orange for pains (`#C2410C` / `#FF8A65`) and green for gains (`#0C794E` in light, the brand green `#0D8254` in dark). The token test keeps the three apart for colour-blind readers (at least 15 OKLab units with normal vision and 6 under protanopia and deuteranopia, 3:1 on the page and the surface); the cleaned chip and the found mark live in the review and the bars in the report, so those pairs are not checked against each other any more.
- **Public pages** use translucent panels (the "glass": a faint tinted fill, a hairline border, a blurred backdrop) on the page colour, one blurred green glow behind the hero, and the giant clipped wordmark in the footer. The workspace has none of these.

## Word budget

Visible words in the page's main content, with disclosures collapsed, in English and German, checked by an end-to-end test (`tests/e2e/word-budget.spec.ts`; today it checks the Accuracy page, the other rows are not checked yet):

| Page | Budget |
|---|---|
| Home | Not in force: the home page follows the website design of 2026-12-19, whose copy is Francis's. |
| Roadmap, above the columns | 150 |
| Accuracy page, above the tables | 150 |
| 404 | 60 |

## Motion

- Motion where it explains something: a value turning into its placeholder, a step changing in the home page's tour, a popover growing from its trigger. On the public pages the entrances are the design's: a rise of 8 px that sharpens from a 4 px blur (0.45 s), a pop from scale 0.55 for chips and placeholders with short staggers, a drop from 14 px above for the request card, the tour's pill sliding on a springy curve (0.5 s) and cards that lift 2 px on hover; all under `prefers-reduced-motion: no-preference` only. The workspace keeps motion to what it explains.
- Every animation has a `prefers-reduced-motion` fallback: the change happens instantly (opacity at most) or the page simply scrolls.
- Only `transform`, `opacity` and `clip-path`; transitions over keyframes for anything that can be interrupted; `--ease-out` for entrances and feedback, `--ease-in-out` for movement on screen, never ease-in. Durations: press 100 to 160 ms, small popovers 125 to 200 ms, panels and dialogs 200 to 300 ms. Actions repeated many times a session get no animation or a nearly instant one.

## Type, space and edges

- Geist for everything that is read, headings and big figures included (Bricolage Grotesque left with the website design of 2026-12-19); Geist Mono for placeholders, key caps, counts, bytes, eyebrows and other tokens (the "machine" voice). Both self-hosted; a build test fails on any resource from another origin. Sizes from the scale in `app/assets/css/main.css` (`--text-display` 40 to 72 px and `--text-heading` 32 to 48 px for the public pages, body 16 px there, 14 px in the workspace); headings tightly tracked (−4.5 % at display size); line length under 80 characters; sentence case in running text; tabular numbers wherever numbers line up.
- Hairline borders over shadows; depth only for something genuinely raised (the glass panels of the public pages carry one soft shadow each). Radii are layered: 6 px for chips and tokens, 12 px for controls and inner cards, 16 to 22 px for panels and mockup windows, full for pills and status dots; the public pages' buttons are 12 to 14 px.
- Every interactive element responds: hover (behind `(hover: hover) and (pointer: fine)`), a visible focus ring, `scale(0.97)` on press.

## Writing

- Plain language, sentence case, "Sie" in German. Buttons say what happens ("Analyze 1,284 items"), never "Ask AI".
- No "AI-powered", "unlock", "supercharge", "seamless"; no AI persona, no chat interface.
- German texts are written with the English and listed for review before a release (#110).

## Never

Purple-blue "AI" palettes, sparkle icons, robot or brain imagery, emoji in the interface, a chat interface or an AI persona, `transition: all`, `ease-in`, external fonts, images or scripts. In the workspace also: glass panels, glows, entrance animations, all-caps labels and arrows in links. On the public pages the website design allows mono uppercase eyebrows, arrows in links (a link that opens a new tab also says so in visually hidden text), the glass panels and the one glow; it still forbids gradients beyond that glow, and cards that are all the same.
