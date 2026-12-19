# The written design: "The pad, ruled"

Direction A of `reviews/2026-12-18-design-brief-v2.md`, picked by the owner on 18 December 2026. Held to the website floor of the owner's design standard, with The Feed as benchmark (the owner's answer of the same day). One language: English.

## The world

The page is a cloth mouse pad seen from above, with the marks for the measurement printed on it. A ruler diagram and, at 25.7 cm, three bank cards drawn end to end are the one memorable thing; everything else is quiet white print on the cloth. The drawing is a diagram, not to scale: it is labelled only "0" and the distance, and redrawn when the distance changes.

## Colours (custom properties, named for their job)

| Name | Value | Job | Contrast |
|---|---|---|---|
| `--cloth` | `#7A1F2B` | the pad: the ground of every screen, and the text on white controls | white on it 10.2 : 1 |
| `--print` | `#FFFFFF` | the print on the pad: text, the ruler, the cards' outlines, the fill of the one action and of the fields, the focus ring | 10.2 : 1 |
| `--print-quiet` | `#F2CDD2` | quiet text: intro under the headline, hints, footer, labels | 7.0 : 1 on cloth |

No other colour. Warnings are told by shape and words: a panel outlined 2 px in `--print`, with a "!" in a circle and white text, set apart from the action's filled white block. A colour value is written only in these three definitions (`SITES.md` item 24). Dark by measure (luminance 0.053), against the owner's lean for fewer dark designs, with no reason from the subject; recorded, not hidden.

## Type

- **Schibsted Grotesk**, one family, variable 400 to 900, served from `fonts/` (WOFF2, Latin subset, SIL Open Font License 1.1, from Google Fonts' own files, 18 December 2026). It has `tnum` (checked in the file's GSUB table). `font-display: swap`, with a fallback face on the system's sans fitted by `size-adjust` so the swap does not reflow.
- Sizes (rem, a small fixed set): body 1.0625 (17 px), line height 1.5; small 1 (16 px, hints, labels, footer; still 16 px and so body-size where it is prose); h2 1.375 / 1.25; headline 2.5 on desktop, 2 on a phone / 1.1; capture prompt 2 / 1.2; live count 3 / 1; result figure 6 on desktop, 4.5 on a phone / 1. Weights: 400 text, 650 headings and button, 850 the result and the count.
- Figures that change or line up (`tnum`): the count and the runs only. Not the result or the fields: this face's tabular full stop is a whole figure wide, which split "1.00" into "1 . 00" (`style.css` says so too).
- `text-wrap: balance` on headings and the capture prompt; `pretty` on paragraphs and list items. Curly quotes, non-breaking space between a number and its unit (25.7 cm), en dash or "from … to" for ranges, × for the multiplication sign.

## Space and corners

- Spacing scale in custom properties, base 0.5 rem: `--s1` 0.5, `--s2` 1, `--s3` 1.5, `--s4` 2.5, `--s5` 4 rem. The gap under a heading is smaller than the gap between sections.
- Corners: the pad is cloth, so the page has a stitched edge: one 2 px dashed `--print-quiet` line inset `--s1` from the viewport's edges, rounded with the pad's corner (12 px). Controls and panels have a 4 px corner. Nothing else is rounded.
- Layout: one column, left aligned, prose at most 38 rem (about 65 to 75 characters at 17 px). The drawing is wider than the column (up to 64 rem) and sits above it at the top of the first screen. On a phone everything is one column, side margins `--s2` inside the stitched edge.

## The drawing (inline SVG, styled only from `style.css`)

- The ruler: a long, thin white strip outline with ticks, a "0" at the left and the distance ("25.7 cm") at the right end; ticks at each whole centimetre up to 40 cm, every 5 cm beyond. Built by `page.js` from the distance field and redrawn when it changes to a valid value.
- The cards: three card outlines (ID-1, 85.6 × 54 mm: three end to end make 25.68 cm) under the ruler, drawn in proportion to it, shown only when the distance is 25.7 cm, with the line "Three bank cards end to end" beside them.
- Capture screen: the same ruler, large, centred; the prompt above it, the live count and the hint below. The start mark is drawn as a filled white dot when the browser hands over the mouse; while sliding the strip between the marks is filled solid and still. No position is drawn; the end mark is not lit (the screen closes on the second click).
- Runs: under the result, a short axis with a band 3% of the average wide in total, anchored at the lowest run, so all ticks fit in it exactly when `spread` ≤ 3%. A run that falls off the axis is drawn at its edge with an arrowhead. Shown only for three or more raw runs.

