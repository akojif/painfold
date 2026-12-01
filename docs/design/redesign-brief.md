# Painfold redesign brief

Nov 30, 2026 · @Francis

## 1. Nestuge teardown

Nestuge sells by showing the product working, not by describing it: nearly every section is a coded, live-looking UI mockup with one short headline and three or four feature pills. Body copy rarely runs past two lines. Observed at [nestuge.com](https://nestuge.com/) at 1180 px wide.

### Color

The page alternates full-bleed bands: near-black, saturated blue, white and pale blue. Dark and blue bands carry a fine grain texture and faint wavy contour lines, so flat fills never look flat.

| Role | Hex | Where |
| --- | --- | --- |
| Dark base | #0A0A0B / #070707 / #0E0E0E | Hero, calculator, integrations, CTA, footer (with grain) |
| Brand blue | #2965EB | Stats band, "Stop stitching" band, alternate tab cards, buttons, highlighted words |
| Deep blue | #1D4FC4 | Button hover, darker card tints |
| Ink | #0B1220 / #0E1E3D | Headings on light bands |
| Pale blue | #F1F7FC | "Grow" and testimonials bands |
| Light blue | #7EA4FF | Accent text on dark, pill dots |
| Lime | #C4F84B | Success checks, "Paid" badges, product covers. Used sparingly as the only warm-ish note |
| Slate greys | #475569, #607086, #E2E8F0 | Body text, borders, dividers |

### Typography

- Display: **Archivo** 700 (wide/expanded cut), very tight tracking: about −3.5% (H1 92 px at −3.22 px; H2 52–76 px).
- One or two words per headline are recolored blue ("Earn in **multiple** ways", "Grow beyond the **first sale.**").
- UI and body: **Inter**, 14–17 px; card titles Inter 600 at 17 px.
- Stat captions use a handwritten-style italic under big Archivo numbers ("$5M+ / Paid to creators").
- Small "eyebrow" pills above headings ("Monetize your expertise", "Ask Ella", "Grow").

### Spacing and shape

- Sections are tall (about 1,000 px each); content sits in a centered column of about 900 px, so there is a lot of air around few elements.
- Radii are layered: 999 px pills everywhere (242 elements), 22–28 px for big cards, 12–16 px for inner cards, 6–8 px for chips.
- Feature labels are dark, translucent pills with a glowing dot, stacked to the right of each mockup.

### Product mockups

- Mockups are built in HTML and CSS, not screenshots: the "Earn in multiple ways" section alone has 775 DOM nodes and only 4 images (texture and avatars).
- Each is a small, simplified browser window (traffic-light dots, a URL pill), filled with realistic-looking local data: Nigerian names, ₦ prices, member counts, poll results.
- Text inside mockups is tiny (8–10 px): it reads as texture and "realness", not as copy to be read.
- Mockups break their frame: a toast or certificate card overlaps the window edge.

### "Earn in multiple ways" tabs

Seven tabs (Communities, Consultation, Webinars, Courses, Digital products, Movies, Services) are radio-dot pills. They are not a classic tab switcher: each is a **sticky stacked card**. As you scroll, cards pile up with a 12 px offset (sticky tops 88, 100 … 160 px). Clicking a tab scrolls to its card, and the active dot turns blue. Cards alternate blue and black.

| Tab | Card title | Mockup | Toast |
| --- | --- | --- | --- |
| Communities | Hubs | Community feed with posts, a live poll, 15,451 members, events | Tobi joined Premium · ₦8,000/mo |
| Consultation | Consultation sessions | Booking calendar with availability sidebar | Payment received · ₦60,000 |
| Webinars | Webinars and events | Two tilted tickets / certificate cards, not a browser | Certificate sent |
| Courses | Online courses | Lesson player, module list, floating certificate | Certificate sent |
| Digital products | Digital products | Storefront grid of three colored product covers | New sale · ₦12,000 |
| Movies | Movies | Film page with poster, showtime, "Get access" | Ada got access · ₦5,000 |
| Services | Freelance services | Service card with checklist + order tracker | New order · ₦150,000 |

### Notification pop-ups

Small white toasts with a lime check circle, a bold first line and a grey detail line. They animate in one by one (CSS `toast` keyframes) at a mockup corner, telling the outcome (money, access, certificate) rather than the feature.

### Motion

- About 37 named CSS animations: floating cards, bobbing, glow pulses, sale pop-ins, list items ticking in, progress bars growing, wave lines drifting, an odometer counting wallet balances up.
- The "Grow" section uses scroll-driven sticky panels: left copy swaps, right mockup auto-cycles with dot pagination. "Ask Ella" shows a chat with a typing indicator.
- The stylesheet has a `prefers-reduced-motion` rule.

### Earnings calculator

It is a sentence, not a form: "If \[15\] people pay for your \[course ▾\] at \[$49\] each, you will earn". The bracketed words are blue pill inputs with steppers, plus an NGN / USD toggle. The result card shows a huge Archivo number ("$735"), a yearly figure, and "Estimates before fees and taxes." Changing the category resets the price to a typical one (coaching gave $1,000/month at 17 buyers). One CTA sits under the result.

### Text vs. visuals

Per section: one headline (5–8 words), at most one sentence of sub-copy, then a visual taking 60–70% of the width. Words are mostly in pills, toasts and numbers. Longer prose only appears in testimonials.

### Not to borrow

- Grayscale creator portraits and "Featured on" press logos: social proof Painfold doesn't have.
- Externally hosted images and web fonts, and a large client-side animation load.

## 2. Painfold today

Painfold already has the right ideas in the wrong proportions. The hero mockup, the "0 bytes" counter and the sticky How-it-works cards are strong. But on a 4,335 px page of about 780 words, every visual is small, grey and quiet, so it reads as a document rather than a product. Observed at [painfold.com](https://painfold.com/) at 1160 px wide.

### Color

It is close to monochrome, with one teal accent used on about 20 elements.

| Role | Dark theme | Light theme |
| --- | --- | --- |
| Background | #11161F | #FFFFFF |
| Raised surface | #161C27 / #232B38 | #F7F8FA |
| Text | #E6EAF0 | #111827 |
| Muted text | #94A0B0 / #6B7789 | #5B6472 |
| Accent | #2DD4BF (teal) | #0F766E |
| Token highlight | #3B2F12 (amber, on found PII) | #111827 (inverted chips) |

Every section has the same transparent background, so the page has no rhythm. There are no color bands and no section breaks other than whitespace.

### Typography

- Everything is set in **Geist** (self-hosted), weight 600 for headings. Body text is 14 px.
- H1 is 48 px at −1.68 px tracking; section H2s are only 24 px, barely larger than body text, so the scan path is flat.
- The placeholder tokens (`[NAME_1]`) are monospace chips. They are the most distinctive type element on the page.

### Spacing and shape

- Radii are tight: 4 px (44 elements) and 6 px (24). There are almost no pills.
- The content column is about 820 px wide, with lots of empty space to the right of left-aligned text blocks (Before Painfold, Principles, Questions).
- The hero card uses a dashed border labelled "This browser": a nice, literal boundary metaphor.

### Product display

- **Hero:** a coded support-ticket card showing the cleaned text plus a "Found in the file" table (Name, Place, Email, Phone, IBAN, Street, DOB → placeholder). The placeholders animate in with a `token-wipe` wipe.
- **How it works:** three sticky stacked cards (Clean, Find, Read) that dim as the next covers them, the same mechanic as Nestuge's tabs. Each has a mini visual: a cleaned ticket, job/pain/gain bars with counts, and a theme × channel table. They are labelled "An invented example."
- The visuals sit in about 40% of each card at small size and low contrast, so they read as footnotes.

### Motion and feedback

- 4 animation types: token wipe, an overlay pop-in, stack-cover and stack-dim.
- The header pill "What leaves your browser: 0 bytes" (teal dot) is a live trust signal. It is Painfold's equivalent of a Nestuge toast, but it's 11 px and easy to miss.
- No external scripts, fonts or images (0 `<img>`, 30 inline SVGs). There's an EN/DE switch and system/light/dark theme switching.

### Text vs. visuals

- Nothing leaves your browser, Before Painfold, Principles and Questions are all-text blocks: 3 columns of 40-word paragraphs, 3 paragraphs, a 2×2 of paragraphs, and 6 accordions.
- The trust argument (tests, CSP, MIT license) is the product's main differentiator, but it is told in sentences rather than shown.

## 3. Design brief for Painfold

Borrow Nestuge's *structure* (banded sections, big coded mockups, outcome toasts, one playful interactive moment, very short copy) and keep Painfold's *identity* (Geist, teal, the redaction-token motif, provable privacy). The one idea to build around: **amber means personal data found, teal means safe.** Every visual on the page acts out that wipe from amber to teal.

### Color palette

This is a dark-first palette with a warm paper band, not Nestuge's blue and lime. All text pairs below meet WCAG AA (contrast ratio measured).

| Token | Hex | Use | Contrast |
| --- | --- | --- | --- |
| ink | #0C1117 | Dark bands, hero | — |
| surface | #151C26 | Cards and mockup windows on dark | — |
| line | #263140 | Borders and dividers on dark (decorative only) | — |
| text-on-dark | #E8EDF3 | Body and headings on ink | 16.1:1 |
| muted-on-dark | #9AA6B6 | Secondary text on ink / surface | 7.7 / 6.9:1 |
| teal | #2DD4BF | "Clean" state, primary button fill (ink text), placeholder chips | 10.2:1 on ink |
| teal-band | #0F5F58 | One full-bleed band (the trust/proof section) | White text 7.5:1 |
| teal-on-paper | #0F766E | Links and accents on light | 5.0:1 |
| paper | #F6F5F0 | Light bands (warm, not Nestuge's cool white) | — |
| text-on-paper | #10161F | Body on paper | 16.6:1 |
| muted-on-paper | #5B6472 | Secondary on paper | 5.5:1 |
| amber | #F5B841 | "Personal data found" highlight on dark | 10.7:1 on ink |
| amber-soft / amber-text | #FCE7B0 / #5C3B00 | The same highlight on paper | 8.3:1 |
| job | #8AB4FF (dark) / #2F5FD0 (paper) | Jobs bars and labels | 8.2 / 5.2:1 |
| pain | #FF8A7A (dark) / #C2412D (paper) | Pains bars and labels | 7.5 / 4.7:1 |
| gain | #7EDC9A (dark) / #1F7A3A (paper) | Gains bars and labels | 10.3 / 4.9:1 |

Swap Nestuge's grain bitmap for an inline SVG `feTurbulence` noise (or a CSS dot grid) on ink and teal-band at 3–4% opacity, so it stays self-hosted and light.

### Typography

- Keep **Geist** (variable, self-hosted). Add **Geist Mono** (self-hosted) for every placeholder token, count and byte figure. Mono becomes the "machine" voice.
- Use a much steeper scale: H1 64–72 px at 700, tracking −3%; H2 40–48 px at 700, −2.5%; H3 20 px at 600; body 16–17 px (up from 14). Use `clamp()` so the H1 is about 40 px on mobile.
- Borrow the one-colored-word headline trick, but tie it to meaning: the hurting word in amber, the safe word in teal. Example: "Find what *hurts* your customers. Without exposing *who they are*."
- Use mono eyebrow pills above sections (`01 CLEAN`, `0 BYTES`), not Nestuge's sans pills.

### Shape and spacing

- Move from 4 px to a layered radius set: 6 px for chips and tokens, 12 px for inner cards, 20 px for section cards, 999 px for buttons and feature pills.
- Keep the dashed "This browser" boundary as a signature: use it around every mockup that runs locally, so the line means the same thing everywhere.
- Use a wider column (about 1120 px) with a 60/40 visual/text split. Sections should be about 720–900 px tall, with one idea each.

### Showing the product

Build every visual as a coded, accessible HTML mockup (no screenshots), running on invented data and labelled "Invented example".

| Section | Band | Visual | Copy budget |
| --- | --- | --- | --- |
| Hero | ink | Live cleaner (below) inside a dashed "This browser" window; a "0 bytes sent" badge sits on the boundary line | H1 + 1 sentence + 2 buttons |
| Clean / Find / Read | ink, sticky stacked cards (keep yours, enlarge the visuals to 60%) | Clean: table of values wiping to tokens. Find: job/pain/gain bars in the three category colors with mono counts. Read: theme × channel heat table with quote cards | H3 + 1 line + 3 feature pills each |
| Before / after | paper | Nestuge's "Before / With" pattern, made honest: left, the old messy flow (help-desk export → spreadsheet → "paste into AI?" with an amber warning chip); right, the Painfold flow in 3 tiles | Two 1-line captions |
| Proof | teal-band | Turn the "Nothing leaves your browser" paragraphs into 3–4 proof tiles: CSP allow-list (shows the real host list), test name with a pass tick, MIT license, network log at 0 requests. Each links to the real file | 1 line per tile |
| Principles + FAQ | paper | Principles as 4 icon tiles (inline SVG); FAQ accordion unchanged | Keep the existing text, just tighter |
| CTA | ink | Repeat the hero H1 at 56 px; "Open your file" + "Try the example" | — |

**Honest toasts.** Use Nestuge's pop-ups, but make each one report real demo state, never a fake customer:

- "7 values replaced · in this browser" (teal check)
- "0 bytes sent" (mirrors the header counter)
- "Quote verified word for word" (after Find)
- "Report exported · CSV + Markdown"

### The interactive element: a live redaction sandbox

This is Painfold's answer to Nestuge's earnings calculator: a sentence the visitor can edit, whose result updates instantly.

- **What:** an editable invented ticket ("Hi, this is Olivia Hartley from Leeds…"). As the visitor types or changes a name, email, phone or IBAN, the **real** client-side cleaning code highlights each value in amber, then wipes it to a teal `[NAME_1]` chip.
- **Result card:** in the place of Nestuge's big "$735", show big mono numbers: "**7** values found · **0** bytes sent". Under it, the "Found in the file" mapping table updates live.
- **Controls:** an EN/DE toggle (like Nestuge's NGN/USD) that loads a German sample, plus a "Try your own sentence" hint. Add a "Reset example" button.
- **Why it's the right one:** it proves the core claim by demonstration, uses only local code (no network call, so the 0-byte counter stays true), and leads straight into "Open your file."
- Never prefill real-looking personal data that could belong to someone: keep obviously invented values (example.com, the UK drama number range, test IBANs).

### Motion

- Keep it purposeful and small: token wipe (amber → teal, 300 ms), toast slide-in (200 ms, one at a time), counters ticking up when they scroll into view, and the existing stack-cover cards.
- Skip floating and bobbing loops and decorative drift.
- Under `prefers-reduced-motion: reduce`: no wipes or slides, so tokens appear in their final state, toasts fade only, and nothing auto-cycles.
- Plain CSS plus a little vanilla JS; no animation library.

### Keep from today's Painfold

- The dark-first theme with system/light/dark switching. Every token above needs both modes.
- Geist, the teal accent, the dashed "This browser" boundary, the `[TOKEN_n]` chips, the header "What leaves your browser: 0 bytes" pill (make it larger and repeat it in the hero).
- The EN/DE switch, the sticky stacked How-it-works cards, the "An invented example" labels, and claims that link to tests.
- Zero external requests: fonts, SVG icons, noise texture and mockups all ship from the same origin.

### Guardrails

- **Self-hosted:** no CDNs, Google Fonts, analytics or remote images. Enforce this with the existing CSP and add a test that fails on any off-origin URL in the build.
- **Honest:** no testimonials, customer logos, "used by" counts or press badges until they are real. Nestuge's "$5M+ paid" stat band becomes a band of verifiable facts: "0 servers that receive your file" · "7 kinds of personal data" · "2 languages" · "MIT licensed".
- **Accessible:**
  - Never use color alone. Every amber or teal state also carries the token text or an icon. Job/pain/gain bars carry text labels.
  - Mockups must be real text, not images. Mark purely decorative ones `aria-hidden` and give them a one-line text summary.
  - Sandbox result counts go in an `aria-live="polite"` region. Every control must be keyboard-reachable with a visible 2 px teal focus ring.
  - Toasts must not steal focus and must stay readable for at least 5 s.
  - Hit targets at least 44 px; body text at least 16 px; respect reduced motion.

## 4. Changes made when the brief was applied (2026-11-30, #235)

### Typography

- Display face: **Bricolage Grotesque** (variable: weight 200 to 800, optical size 12 to 96, width 75 to 100; tabular figures available), by the Bricolage Grotesque Project Authors, under the **SIL Open Font License 1.1**. Self-hosted in `app/assets/fonts/bricolage/` (latin and latin-ext subsets as woff2, 154 KB and 53 KB) with the license next to the files. Chosen instead of Archivo for its character at display sizes and its optical-size axis, which keeps the 72 px headline and the big figures crisp without a second cut. Geist stays for UI and body, Geist Mono for tokens, counts and bytes. Sora, the previous display face, is removed.
- Scale: `--text-display` is `clamp(2.5rem, 1.5rem + 4vw, 4.5rem)` (40 px on a phone, 72 px on a desktop) at weight 700 and −3 % tracking; `--text-heading` is `clamp(2rem, 1.25rem + 2.5vw, 3rem)` at −2.5 %; `--text-4xl` is 72 px for the big figures. H3 stays 20 px at 600; landing body uses the 16 px step. The workspace keeps its 14 px density.

### Colour

The gain green of section 3 (#7EDC9A) sat too close to the cleaned teal, and the pain coral (#FF8A7A) was indistinguishable from the danger red. The categories were re-chosen by a search over OKLCH with these criteria, which `tests/unit/design-tokens.test.ts` now enforces: AA (4.5:1) as text on the band they are used on; at least 15 OKLab units (×100) apart with normal vision and at least 6 under protanopia and deuteranopia, among jobs, pains and gains and against the cleaned teal chip and the amber mark (every category colour always carries a label, which is the floor with a secondary encoding; tritanopia is reported); at least 8 with normal vision from the danger red, which never shares a chart with them.

| Token | Dark (on ink #0C1117) | Light (on paper #F6F5F0) | Contrast dark / light |
| --- | --- | --- | --- |
| cleaned (`token`, the placeholder chip; `accent` for links and focus) | #2DD4BF | chip #0F9B8A, links #0F766E | chip 10.2:1 / 3.2:1 as a mark (ink text on the chip 10.2:1 / 5.5:1); links 5.0:1 on paper |
| found (`pending-line` on the `pending` fill) | #F5B841 on #4A3A14 | #B45309 on #FCE7B0 | 10.7:1 / 4.6:1 on the page |
| job | #8AB4FF | #2F5FD0 | 9.1:1 / 5.2:1 |
| pain | #E0629F (pink; the coral was indistinguishable from the danger red) | #A02479 | 5.8:1 / 6.4:1 |
| gain | #64A33A (darker green than #7EDC9A, which sat on the teal) | #17552E | 6.2:1 / 8.1:1 |
| danger (status, unchanged) | #F87171 | #B91C1C | 7.1:1 / 6.0:1 |

The category colours are marks (bars, dots, chips) and always sit next to their name in the text colour, so 3:1 is their floor on the page and the test requires it on the canvas and the surface; the values above all reach 4.5:1 except the light chip teal (3.2:1), whose text is ink at 5.5:1.

Measured separations (OKLab ×100: normal / protan / deutan / tritan).

Dark: teal–amber 22.0 / 14.4 / 16.9 / 24.3; teal–job 16.1 / 12.6 / 10.9 / 6.1; teal–pain 32.2 / 23.8 / 10.6 / 34.3; teal–gain 17.7 / 19.3 / 17.1 / 16.3; amber–job 26.9 / 25.3 / 27.6 / 20.9; amber–pain 26.6 / 27.1 / 22.0 / 16.2; amber–gain 21.8 / 11.5 / 18.2 / 23.2; job–pain 23.1 / 19.5 / 14.0 / 29.2; job–gain 26.9 / 25.6 / 24.3 / 12.3; pain–gain 30.6 / 18.9 / 11.1 / 24.7; pain–danger 9.6 with normal vision.

Light: teal–amber 24.2 / 18.8 / 13.7 / 29.1; teal–job 22.4 / 21.9 / 20.8 / 10.6; teal–pain 31.4 / 25.5 / 12.5 / 31.3; teal–gain 22.6 / 23.9 / 22.1 / 23.4; amber–job 31.5 / 27.9 / 30.5 / 26.8; amber–pain 18.9 / 19.8 / 16.9 / 7.7; amber–gain 24.4 / 8.7 / 18.5 / 29.2; job–pain 23.5 / 15.6 / 15.4 / 26.3; job–gain 26.1 / 25.9 / 24.8 / 14.4; pain–gain 28.4 / 13.5 / 11.8 / 25.9; pain–danger 13.9 with normal vision.

The weakest pair under a deficiency is teal–job in the dark theme (tritanopia 6.1, protanopia 12.6, deuteranopia 10.9), which the brief's own blue and teal set; both always carry text. The unit test prints the current values when one falls short.

The rest of section 3's palette is applied as given; the two-theme mapping is in `app/assets/css/main.css` (`band`, `on-band`, `band-muted`, `band-line`, `band-surface` are the contrasting band in each theme; `teal-band` and `on-teal-band` the proof band).

### Rules

- Radii: 6 px chips and tokens, 12 px controls and inner cards, 20 px section cards and mockup windows, full for buttons and pills (`--radius-sm/md/lg/full`).
- Public pages: bands (ink, paper, one teal), a wider column (72 rem), one idea per section with a 60/40 visual/text split, mono eyebrow pills, the dashed "This browser" boundary around everything that runs locally, honest toasts, the facts band generated from code. The word budget (docs/design.md) covers Principles and FAQ: the landing page at most half of its 2026-11-30 count (745 visible words, so 372).
- The workspace takes the colours, type and radii only: no bands, no decorative motion.
- A build test (`tests/e2e/self-hosted.spec.ts`) fails on any font, image, script or style loaded from another origin.
