import {
  HIGHEST_DPI, HIGHEST_SENSITIVITY, LOWEST_DPI, averageDpi, commonDpiNear, degreesTurned,
  measuredDpi, numberWithin, sensitivityText, spread,
} from "./sensitivity.js";

const RUNS_WANTED = 3;
const WIDEST_GOOD_SPREAD = 0.03;
const WAIT_PROMPT = "Waiting for the browser to hand over the mouse";
const PLACE_PROMPT = "Put the mouse on the start mark, then click";
const SLIDE_PROMPT = "Slide to the end mark, then click";

const byId = (id) => {
  const element = document.getElementById(id);
  if (!element) throw new Error(`The page has no element "${id}".`);
  return element;
};

const distanceInput = byId("distance");
const targetInput = byId("target");
const startButton = byId("start");
const capture = byId("capture");

/** @type {{dpi: number, distanceCm: number, isRaw: boolean}[]} */
let runs = [];
/** The run being measured, or null. Its phase is "waiting" for the browser, "placing" or "sliding". */
let current = null;

const isCaptured = () => document.pointerLockElement === capture;
const say = (text) => { byId("message").textContent = text; };

function readField(input) {
  const value = numberWithin(input.value, Number(input.min), Number(input.max));
  input.setAttribute("aria-invalid", String(value === null));
  return value;
}

/**
 * Captures the mouse and says whether its movement is raw, meaning free of Windows
 * pointer speed and acceleration. A browser that does not know the option ignores it
 * without an error, so the getter notes whether the option was read at all.
 */
async function captureMouse() {
  let optionWasRead = false;
  const options = {
    get unadjustedMovement() {
      optionWasRead = true;
      return true;
    },
  };
  try {
    await capture.requestPointerLock(options);
    return optionWasRead;
  } catch (error) {
    if (error.name !== "NotSupportedError") throw error;
    await capture.requestPointerLock();
    return false;
  }
}

async function startRun() {
  const distanceCm = readField(distanceInput);
  if (distanceCm === null) {
    say(`Enter a distance from ${distanceInput.min} to ${distanceInput.max} cm.`);
    distanceInput.focus();
    return;
  }
  say("");
  const run = { phase: "waiting", distanceCm, horizontal: 0, vertical: 0, isRaw: false, wasPressed: false };
  current = run;
  byId("capture-title").textContent = WAIT_PROMPT;
  byId("counts").textContent = "0";
  capture.hidden = false;
  byId("content").inert = true;
  capture.focus();
  startButton.disabled = true; // one request at a time, even when Esc gives up on this one
  try {
    run.isRaw = await captureMouse().finally(() => { startButton.disabled = false; });
  } catch (error) {
    console.error(error);
    if (current === run) endRun("The browser did not hand over the mouse. Wait two seconds and press the button again.");
  }
}

/** Closes the capture screen. The run is over, whether it was counted or not. */
function endRun(text) {
  current = null;
  capture.hidden = true;
  byId("content").inert = false;
  startButton.focus();
  say(text);
  if (document.pointerLockElement) document.exitPointerLock();
}

function addMovement(event) {
  if (current?.phase !== "sliding" || !isCaptured()) return;
  current.horizontal += event.movementX;
  current.vertical += event.movementY;
  byId("counts").textContent = Math.round(Math.hypot(current.horizontal, current.vertical));
}

/** The first click marks the start of the slide, the second its end. Nothing else counts a run. */
function markPoint() {
  if (!isCaptured()) return; // the release is announced a moment after it happens
  if (current?.phase === "placing") {
    current.phase = "sliding";
    byId("capture-title").textContent = SLIDE_PROMPT;
  } else if (current?.phase === "sliding") {
    countRun(current);
  }
}

function onPress() {
  if (current && isCaptured()) current.wasPressed = true;
}

/** Ignores the end of a press that began before the capture. */
function onCaptureClick() {
  if (!current?.wasPressed) return;
  current.wasPressed = false;
  markPoint();
}

function countRun({ horizontal, vertical, distanceCm, isRaw }) {
  const dpi = measuredDpi(horizontal, vertical, distanceCm);
  if (dpi < LOWEST_DPI || dpi > HIGHEST_DPI) {
    endRun("That run did not look right, so it was not counted. Slide the full distance, then click.");
    return;
  }
  // Raw and adjusted movement are different measurements, so they are never averaged together.
  runs = [...runs.filter((run) => run.isRaw === isRaw), { dpi, distanceCm, isRaw }];
  showResult();
  const next = byId("result").hidden ? "Enter a target eDPI to see the result." : "The result is below.";
  endRun(`Run ${runs.length} counted: ${Math.round(dpi)} DPI. ${next}`);
}

