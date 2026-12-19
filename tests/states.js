// Puts the page into one state for a picture, with the fake mouse. `stateName` is set before this
// runs. Returns the page's widths, so that the picture's overflow can be recorded beside it.
const find = (id) => document.getElementById(id);
const settle = (ms = 30) => new Promise((resolve) => setTimeout(resolve, ms));
const type = (id, text, { commit = false } = {}) => {
  find(id).value = text;
  find(id).dispatchEvent(new Event("input", { bubbles: true }));
  if (commit) find(id).dispatchEvent(new Event("change", { bubbles: true }));
};
const move = (counts) => document.dispatchEvent(new MouseEvent("mousemove", { movementX: counts, movementY: 0 }));
const click = () => {
  find("capture").dispatchEvent(new MouseEvent("mousedown"));
  find("capture").click();
};
const startCapture = async () => {
  find("start").click();
  await settle();
};
const slide = async (counts) => {
  await startCapture();
  click();
  for (let step = 0; step < 10; step += 1) move(counts / 10);
};
const measure = async (counts) => {
  await slide(counts);
  click();
  await settle();
};
const runsOver = async (distance, countsList) => {
  type("distance", distance);
  for (const counts of countsList) await measure(counts);
};
// The project's own test figures: 8,080, 8,130 and 8,160 counts over 25.7 cm, about 803 DPI.
const AGREEING = [8080, 8130, 8160];

const setups = {
  "first-screen": async () => {},
  // The disabled look of Start; in use it is only ever disabled behind the capture screen.
  "start-disabled": async () => { find("start").disabled = true; },
  "distance-error": async () => type("distance", "3", { commit: true }),
  "distance-other": async () => type("distance", "40"),
  "target-empty": async () => { await runsOver("25.7", AGREEING); type("target", ""); },
  "target-out-of-range": async () => { await runsOver("25.7", AGREEING); type("target", "50"); },
  "capture-waiting": async () => { fakeMouse.mode = "never answers"; await startCapture(); },
  "capture-placing": async () => startCapture(),
  "capture-sliding": async () => { type("distance", "25.7"); await slide(8080); },
  "run-counted": async () => runsOver("25.7", [8080]),
  "run-not-counted": async () => runsOver("12.7", [400]),
  "run-stopped": async () => { await slide(4000); document.exitPointerLock(); await settle(); },
  "capture-refused": async () => { fakeMouse.mode = "capture refused"; await startCapture(); },
  "result-two-runs": async () => runsOver("25.7", [8080, 8130]),
  "result-three-agree": async () => runsOver("25.7", AGREEING),
  "result-four-runs": async () => runsOver("25.7", [...AGREEING, 8100]),
  "result-differ-margin": async () => runsOver("25.7", [8080, 8130, 8400]),
  "result-differ-off-axis": async () => runsOver("25.7", [8080, 8130, 9000]),
  "result-above-8": async () => { type("target", "5000"); await runsOver("25.7", [4047, 4047, 4047]); },
  "result-not-raw": async () => { fakeMouse.mode = "option refused"; await runsOver("25.7", AGREEING); },
  "result-set-aside": async () => {
    await runsOver("25.7", [8080, 8130]);
    fakeMouse.mode = "option refused";
    await measure(8160);
  },
  "result-no-common": async () => runsOver("25.4", [9000, 9000, 9050]),
  "result-three-decimals": async () => runsOver("25.4", [32000, 32000, 32000]),
  "result-five-characters": async () => { type("target", "5000"); await runsOver("25.4", [1000, 1000, 1000]); },
};

if (typeof fakeMouse !== "undefined") {
  const setup = setups[stateName];
  if (!setup) throw new Error(`No such state: ${stateName}`);
  await setup();
}
await settle(700); // the opening, a new result's arrival and the fill all end within this
const capture = find("capture");
if (capture && !capture.hidden) capture.scrollTop = 0;
return JSON.stringify({
  sw: document.documentElement.scrollWidth,
  iw: innerWidth,
  captureSw: capture && !capture.hidden ? capture.scrollWidth : null,
  captureCw: capture && !capture.hidden ? capture.clientWidth : null,
  errors: window.pageErrors ?? [],
});
