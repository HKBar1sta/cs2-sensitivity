// Uses the page as a person would, with the fake mouse. Returns the list of failed checks.
const failures = [];
const find = (id) => document.getElementById(id);
const expect = (what, isTrue) => { if (!isTrue) failures.push(what); };
const settle = (ms = 30) => new Promise((resolve) => setTimeout(resolve, ms));
const takesNoRoom = (id) => getComputedStyle(find(id)).display === "none" && find(id).getBoundingClientRect().height === 0;
const text = (id) => find(id).textContent.replaceAll("\u00a0", " ");
const type = (id, text) => {
  find(id).value = text;
  find(id).dispatchEvent(new Event("input", { bubbles: true }));
};
const move = (counts) => document.dispatchEvent(new MouseEvent("mousemove", { movementX: counts, movementY: 0 }));
const click = () => {
  find("capture").dispatchEvent(new MouseEvent("mousedown"));
  find("capture").click();
};
const press = (key) => {
  const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });
  document.body.dispatchEvent(event);
  return event;
};
const slide = async (counts) => {
  find("start").click();
  await settle();
  move(333); // putting the mouse on the start mark must not count
  click();
  // Whole counts only, as a mouse sends them: ten steps, the remainder in the last.
  const step = Math.floor(counts / 10);
  for (let index = 0; index < 9; index += 1) move(step);
  move(counts - 9 * step);
};
const measure = async (counts) => {
  await slide(counts);
  click();
  await settle();
};

expect("no result before a run", find("result").hidden);
expect("with a mouse, Start is shown", !find("start").hidden && find("cannot-measure").hidden);
expect("the drawing is shown", !find("drawing").hidden && find("ruler").children.length > 0);
expect("the cards are drawn at 25.7 cm", find("ruler").querySelectorAll(".card").length === 3);

const shownInCapture = (selector) => getComputedStyle(find("capture-ruler").querySelector(selector)).opacity === "1";
find("start").click();
await settle();
expect("the start dot waits for the first click", find("capture").dataset.phase === "placing");
expect("before the first click the end is not yet the target", shownInCapture(".start-dot") && !shownInCapture(".end-target"));
click();
expect("the first click records the start", find("capture").dataset.phase === "sliding");
expect("while sliding the end mark is the target and nothing between the marks is filled",
  shownInCapture(".end-target") && getComputedStyle(find("capture-ruler").querySelector(".ruler-body")).fill === "none"
  && find("capture-ruler").querySelectorAll("rect").length === 1);
document.exitPointerLock();
await settle();

type("distance", "3");
expect("an invalid distance dims the drawing", find("drawing").classList.contains("is-stale"));
expect("an invalid distance keeps the last drawing", find("ruler").getAttribute("aria-label").includes("25.7"));
find("distance").dispatchEvent(new Event("change", { bubbles: true }));
expect("an invalid distance is explained beside its field", text("distance-message").includes("Enter a distance"));
type("distance", "30");
expect("a valid distance is drawn", find("ruler").getAttribute("aria-label").replaceAll("\u00a0", " ").includes("30 cm")
  && !find("drawing").classList.contains("is-stale") && find("distance-message").textContent === "");
expect("no cards are drawn at another distance", find("ruler").querySelectorAll(".card").length === 0);
type("distance", "25.7");

await slide(800);
expect("the capture screen shows while sliding", !find("capture").hidden);
expect("the counts are shown", find("counts").textContent === "800");
click();
await settle();
expect("the capture screen closes", find("capture").hidden);
find("clear").click();

find("start").click();
await settle();
document.exitPointerLock();
await settle();
expect("Esc before the slide cancels quietly",
  find("capture").hidden && find("result").hidden && find("message").textContent.includes("not counted"));

await slide(800);
document.exitPointerLock();
await settle();
expect("Esc halfway through a slide counts nothing",
  find("result").hidden && find("message").textContent.includes("not counted") && !find("content").inert);