function onCaptureChange() {
  if (isCaptured() && current === null) {
    document.exitPointerLock(); // granted after the run was cancelled
  } else if (isCaptured() && current.phase === "waiting") {
    current.phase = "placing";
    byId("capture-title").textContent = PLACE_PROMPT;
  } else if (!isCaptured() && current !== null && current.phase !== "waiting") {
    endRun("That run was stopped before the second click, so it was not counted.");
  }
}

function onKey(event) {
  if (current === null) return;
  if (event.key === "Escape" && current.phase === "waiting") {
    endRun("");
  } else if (event.key === "Tab") {
    event.preventDefault(); // nothing else on the page can be used until the run ends
  } else if (event.key === " ") {
    event.preventDefault();
    if (!event.repeat) markPoint();
  }
}

function runAdvice(dpis) {
  if (dpis.length < RUNS_WANTED) {
    const left = RUNS_WANTED - dpis.length;
    return `${left} more ${left === 1 ? "run" : "runs"} will make this more certain.`;
  }
  const percent = (spread(dpis) * 100).toFixed(1);
  return spread(dpis) <= WIDEST_GOOD_SPREAD
    ? `Your runs agree within ${percent}%. Good to use.`
    : `Your runs differ by ${percent}%. Clear them and slide more slowly.`;
}

function showResult() {
  const targetEdpi = readField(targetInput);
  byId("target-message").textContent = targetEdpi === null
    ? `Enter an eDPI from ${targetInput.min} to ${targetInput.max}.` : "";
  byId("result").hidden = runs.length === 0 || targetEdpi === null;
  if (byId("result").hidden) return;

  const dpis = runs.map((run) => run.dpi);
  const dpi = averageDpi(dpis);
  const setting = sensitivityText(targetEdpi, dpi);
  byId("sensitivity").textContent = setting;
  const isUsable = (text) => Number(text) <= HIGHEST_SENSITIVITY;
  byId("too-high").hidden = isUsable(setting);
  byId("dpi-summary").textContent = `The mouse measures about ${Math.round(dpi)} DPI.`;

  const common = commonDpiNear(dpi);
  const commonSetting = common === null ? null : sensitivityText(targetEdpi, common);
  byId("common-setting").textContent = commonSetting === null || !isUsable(commonSetting) ? ""
    : `That is close to ${common}, a common mouse setting. If it is set to ${common}, use ${commonSetting}.`;
  const areRaw = runs.every((run) => run.isRaw);
  byId("run-advice").textContent = areRaw ? runAdvice(dpis) : "";
  byId("acceleration-warning").hidden = areRaw;

  byId("runs").replaceChildren(...dpis.map((runDpi) => {
    const item = document.createElement("li");
    item.textContent = `${Math.round(runDpi)} DPI`;
    return item;
  }));
  const { distanceCm } = runs[runs.length - 1];
  const degrees = Math.round(degreesTurned(Number(setting) * dpi, distanceCm));
  byId("game-check").textContent = !isUsable(setting) ? "Not possible until the sensitivity is 8 or less."
    : `With this setting, slide the mouse ${distanceCm} cm straight sideways in CS2, without scoping. You should turn about ${degrees}°; 180° is facing backwards.`;
}

startButton.addEventListener("click", startRun);
// A whole click, not the press alone: otherwise its release would land on the page underneath.
capture.addEventListener("mousedown", onPress);
capture.addEventListener("click", onCaptureClick);
document.addEventListener("keydown", onKey);
document.addEventListener("mousemove", addMovement);
document.addEventListener("pointerlockchange", onCaptureChange);
targetInput.addEventListener("input", showResult);
distanceInput.addEventListener("input", () => readField(distanceInput));
byId("clear").addEventListener("click", () => {
  runs = [];
  showResult();
  say("");
  startButton.focus();
});

if (!("requestPointerLock" in capture) || !matchMedia("(any-pointer: fine)").matches) {
  startButton.disabled = true;
  say("Open this page on a computer with a mouse: this browser cannot measure one.");
}