## States

As listed in the brief's step 2. The result figure is drawn in outline (2 px white stroke, no fill) with the word "provisional" beside it until three or more raw runs agree within 3%; then it fills solid. Above 8, not raw, or runs that differ: the figure stays in outline and the warning panel says why. "Cannot measure" (phones, no pointer capture) is a designed state of the first screen, not an afterthought: the drawing stays, the button is replaced by the warning panel with the existing words and the 800 ÷ DPI rule.

## Movement

- Opening: the ruler's ticks appear in turn from 0 to the distance (opacity only, each tick within 200 ms, the whole under 700 ms, ease-out); the cards follow by opacity. Nothing grows from nothing; only `transform` and `opacity` animate; never `transition: all`.
- The button: resting is a white fill with cloth text; hover adds a 3 px inset ring of `--cloth` inside the white; pressed shrinks to `scale(0.97)` in 100 ms; focus adds the white outline ring outside it (3 px, offset 3 px). The four states differ.
- On a counted run the result figure arrives by opacity and a scale from 0.96 in 250 ms; filling from outline to solid is a 200 ms opacity cross-fade of two layers.
- `prefers-reduced-motion`: the opening appears whole, the result appears without scale; the press feedback stays (a colour change only).

## Copy

The copy of 17 December stays, with these changes: the first screen says "No ads, no trackers, nothing saved." under the intro (it was only in the footer); the card line "Three bank cards end to end"; the word "provisional". Each is checked at gate 4.

## Decisions after Codex's plan review (gate 2, 18 December 2026)

The report and the answers are in `reviews/2026-12-18-gate2-report.md` and `reviews/2026-12-18-gate2-response.md`. These win over anything above that they contradict.

1. **The verdict separates three things:** whether the setting can be used (8 or less), whether the movement was raw, and whether the runs repeat. "Good to use" is said only when all three hold. Agreement is worded as repeatability ("Your runs repeat within 1.0%"), not accuracy. The percentage shown never contradicts the verdict: it is rounded up to one decimal when the runs fail (3.04% shows as "3.1%"), so a failing spread never reads "3.0%".
2. **Capture never strands the user.** `page.js` listens for `pointerlockerror` as well as a rejected promise; Esc while waiting ends the run and re-enables Start; focus returns to Start only once it is enabled. Only one capture request is out at a time, and it is never given up: a run started while one is out waits on it and takes its answer, and the kind of movement it asked for; after 3 s without an answer that run ends with "The browser has not answered yet. Press Start measuring again in a moment, or reload the page." A grant whose capture has not shown within 3 s ends the run as a refusal. Where the browser returns a promise, the promise alone decides; the error event counts only where it returns none. A grant with no run open is released and never starts a run.
3. **The drawing says it is a diagram:** a small line "Diagram, not to scale" under the ruler. During capture the start dot is drawn outlined when the browser hands over the mouse, and filled once the first click records the start; the strip between the marks is then drawn solid and still. A blank or invalid distance leaves the last valid drawing in place and dims it, with the field's error beside the field.
4. **Placement.** The distance field is a real labelled `<input>` placed directly under the ruler's right end on desktop and under the ruler on a phone; its error sits beside it. Order in the document, and so in tabbing: headline, intro, the drawing, the distance field, the Start button, the steps, the result, the target field, the footer. The steps' wording "Press the button below" becomes "Press Start measuring".
5. **What the result is measured over.** The game check names its distance ("slide 25.7 cm…") and says it assumes the game's default yaw. When the raw status of the runs changes and the earlier runs are set aside, the page says so.
6. **The run plot:** the axis spans the band plus a margin on each side of half the band's width; a run beyond it is drawn at the margin's edge with an arrowhead pointing out, never inside the band. Coincident marks are drawn side by side with 2 px between them. The numeric list of runs stays. The plot and the verdict use the same unrounded values. The result figure is one text element (the outline and the fill are its styles), so it is read once.
7. **States are made by fixtures, not by width:** desktop-capable, touch-only (no fine pointer), no pointer-capture API, and JavaScript off. Every phone width is pictured in the capable and the touch-only fixture. Without JavaScript the Start button and the drawing are hidden (the button carries `hidden` until `page.js` shows it) and the notice gives the 800 ÷ DPI rule in words.
8. **Evidence:** the baseline pictures at 360, 390, 1346 and 1600 wide come from a shared WebKit screenshot tool, `wk_shot.py` (not in this repository), with its overflow figures kept in a text file; the transient states come from the project's own WebKit harness, each with its scrollWidth against innerWidth. A short capture screen (360 × 600) is pictured. The fallback font's wrapping is compared with the web font's by picture, not assumed from `size-adjust`.
9. **Favicon:** an SVG written as a `data:` address in `index.html`: a cloth square with three white ticks.
10. **Dark:** the cloth is dark by measure and the owner picked it knowing so (the option said "Dark by measure"); no reason from the subject is claimed.