type("distance", "5.08");
await slide(800);
fakeMouse.delayUnlock = true;
click();
move(80);
fakeMouse.delayUnlock = false;
fakeMouse.setLock(null);
await settle();
expect("movement after the second click does not count", text("dpi-summary").includes("400 DPI"));
find("clear").click();

await slide(800);
fakeMouse.lockedElement = null; // released, but not announced yet
move(80);
press(" ");
document.dispatchEvent(new Event("pointerlockchange"));
expect("the space bar cannot save an interrupted slide", find("result").hidden && find("capture").hidden);

find("start").click();
await settle();
find("capture").click(); // the end of a press that began before the capture
move(500);
expect("a press from before the capture does not start the slide", find("counts").textContent === "0");
press(" ");
move(800);
press(" ");
expect("the space bar marks both points", text("dpi-summary").includes("400 DPI"));
fakeMouse.mode = "option refused";
await measure(1600);
expect("adjusted and raw runs are not averaged", find("runs").children.length === 1);
expect("setting earlier runs aside is said", text("message").includes("set aside"));
fakeMouse.mode = "raw";
find("clear").click();

for (const counts of [800, 800, 800]) await measure(counts);
expect("the series to be set aside is plotted first", find("run-plot").querySelectorAll(".plot-mark").length === 3);
fakeMouse.mode = "option refused";
await measure(800);
expect("a plotted series set aside leaves no marks and no room",
  find("run-plot").children.length === 0 && takesNoRoom("run-plot") && takesNoRoom("plot-note"));
fakeMouse.mode = "raw";
find("clear").click();
for (const counts of [800, 800, 800]) await measure(counts);
find("clear").click();
expect("cleared runs leave no marks in the hidden plot", find("run-plot").children.length === 0);
for (const counts of [800, 800, 800]) await measure(counts);
type("target", "");
expect("a hidden result keeps no marks either", find("run-plot").children.length === 0);
type("target", "800");
find("clear").click();

type("target", "");
await measure(800);
expect("the message does not point to a hidden result", find("message").textContent.includes("Enter a target"));
type("target", "800");
find("clear").click();

type("distance", "25.678");
expect("the ruler's label shows at most two decimals",
  find("ruler").querySelector(".ruler-figure").textContent === "25.68\u00a0cm");
find("clear").click();
for (let count = 0; count < 21; count += 1) await measure(8090);
const wideBand = find("run-plot").querySelector(".plot-band").getBBox();
expect("21 equal runs all fit in the box",
  [...find("run-plot").querySelectorAll(".plot-mark")].every((mark) => {
    const box = mark.getBBox();
    return box.x >= wideBand.x - 0.01 && box.x + box.width <= wideBand.x + wideBand.width + 0.01;
  }) && find("run-plot").querySelectorAll(".plot-mark").length === 21);
find("clear").click();

type("distance", "12.7");
await measure(400);
expect("80 DPI is not counted", find("result").hidden && find("message").textContent.includes("not counted"));

type("distance", "5.08");
await measure(800);
expect("one run is provisional", !find("provisional").hidden && !find("sensitivity").classList.contains("is-settled"));
expect("no plot for one run, and it takes no room", takesNoRoom("run-plot") && takesNoRoom("plot-note"));
for (const counts of [800, 800]) await measure(counts);
expect("three runs are listed", find("runs").children.length === 3);
expect("400 DPI gives 2.00", find("sensitivity").textContent === "2.00");
expect("the DPI is shown", text("dpi-summary").includes("400 DPI"));
expect("equal runs are good to use", text("run-advice") === "Your runs repeat within 0.0%. Good to use.");
expect("agreeing runs fill the figure", find("provisional").hidden && find("sensitivity").classList.contains("is-settled"));
expect("the solid figure has no stroke to close its counters",
  getComputedStyle(find("sensitivity"), "::after").getPropertyValue("-webkit-text-stroke-width") === "0px");
expect("three runs are plotted", !find("run-plot").hasAttribute("hidden")
  && find("run-plot").querySelectorAll(".plot-mark").length === 3);
expect("raw movement gives no warning", find("acceleration-warning").hidden);

