# CS2 sensitivity from any mouse

A web page that measures a mouse's DPI and shows the matching Counter-Strike 2 sensitivity: a target eDPI (800 unless changed) divided by the measured DPI.

You slide the mouse a known distance three times; the page counts the movement the browser reports. It asks the browser for raw movement (`unadjustedMovement`), free of Windows pointer speed and acceleration, and says so when the browser does not give it. No libraries, ads or trackers, and nothing is saved.

- `index.html`, `style.css`, `page.js`: the page
- `sensitivity.js`: the arithmetic
- `tests/check.sh`: the check. It needs Node and Python with WebKitGTK 4.1, and simulates the mouse; real mouse capture has to be tried by hand.
- `tests/shots.sh`: pictures of every state of the page at four widths, with their overflow figures, into `shots/`. Slow, so not part of the check.
- `fonts/`: Schibsted Grotesk (WOFF2, Latin), under the SIL Open Font License 1.1 in `fonts/OFL.txt`.