## Decisions after the own check (step 8, 19 December 2026)

These win over anything above that they contradict, decision 4 of the last section included.

1. **The result comes before the steps.** Order in the document: headline, intro, the drawing, the distance field, the Start button, the result (once there is one), the steps, the target field, the footer. After a run the reader finds the result just under Start, not past the instructions.
2. **The distance field sits at the column's left edge, above Start,** on desktop as on a phone, with its error after it. Under the ruler's right end it read as cut off from the button and from the column (the pictures of 18 December).
3. **The footer no longer repeats the intro:** it says only "The measurement stays in this browser tab."
4. **The runs are numbered as the steps are:** a bold number at the column's edge.

## Decisions after the first reviews (19 December 2026)

The reports and the lead's answers are in `reviews/2026-12-19-review-1.md`, `reviews/2026-12-19-codex-9a-gate3-report.md` and `reviews/2026-12-19-round-1-response.md`. These win over anything above that they contradict, the last section's first two decisions included.

1. **Order in the document:** headline, intro, the drawing, its caption, the distance field, the target field, Start, the status line, the result, the steps, the footer. The target joins the distance above Start, with its sentence ("Keep this number the same everywhere …") as the field's hint; its heading "Target" is gone, and the word moved into the label, "Target eDPI (DPI × sensitivity)".
2. **The page is 40 rem wide at most, and so is the drawing.** The cards stay three end to end under the ruler, in proportion to it; at 40 rem they are about 128 px tall where they were 208. The column is centred with the drawing, not left in a 64 rem pad. At 1346 × 768 Start ends at y 725 and the status line after a run at y 767 (measured in WebKit). The capture screen's ruler is still up to 64 rem. The gap above the drawing is `--s3` and above the result `--s4`, both one step less than before.
3. **The fields:** on a phone each label sits above its field; from 40 rem the labels make one column and the fields the next, with the hint and any error across both.
4. **After a counted run** the page scrolls only as far as the figure needs, with 16 px to spare, so Start stays in view wherever both fit; the scroll is instant, made as the capture screen closes (a smooth scroll's length is the browser's and may pass 300 ms, `SITES.md` item 31).
5. **The status line is worked out from the runs and the target on every change:** "Run 3 counted: 806 DPI. Sensitivity 1.00, good to use.", with "provisional" or "too high for CS2" in their states, or "Enter a target eDPI to see the result." while the target is not valid. It changes only when its words change.
6. **The drawing's caption is one HTML line below it,** "Three bank cards end to end" (only at 25.7 cm) and "Diagram, not to scale" side by side, wrapping to two lines at one left edge on a phone. When the distance is not valid the caption reads "Diagram of the last valid distance, not to scale", and only the drawing's lines dim (0.35); its words stay at full strength.
7. **The provisional figure's outline:** the stroke is 4 px and painted before a fill in `--cloth`, so 2 px shows outside each figure and none of the face's inner overlaps; the solid layer has the same stroke, so its edge is the outline's. The figure is spaced 0.05 em so that neighbouring outlines do not touch. Checked by picture at 0.99, 12.50 and 50.00 in WebKit only.
8. **Above 8** the heading reads "Too high for CS2" and the panel "CS2 goes no higher than 8. Raise the mouse's DPI, clear the runs, and measure again." **Runs that differ** are told in the warning panel. **The run plot** has the line "Each mark is one run. They repeat well when all of them fit in the box, 3% of the average wide." under it, and is hidden, emptied and takes no room before three raw runs.
9. **Where nothing can be measured** (no fine pointer, no pointer capture, no JavaScript) the fields and the steps are hidden as well as Start; the drawing stays where JavaScript runs.
10. **The capture screen** is a modal dialog named by its prompt; the prompt holds the height of its longest wording, with a shorter one set at the bottom, by the ruler, so the ruler does not move between phases.
11. **Smaller points:** h3 is 1.1875 rem (19 px), one step above body; on a phone the nested bullets in the steps hang in the numbers' gutter, so their lines are as long as the steps'; the styled lists carry `role="list"`; the distance field's unit is part of its description and stands 1 rem from the field, clear of its focus ring and error outline; runs exactly 3% apart pass (a tolerance of 1e-9 in the verdict, the percentage and the plot alike).