await measure(1000);
expect("an uneven run is pointed out", find("run-advice").textContent.includes("differ"));
expect("runs that differ are provisional", !find("provisional").hidden && !find("sensitivity").classList.contains("is-settled"));
expect("a run past the axis gets an arrowhead", find("run-plot").querySelectorAll(".plot-arrow").length === 1);

type("target", "");
expect("an empty target hides the result", find("result").hidden);
expect("an empty target is explained", find("target-message").textContent.includes("Enter an eDPI"));
type("target", "800");

find("clear").click();
expect("clearing removes the result", find("result").hidden);

for (const mode of ["option refused", "option unknown"]) {
  fakeMouse.mode = mode;
  await measure(800);
  expect(`${mode}: the run still counts`, find("runs").children.length === 1);
  expect(`${mode}: the warning shows`, !find("acceleration-warning").hidden);
  find("clear").click();
}

fakeMouse.mode = "capture refused";
find("start").click();
await settle();
expect("a refused capture is explained", find("message").textContent.includes("did not hand over"));
expect("a refused capture can be tried again", !find("content").inert && find("capture").hidden);
fakeMouse.mode = "raw";

type("distance", "0");
find("start").click();
await settle();
expect("a distance of 0 is refused", text("distance-message").includes("Enter a distance") && find("capture").hidden);

type("distance", "25.7");
for (const counts of [8080, 8130, 8160]) await measure(counts);
const settledStatus = "Run 3 counted: 806 DPI. Sensitivity 1.00, good to use.";
expect("after a run the status line names the result and its standing", text("message") === settledStatus);
type("target", "");
expect("with the target emptied the status line asks for one",
  text("message") === "Run 3 counted: 806 DPI. Enter a target eDPI to see the result.");
type("target", "800");
expect("with the target mended the status line names the result again", text("message") === settledStatus);
await settle(100);
expect("after a run the figure is in view", find("figure-row").getBoundingClientRect().bottom <= innerHeight);
expect("about 800 DPI is named", find("common-setting").textContent.includes("close to 800"));
expect("the turn is that of the setting shown: 803 DPI x 1.00", find("game-check").textContent.includes("179°"));
expect("the game check names its distance and the yaw it assumes",
  text("game-check").includes("slide the mouse 25.7 cm") && text("game-check").includes("default yaw"));

type("distance", "25.4");
find("clear").click();
for (const counts of [100000, 100000, 103040]) await measure(counts);
expect("a spread just over 3% never reads 3.0%", text("run-advice").includes("differ by 3.1%"));
expect("runs that differ are told in the warning panel", find("run-advice").classList.contains("warning"));
find("clear").click();
for (const counts of [2167, 2200, 2233]) await measure(counts);
const band = find("run-plot").querySelector(".plot-band").getBBox();
expect("runs exactly 3% apart repeat, and every mark sits in the box",
  text("run-advice").startsWith("Your runs repeat within 3.0%") && !find("run-advice").classList.contains("warning")
  && find("run-plot").querySelectorAll(".plot-mark").length === 3
  && [...find("run-plot").querySelectorAll(".plot-mark")].every((mark) => {
    const box = mark.getBBox();
    return box.x >= band.x - 0.01 && box.x + box.width <= band.x + band.width + 0.01;
  }));
type("distance", "25.7");

type("target", "5000");
type("distance", "25.7");
find("clear").click();
await measure(4047);
expect("a setting above CS2's limit is pointed out", !find("too-high").hidden);
await measure(4047);
await measure(4047);
expect("agreeing runs above 8 are not called good to use",
  text("run-advice").includes("repeat within") && !text("run-advice").includes("Good to use"));
expect("a setting above 8 stays in outline", !find("sensitivity").classList.contains("is-settled"));
expect("no turn is promised above the limit", find("game-check").textContent.includes("Not possible"));
expect("no common setting above the limit is suggested", find("common-setting").textContent === "");
expect("above 8 the heading says it is too high and the panel says to clear the runs",
  text("result-heading") === "Too high for CS2" && text("too-high").includes("clear the runs"));
