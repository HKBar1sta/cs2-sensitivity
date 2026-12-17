// Uses the page as a person would, with the fake mouse. Returns the list of failed checks.
const failures = [];
const find = (id) => document.getElementById(id);
const expect = (what, isTrue) => { if (!isTrue) failures.push(what); };
const settle = () => new Promise((resolve) => setTimeout(resolve, 30));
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
  for (let step = 0; step < 10; step += 1) {
    move(counts / 10);
  }
};
const measure = async (counts) => {
  await slide(counts);
  click();
  await settle();
};

expect("no result before a run", find("result").hidden);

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
expect("movement after the second click does not count", find("dpi-summary").textContent.includes("400 DPI"));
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
expect("the space bar marks both points", find("dpi-summary").textContent.includes("400 DPI"));
fakeMouse.mode = "option refused";
await measure(1600);
expect("adjusted and raw runs are not averaged", find("runs").children.length === 1);
fakeMouse.mode = "raw";
find("clear").click();

type("target", "");
await measure(800);
expect("the message does not point to a hidden result", find("message").textContent.includes("Enter a target"));
type("target", "800");
find("clear").click();

type("distance", "12.7");
await measure(400);
expect("80 DPI is not counted", find("result").hidden && find("message").textContent.includes("not counted"));

type("distance", "5.08");
for (const counts of [800, 800, 800]) await measure(counts);
expect("three runs are listed", find("runs").children.length === 3);
expect("400 DPI gives 2.00", find("sensitivity").textContent === "2.00");
expect("the DPI is shown", find("dpi-summary").textContent.includes("400 DPI"));
expect("equal runs are good to use", find("run-advice").textContent.includes("Good to use"));
expect("raw movement gives no warning", find("acceleration-warning").hidden);

await measure(1000);
expect("an uneven run is pointed out", find("run-advice").textContent.includes("differ"));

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
expect("a distance of 0 is refused", find("message").textContent.includes("Enter a distance") && find("capture").hidden);

type("distance", "25.7");
for (const counts of [8080, 8130, 8160]) await measure(counts);
expect("about 800 DPI is named", find("common-setting").textContent.includes("close to 800"));
expect("the turn is that of the setting shown: 803 DPI x 1.00", find("game-check").textContent.includes("179°"));

type("target", "5000");
type("distance", "25.7");
find("clear").click();
await measure(4047);
expect("a setting above CS2's limit is pointed out", !find("too-high").hidden);
expect("no turn is promised above the limit", find("game-check").textContent.includes("Not possible"));
expect("no common setting above the limit is suggested", find("common-setting").textContent === "");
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
expect("no second request while one is open", find("start").disabled);
fakeMouse.setLock(find("capture"));
expect("a capture that comes too late is given back", document.pointerLockElement === null);

expect("nothing scrolls sideways", document.documentElement.scrollWidth <= innerWidth);
const outside = performance.getEntriesByType("resource").filter((entry) => new URL(entry.name).origin !== location.origin);
expect("nothing is loaded from another site", outside.length === 0);
return JSON.stringify([...failures, ...pageErrors]);