## Decisions after the second reviews (19 December 2026)

The report is `reviews/2026-12-19-review-2.md` (findings 1 to 5 and 15) and the brief `reviews/2026-12-19-round-2-brief.md`. These win over anything above that they contradict, the last section's second, sixth and seventh decisions and "The drawing" included.

1. **The drawing's one large figure.** The distance is printed under the ruler's end as the first screen's one large figure: weight 850, a tenth of the drawing's width from 2.5 to 5 rem (4 rem, 64 px, in the 40 rem page; 2.5 rem on a phone), with its unit "cm" at 1.375 rem, weight 650, on the same baseline. It hangs from the line the "0" hangs from, its right edge on the end mark, which is also the third card's right edge; the cards follow under it. It is a word of the drawing, so a stale drawing keeps it at full strength, and it arrives with the end mark in the opening. The capture screen keeps its small labels: its large figure is the count.
2. **Heavier lines.** The ruler's outline is 4 px (3 below a 48 rem window), its 0 and end marks 5 px (4), the fifth-centimetre ticks 3, the others 2; the cards' outlines 3 px and their chips 2. The page's lines are now heavier than the fields' edges.
3. **Room on a laptop's first screen.** From 48 rem the page's top padding is `--s1` + `--s3` (it was `--s1` + `--s4`), and the figure sits 14 px above the cards. At 1346 × 768 Start ends at y 740 (it was 725); measured in WebKit. The status line after a run now falls below 768 there; the page still scrolls the figure into view after a run, as before.
4. **A wider page where the window allows it.** In a window at least 90 rem wide and 52 rem tall (1440 × 832) the page, and so the drawing, is 48 rem wide, the headline 3 rem, and the top padding `--s1` + `--s4` again; the prose stays 38 rem, at the page's left edge. The cards stay three end to end under the ruler, in proportion to it. At 1600 × 900 Start ends at y 801. A laptop's shorter window keeps the 40 rem page.
5. **The sliding screen marks the phase, not progress.** Nothing between the marks is ever filled: the ruler stays an outline in every phase. Waiting: no dot. Placing: the start dot drawn as a ring. Sliding: the start dot filled, and above the end mark a target (a 3 px ring with a filled centre) appears, so the end is the thing to reach. No position is drawn.
6. **The settled figure is the face's own.** The result figure's text is unseen; two copies for the eye are laid over it and cross-faded by opacity in 200 ms: the outline (the 4 px stroke under a cloth fill, as before) and the solid, which has no stroke, so its counters stay open and "2" and "5" do not touch. The solid is 2 px a side lighter than the outline's edge. Checked at full pixels at 390 and 1346, both states, for 0.250, 0.89, 1.00 and 12.50.
7. **The caption is two notes.** On a phone, and up to 48 rem, they stay on two lines; from 48 rem they sit on one line, the second set apart by a 2 px rule in `--print-quiet`, like a tick, with 1 rem either side. With no cards (another distance) there is no rule.
8. **Cannot-measure copy.** Both notices now read "If you know the mouse’s DPI, divide 800, this page’s default target eDPI, by it: 400 DPI is 2.00, 800 is 1.00, 1600 is 0.50." (the JavaScript-off one after "Measuring needs JavaScript, which is off.").
9. **The harness** no longer pictures `distance-error` under the touch-only fixture, a state the page cannot reach.
10. **One language, English:** the owner's decision in words, 19 December 2026 ("English only").
11. **The maker:** the owner's decision, 19 December 2026. At the end of the intro's second line, "Made by HKBar1sta on GitHub.", with "HKBar1sta on GitHub" linking to the repository, where problems are reported (a line of its own put Start below a laptop's first screen, at y 781 of 768). The page's one link: underlined in the colour of the text around it, white and a 2 px underline on hover, the page's focus ring on focus.
12. **Large reader fonts on narrow screens** (Codex, third pass): the drawing's number is made smaller until it and its unit clear the "0" by 24 px (`fitFigure`), and the result figure is at most 28 % of the page's width (`min(4.5rem, 28cqi)`, `min(6rem, 28cqi)` from 48 rem). At the usual sizes nothing changes.