expect("above 8 the status line says so", text("message").endsWith("Sensitivity 12.50, too high for CS2."));
type("target", "800");
expect("a target that brings the setting within the limit takes the warning away",
  find("too-high").hidden && text("result-heading") === "Set this in CS2");
type("target", "5000");
find("clear").click();
for (const counts of [8080, 8130, 8160]) await measure(counts);
expect("after the runs are cleared, new runs alone make the result",
  find("runs").children.length === 3 && find("sensitivity").textContent === "6.23"
  && text("result-heading") === "Set this in CS2" && find("too-high").hidden);
type("target", "800");
expect("a setting within the limit is not", find("too-high").hidden);
find("clear").click();
for (const counts of [8080, 8130, 8160]) await measure(counts);

fakeMouse.mode = "never answers";
find("start").click();
await settle();
document.dispatchEvent(new Event("pointerlockchange"));
expect("a late release of the last capture does not stop a new run", !find("capture").hidden);
click();
click();
expect("clicks before the capture do nothing", !find("capture").hidden && find("counts").textContent === "0");
expect("Tab stays on the capture screen", press("Tab").defaultPrevented);
press("Escape");
expect("Esc leaves a capture that never comes", find("capture").hidden && !find("content").inert);
expect("Esc leaves Start ready to try again", !find("start").disabled && document.activeElement === find("start"));
fakeMouse.setLock(find("capture"));
expect("a capture that comes too late is given back", document.pointerLockElement === null);
expect("a capture that comes too late starts no run", find("capture").hidden && !find("content").inert);

fakeMouse.mode = "error event only";
find("start").click();
await settle();
expect("a refusal told only by an event ends the run", find("capture").hidden && !find("content").inert
  && text("message").includes("did not hand over"));
expect("after that refusal Start can be pressed again", !find("start").disabled && document.activeElement === find("start"));

fakeMouse.mode = "held";
fakeMouse.requests = [];
find("start").click();
await settle();
press("Escape");
fakeMouse.refuse(0, "NotSupportedError");
await settle();
expect("after Esc, a late refusal of raw movement asks the browser for nothing more",
  fakeMouse.requests.length === 1 && find("capture").hidden && !find("start").disabled);

fakeMouse.requests = [];
find("start").click();
await settle();
fakeMouse.refuse(0, "NotSupportedError");
await settle();
fakeMouse.refuseByEventOnly();
await settle(1200); // the page gives the second request a second to answer
expect("a second request refused by an event only ends the run",
  fakeMouse.requests.length === 2 && find("capture").hidden && !find("start").disabled
  && text("message").includes("did not hand over"));

fakeMouse.requests = [];
find("start").click();
await settle();
press("Escape");
find("start").click();
await settle();
fakeMouse.grant(0);
await settle();
expect("a late grant while a newer run waits is that run's capture: it moves on and keeps it",
  !find("capture").hidden && find("capture").dataset.phase === "placing" && document.pointerLockElement === find("capture"));
fakeMouse.grant(1);
await settle();
expect("the newer run's own grant after that changes nothing", find("capture").dataset.phase === "placing");
document.exitPointerLock();
await settle();

fakeMouse.requests = [];
find("start").click();
await settle();
press("Escape");
find("start").click();
await settle();
// A browser may hold the capture before it announces it: the old refusal arrives in between.
fakeMouse.lockedElement = find("capture");
fakeMouse.refuse(0, "NotSupportedError");
await settle();
document.dispatchEvent(new Event("pointerlockchange"));
fakeMouse.requests[1].resolve();
await settle();
expect("an old refusal arriving with a newer grant neither releases nor strands the newer run",
  find("capture").dataset.phase === "placing" && document.pointerLockElement === find("capture")
  && fakeMouse.requests.length === 2);
document.exitPointerLock();
await settle();
fakeMouse.mode = "raw";

expect("nothing scrolls sideways", document.documentElement.scrollWidth <= innerWidth);
const outside = performance.getEntriesByType("resource").filter((entry) => new URL(entry.name).origin !== location.origin);
expect("nothing is loaded from another site", outside.length === 0);
return JSON.stringify([...failures, ...pageErrors]);
