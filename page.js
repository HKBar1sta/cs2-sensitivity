import {
  HIGHEST_DPI, HIGHEST_SENSITIVITY, LOWEST_DPI, SPREAD_TOLERANCE, WIDEST_GOOD_SPREAD, averageDpi,
  commonDpiNear, degreesTurned, measuredDpi, numberWithin, runsRepeat, sensitivityText, spreadPercentText,
} from "./sensitivity.js";

const RUNS_WANTED = 3;
const WAIT_PROMPT = "Waiting for the browser to hand over the mouse";
const PLACE_PROMPT = "Put the mouse on the start mark, then click";
const SLIDE_PROMPT = "Slide to the end mark, then click";
const REFUSED_TEXT = "The browser did not hand over the mouse. Wait two seconds and press the button again.";
const SET_ASIDE_TEXT = "The earlier runs were set aside: they were measured with a different kind of mouse movement, and the two are not averaged together.";
const SCALE_NOTE = "Diagram, not to scale";
const STALE_SCALE_NOTE = "Diagram of the last valid distance, not to scale";
const USABLE_HEADING = "Set this in CS2";
const TOO_HIGH_HEADING = "Too high for CS2";
const NBSP = "\u00a0";
/** A distance as the page writes it: at most two decimals, so float noise never shows. */
const cmText = (cm) => String(Math.round(cm * 100) / 100);
// A refusal announced while the request without the option is out may be the first request's,
// announced late; the second request has this long to answer before the run ends.
const RETRY_ANSWER_MS = 1000;
// The room left under the result figure when a run brings it into view.
const FIGURE_MARGIN_PX = 16;

// The three bank cards are ID-1 cards, 85.6 × 54 mm; three end to end make 25.68 cm.
const CARD_DISTANCE_CM = 25.7;
const CARD_LENGTH_CM = 8.56;
const CARD_HEIGHT_CM = 5.4;
const CARD_CORNER_CM = 0.318;
// Every centimetre is ticked up to here, every fifth beyond, so long distances stay legible.
const EVERY_CM_UP_TO = 40;
// The page's drawing labels its distance as one large figure, a tenth of the drawing's width and
// from 2.5 to 5 rem (4 rem in a 40 rem page). Its figures rise 0.72 em above the baseline
// (measured in WebKit), which places the cards under it.
const FIGURE_PER_WIDTH = 0.1;
const SMALLEST_FIGURE_REM = 2.5;
const LARGEST_FIGURE_REM = 5;
const FIGURE_RISE_EM = 0.72;
const FIGURE_CLEAR_OF_ZERO_PX = 24; // the room the "0" and a gap take at the ruler's start

const byId = (id) => {
  const element = document.getElementById(id);
  if (!element) throw new Error(`The page has no element "${id}".`);
  return element;
};

const distanceInput = byId("distance");
const targetInput = byId("target");
const startButton = byId("start");
const capture = byId("capture");
const drawing = byId("drawing");
const ruler = byId("ruler");
const captureRuler = byId("capture-ruler");
const runPlot = byId("run-plot");
const figure = byId("sensitivity");
const resultSection = byId("result");

/** @type {{dpi: number, distanceCm: number, isRaw: boolean}[]} */
let runs = [];
/** The run being measured, or null. Its phase is "waiting" for the browser, "placing" or "sliding". */
let current = null;
/** The distance the drawing shows: the last valid one typed. */
let drawnDistance = Number(distanceInput.value);
/** The last run counted, while the status line still tells of it; null once it says anything else. */
let lastCounted = null;

const isCaptured = () => document.pointerLockElement === capture;
/** Writes a live line only when its words change, so a screen reader does not hear them twice. */
const writeLive = (id, text) => {
  const line = byId(id);
  if (line.textContent !== text) line.textContent = text;
};
const writeStatus = (text) => writeLive("message", text);
const say = (text) => {
  lastCounted = null;
  writeStatus(text);
};
const prefersLessMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const distanceError = () => `Enter a distance from ${distanceInput.min} to ${distanceInput.max}${NBSP}cm.`;

function readField(input) {
  const value = numberWithin(input.value, Number(input.min), Number(input.max));
  input.setAttribute("aria-invalid", String(value === null));
  return value;
}

function setPhase(phase) {
  current.phase = phase;
  capture.dataset.phase = phase;
}

// Drawing

function svgElement(name, attributes, text) {
  const element = document.createElementNS("http://www.w3.org/2000/svg", name);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, String(value));
  if (text !== undefined) element.textContent = text;
  return element;
}

/**
 * With a large reader's font on a narrow screen the figure, kept at its smallest size, can reach
 * the "0": its number is then made smaller until the figure and its unit fit in the room given.
 */
function fitFigure(svg, room) {
  const figure = svg.querySelector(".ruler-figure");
  const unit = figure?.querySelector(".ruler-unit");
  if (!figure || !unit) return;
  const whole = figure.getComputedTextLength();
  const unitWidth = unit.getComputedTextLength();
  if (whole === 0 || whole <= room) return; // not laid out yet, or it fits
  const size = parseFloat(figure.getAttribute("font-size"));
  figure.setAttribute("font-size", size * Math.max(0, room - unitWidth) / (whole - unitWidth));
}

/**
 * Draws the ruler diagram at the svg's own width, in CSS pixels, so its labels keep their size.
 * Returns the ticks and the cards, for the opening. A diagram, not to scale: the ruler always
 * fills the width, and only "0" and the distance are labelled.
 */
function drawRuler(svg, distanceCm, { isCapture }) {
  const width = Math.floor(svg.getBoundingClientRect().width);
  if (width === 0) return { ticks: [], cards: [] };
  const stripHeight = isCapture ? 64 : 44;
  const top = isCapture ? 40 : 2; // room above for the start dot and the end target on the capture screen
  const start = 18;
  const end = width - 18;
  const perCm = (end - start) / distanceCm;
  const labelY = top + stripHeight + 22;
  // The outline is inset by half its widest stroke, so none of it is cut at the drawing's edge.
  const parts = [svgElement("rect", { class: "ruler-body", x: 2, y: top, width: width - 4, height: stripHeight })];
  const mark = (x, label) => {
    const group = svgElement("g", {});
    group.append(svgElement("line", { class: "tick tick-mark", x1: x, x2: x, y1: top, y2: top + stripHeight + 6 }), label);
    return group;
  };
  const smallLabel = (x, anchor, text) => svgElement("text", { class: "ruler-label", x, y: labelY, "text-anchor": anchor }, text);
  const ticks = [mark(start, smallLabel(start, "middle", "0"))];
  for (let cm = 1; cm < distanceCm; cm += 1) {
    if (cm > EVERY_CM_UP_TO && cm % 5 !== 0) continue;
    const isFifth = cm % 5 === 0;
    const x = start + cm * perCm;
    ticks.push(svgElement("line", {
      class: isFifth ? "tick tick-five" : "tick", x1: x, x2: x, y1: top, y2: top + stripHeight * (isFifth ? 0.45 : 0.28),
    }));
  }
  let labelBottom = labelY;
  if (isCapture) {
    ticks.push(mark(end, smallLabel(end + 12, "end", `${cmText(distanceCm)}${NBSP}cm`)));
  } else {
    // The large figure hangs from the line the "0" hangs from, its right edge on the end mark.
    const remPx = parseFloat(getComputedStyle(document.documentElement).fontSize);
    const figurePx = Math.min(LARGEST_FIGURE_REM * remPx, Math.max(SMALLEST_FIGURE_REM * remPx, FIGURE_PER_WIDTH * width));
    labelBottom = labelY - FIGURE_RISE_EM * remPx + FIGURE_RISE_EM * figurePx;
    const figure = svgElement("text", {
      class: "ruler-figure", x: end, y: labelBottom, "text-anchor": "end", "font-size": figurePx,
    }, cmText(distanceCm));
    figure.append(svgElement("tspan", { class: "ruler-unit" }, `${NBSP}cm`));
    ticks.push(mark(end, figure));
  }
  parts.push(...ticks);
  if (isCapture) {
    // The start dot is outlined while the mouse is placed and filled once the start is recorded;
    // while sliding, the end mark becomes the target. Nothing between them: no position is known.
    const target = svgElement("g", { class: "end-target" });
    target.append(
      svgElement("circle", { class: "end-target-ring", cx: end, cy: top - 20, r: 14 }),
      svgElement("circle", { class: "end-target-centre", cx: end, cy: top - 20, r: 4 }),
    );
    parts.push(svgElement("circle", { class: "start-dot", cx: start, cy: top - 20, r: 9 }), target);
  }

  let height = labelBottom + 8;
  const cards = [];
  if (!isCapture && distanceCm === CARD_DISTANCE_CM) {
    const cardTop = labelBottom + 14;
    const cardWidth = CARD_LENGTH_CM * perCm;
    const cardHeight = CARD_HEIGHT_CM * perCm;
    for (let index = 0; index < 3; index += 1) {
      const x = start + index * cardWidth;
      const card = svgElement("g", {});
      card.append(
        svgElement("rect", { class: "card", x, y: cardTop, width: cardWidth, height: cardHeight, rx: CARD_CORNER_CM * perCm }),
        svgElement("rect", {
          class: "chip", x: x + 0.9 * perCm, y: cardTop + 1.8 * perCm, width: 1.1 * perCm, height: 0.85 * perCm, rx: 0.12 * perCm,
        }),
      );
      cards.push(card);
    }
    parts.push(...cards);
    height = cardTop + cardHeight + 4; // room for the cards' outline
  }
  svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
  svg.setAttribute("height", String(height));
  svg.replaceChildren(...parts);
  if (!isCapture) fitFigure(svg, end - start - FIGURE_CLEAR_OF_ZERO_PX);
  return { ticks, cards };
}

function drawPageRuler() {
  const hasCards = drawnDistance === CARD_DISTANCE_CM;
  labelRuler();
  byId("card-note").hidden = !hasCards;
  return drawRuler(ruler, drawnDistance, { isCapture: false });
}

/** Names the page's drawing, and says when it shows the last valid distance and not the field's. */
function labelRuler() {
  const isStale = drawing.classList.contains("is-stale");
  ruler.setAttribute("aria-label", `${isStale ? "The last valid distance: a" : "A"} ruler from 0 to ${cmText(drawnDistance)}${NBSP}cm`
    + (drawnDistance === CARD_DISTANCE_CM ? ", with three bank cards end to end under it" : ""));
}

/** The opening: the ticks appear in turn from 0 to the distance, then the cards; under 700 ms. */
function playOpening({ ticks, cards }) {
  if (prefersLessMotion() || typeof Element.prototype.animate !== "function") return;
  const tickSpan = 380;
  const step = ticks.length > 1 ? tickSpan / (ticks.length - 1) : 0;
  const appear = (element, delay, duration) => element.animate(
    [{ opacity: 0 }, { opacity: 1 }], { duration, delay, easing: "ease-out", fill: "backwards" });
  ticks.forEach((tick, index) => appear(tick, index * step, 180));
  cards.forEach((card, index) => appear(card, tickSpan + index * 40, 160)); // the last ends by 660 ms
}

/**
 * The runs on a short axis: a band 3% of the average wide, from the lowest run, so every mark
 * sits inside it exactly when the runs repeat. A margin of half the band each side; a run past
 * the margin is drawn at its edge with an arrowhead pointing out.
 */
function drawRunPlot(dpis) {
  const width = Math.floor(runPlot.getBoundingClientRect().width);
  if (width === 0) return;
  const axisY = 22;
  const left = 12;
  const right = width - 22; // room for an arrowhead
  const lowest = Math.min(...dpis);
  const bandWidth = WIDEST_GOOD_SPREAD * averageDpi(dpis);
  const bandTop = lowest + (WIDEST_GOOD_SPREAD + SPREAD_TOLERANCE) * averageDpi(dpis); // as runsRepeat judges
  const from = lowest - bandWidth / 2;
  const to = lowest + bandWidth * 1.5;
  const xOf = (dpi) => left + ((Math.min(dpi, to) - from) / (to - from)) * (right - left);
  const bandLeft = xOf(lowest);
  const bandRight = xOf(lowest + bandWidth);
  // Marks 4 px wide, 2 px apart; narrower and closer when that many side by side would not fit in the box.
  const shrink = Math.min(1, (bandRight - bandLeft) / (dpis.length * 6 - 2)); // n marks and n - 1 gaps
  const markWidth = 4 * shrink;
  const markGap = 2 * shrink;

  const parts = [
    svgElement("line", { class: "plot-axis", x1: left, x2: right, y1: axisY, y2: axisY }),
    svgElement("rect", { class: "plot-band", x: bandLeft, y: axisY - 14, width: bandRight - bandLeft, height: 28 }),
    svgElement("text", { class: "plot-label", x: (bandLeft + bandRight) / 2, y: axisY + 38, "text-anchor": "middle" }, "3%"),
  ];
  // Runs that would overlap are set side by side, 2 px apart, centred where they fall.
  const sorted = [...dpis].sort((a, b) => a - b);
  const groups = [];
  for (const dpi of sorted) {
    const last = groups[groups.length - 1];
    if (last && xOf(dpi) - xOf(last[last.length - 1]) < markWidth + markGap) last.push(dpi);
    else groups.push([dpi]);
  }
  for (const group of groups) {
    const span = group.length * markWidth + (group.length - 1) * markGap;
    const centre = group.reduce((sum, dpi) => sum + xOf(dpi), 0) / group.length;
    let groupLeft = centre - span / 2;
    if (group.every((dpi) => dpi <= bandTop)) {
      groupLeft = Math.min(Math.max(groupLeft, bandLeft), bandRight - span); // in the band stays in the band
    }
    group.forEach((dpi, index) => {
      const x = groupLeft + index * (markWidth + markGap);
      parts.push(svgElement("rect", { class: "plot-mark", x, y: axisY - 12, width: markWidth, height: 24 }));
      if (dpi > to) {
        const tip = x + markWidth + 12;
        parts.push(svgElement("polygon", {
          class: "plot-arrow", points: `${x + markWidth + 3},${axisY - 7} ${tip},${axisY} ${x + markWidth + 3},${axisY + 7}`,
        }));
      }
    });
  }
  const height = axisY + 46;
  runPlot.setAttribute("viewBox", `0 0 ${width} ${height}`);
  runPlot.setAttribute("height", String(height));
  runPlot.replaceChildren(...parts);
}

// Measuring

/**
 * Captures the mouse and says whether its movement is raw, meaning free of Windows
 * pointer speed and acceleration. A browser that does not know the option ignores it
 * without an error, so the getter notes whether the option was read at all.
 */
async function captureMouse(run) {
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
    if (current !== run) return false; // cancelled while the first request was out: ask no more
    run.isRetrying = true;
    await capture.requestPointerLock();
    return false;
  }
}

async function startRun() {
  const distanceCm = readField(distanceInput);
  if (distanceCm === null) {
    writeLive("distance-message", distanceError());
    distanceInput.focus();
    return;
  }
  say("");
  const run = {
    phase: "waiting", distanceCm, horizontal: 0, vertical: 0, isRaw: false, wasPressed: false,
    isRetrying: false,
  };
  current = run;
  setPhase("waiting");
  byId("capture-title").textContent = WAIT_PROMPT;
  byId("counts").textContent = "0";
  capture.hidden = false;
  drawRuler(captureRuler, distanceCm, { isCapture: true });
  byId("content").inert = true;
  capture.focus();
  startButton.disabled = true; // until this run ends
  try {
    const isRaw = await captureMouse(run);
    if (current !== run) {
      giveBackLateCapture();
      return;
    }
    run.isRaw = isRaw;
    if (run.phase === "waiting" && isCaptured()) beginPlacing();
  } catch (error) {
    console.error(error);
    if (current === run) endRun(REFUSED_TEXT); // a run already over is not ended again
  }
}

function beginPlacing() {
  setPhase("placing");
  byId("capture-title").textContent = PLACE_PROMPT;
}

/**
 * A grant that answers a run already over is given back only when no run is open. Every request
 * on this page asks for the same thing, so a newer run that is waiting takes the capture as its
 * own (see onCaptureChange); releasing it here would strand that run.
 */
function giveBackLateCapture() {
  if (isCaptured() && current === null) document.exitPointerLock();
}

/**
 * Some browsers refuse only by this event, with no promise or one that never settles. It is
 * handled a task later: a browser that rejects the request for raw movement may announce that
 * refusal here too, after the request without the option has already been made. That second
 * request then answers by its own promise; if it has not answered within RETRY_ANSWER_MS, the
 * refusal is taken to be its own and the run ends.
 */
function onCaptureError() {
  const run = current;
  if (run === null) return;
  const endIfStillWaiting = () => {
    if (current === run && run.phase === "waiting") endRun(REFUSED_TEXT);
  };
  setTimeout(() => {
    if (run.isRetrying) setTimeout(endIfStillWaiting, RETRY_ANSWER_MS);
    else endIfStillWaiting();
  }, 0);
}

/** Closes the capture screen. The run is over, whether it was counted or not. */
function endRun(text) {
  current = null;
  capture.hidden = true;
  byId("content").inert = false;
  startButton.disabled = false;
  if (!startButton.hidden) startButton.focus();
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
    setPhase("sliding");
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
  const isSettingAside = runs.some((run) => run.isRaw !== isRaw);
  runs = [...runs.filter((run) => run.isRaw === isRaw), { dpi, distanceCm, isRaw }];
  endRun("");
  lastCounted = { number: runs.length, dpi, isSettingAside };
  showResult(); // writes the status line too
  if (!resultSection.hidden) {
    announceFigure();
    bringFigureIntoView();
  }
}

/**
 * Scrolls only as far as the result figure needs to be seen, so Start stays in view wherever
 * both fit. Instant, as the capture screen closes: a smooth scroll's length is the browser's to
 * choose and may pass the 300 ms that movement here is held to.
 */
function bringFigureIntoView() {
  const needed = byId("figure-row").getBoundingClientRect().bottom + FIGURE_MARGIN_PX - innerHeight;
  if (needed <= 0) return;
  window.scrollBy(0, needed); // the stylesheet sets no scroll-behavior, so this is instant
}

/** A new result arrives by opacity and a slight scale; under reduced motion, by opacity alone. */
function announceFigure() {
  if (typeof figure.animate !== "function") return;
  const from = prefersLessMotion() ? { opacity: 0 } : { opacity: 0, transform: "scale(0.96)" };
  const to = prefersLessMotion() ? { opacity: 1 } : { opacity: 1, transform: "scale(1)" };
  figure.animate([from, to], { duration: 250, easing: "ease-out" });
}

function onCaptureChange() {
  if (isCaptured() && current === null) {
    document.exitPointerLock(); // granted after the run was cancelled
  } else if (isCaptured() && current.phase === "waiting") {
    beginPlacing(); // whichever request was granted: each asks for the same capture, with the same option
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

// The result

/** Usable (8 or less), raw and repeating are separate; "Good to use" needs all three. */
function runAdvice(dpis, isUsable) {
  if (dpis.length < RUNS_WANTED) {
    const left = RUNS_WANTED - dpis.length;
    return `${left} more ${left === 1 ? "run" : "runs"} will make this more certain.`;
  }
  const percent = spreadPercentText(dpis);
  if (!runsRepeat(dpis)) return `Your runs differ by ${percent}. Clear them and slide more slowly.`;
  return `Your runs repeat within ${percent}.${isUsable ? " Good to use." : ""}`;
}

/** The status line after a run: the run, then the result as it now stands, or what it waits for. */
function tellRunStatus(resultText) {
  if (lastCounted === null) return;
  const { number, dpi, isSettingAside } = lastCounted;
  const next = resultText ?? "Enter a target eDPI to see the result.";
  writeStatus(`Run ${number} counted: ${Math.round(dpi)}${NBSP}DPI. ${next}${isSettingAside ? ` ${SET_ASIDE_TEXT}` : ""}`);
}

function showResult() {
  const targetEdpi = readField(targetInput);
  writeLive("target-message", targetEdpi === null
    ? `Enter an eDPI from ${targetInput.min} to ${targetInput.max}.` : "");
  resultSection.hidden = runs.length === 0 || targetEdpi === null;
  if (resultSection.hidden) {
    showRunPlot(null);
    tellRunStatus(null);
    return;
  }

  const dpis = runs.map((run) => run.dpi);
  const dpi = averageDpi(dpis);
  const setting = sensitivityText(targetEdpi, dpi);
  const isUsable = (text) => Number(text) <= HIGHEST_SENSITIVITY;
  const areRaw = runs.every((run) => run.isRaw);
  const haveAgreed = areRaw && dpis.length >= RUNS_WANTED && runsRepeat(dpis);

  figure.textContent = setting;
  figure.dataset.figure = setting;
  figure.classList.toggle("is-settled", haveAgreed && isUsable(setting));
  byId("result-heading").textContent = isUsable(setting) ? USABLE_HEADING : TOO_HIGH_HEADING;
  byId("provisional").hidden = haveAgreed;
  byId("too-high").hidden = isUsable(setting);
  byId("dpi-summary").textContent = `The mouse measures about ${Math.round(dpi)}${NBSP}DPI.`;

  const common = commonDpiNear(dpi);
  const commonSetting = common === null ? null : sensitivityText(targetEdpi, common);
  byId("common-setting").textContent = commonSetting === null || !isUsable(commonSetting) ? ""
    : `That is close to ${common}, a common mouse setting. If it is set to ${common}, use ${commonSetting}.`;
  const advice = areRaw ? runAdvice(dpis, isUsable(setting)) : "";
  byId("run-advice-text").textContent = advice;
  byId("run-advice").hidden = advice === "";
  byId("run-advice").classList.toggle("warning", areRaw && dpis.length >= RUNS_WANTED && !runsRepeat(dpis));
  byId("acceleration-warning").hidden = areRaw;

  showRunPlot(areRaw && dpis.length >= RUNS_WANTED ? dpis : null);
  byId("runs").replaceChildren(...dpis.map((runDpi) => {
    const item = document.createElement("li");
    item.textContent = `${Math.round(runDpi)}${NBSP}DPI`;
    return item;
  }));
  const { distanceCm } = runs[runs.length - 1];
  const degrees = Math.round(degreesTurned(Number(setting) * dpi, distanceCm));
  byId("game-check").textContent = !isUsable(setting) ? "Not possible until the sensitivity is 8 or less."
    : `With this setting, slide the mouse ${cmText(distanceCm)}${NBSP}cm straight sideways in CS2, without scoping. You should turn about ${degrees}°; 180° is facing backwards. This assumes the game’s default yaw.`;
  const standing = !isUsable(setting) ? "too high for CS2" : haveAgreed ? "good to use" : "provisional";
  tellRunStatus(`Sensitivity ${setting}, ${standing}.`);
}

/** Draws the runs, or with null hides and empties the plot, so no marks of an earlier series are kept. */
function showRunPlot(dpis) {
  runPlot.toggleAttribute("hidden", dpis === null);
  byId("plot-note").hidden = dpis === null;
  if (dpis !== null) {
    drawRunPlot(dpis);
    return;
  }
  runPlot.replaceChildren();
  runPlot.removeAttribute("viewBox");
  runPlot.removeAttribute("height");
}

function onDistanceInput() {
  const distanceCm = readField(distanceInput);
  drawing.classList.toggle("is-stale", distanceCm === null);
  byId("scale-note").textContent = distanceCm === null ? STALE_SCALE_NOTE : SCALE_NOTE;
  if (distanceCm === null) { // the last valid drawing stays, dimmed, until the field is mended
    labelRuler();
    return;
  }
  writeLive("distance-message", "");
  drawnDistance = distanceCm;
  drawPageRuler();
}

function onDistanceChange() {
  writeLive("distance-message", readField(distanceInput) === null ? distanceError() : "");
}

/** Redraws a drawing when the width it is drawn at changes. */
function redrawOnResize(element, draw) {
  let drawnWidth = element.clientWidth;
  new ResizeObserver(() => {
    if (element.clientWidth === drawnWidth) return;
    drawnWidth = element.clientWidth;
    draw();
  }).observe(element);
}

startButton.addEventListener("click", startRun);
// A whole click, not the press alone: otherwise its release would land on the page underneath.
capture.addEventListener("mousedown", onPress);
capture.addEventListener("click", onCaptureClick);
document.addEventListener("keydown", onKey);
document.addEventListener("mousemove", addMovement);
document.addEventListener("pointerlockchange", onCaptureChange);
document.addEventListener("pointerlockerror", onCaptureError);
targetInput.addEventListener("input", showResult);
distanceInput.addEventListener("input", onDistanceInput);
distanceInput.addEventListener("change", onDistanceChange);
byId("clear").addEventListener("click", () => {
  say(""); // first, so the status line does not tell of the cleared runs on the way
  runs = [];
  showResult();
  startButton.focus();
});

// The prompt keeps the height of its longest wording, so the ruler under it never moves.
byId("capture-title").after(...[WAIT_PROMPT, PLACE_PROMPT, SLIDE_PROMPT].map((prompt) => {
  const room = document.createElement("span");
  room.className = "prompt-room";
  room.setAttribute("aria-hidden", "true");
  room.textContent = prompt;
  return room;
}));

playOpening(drawPageRuler());
redrawOnResize(drawing, drawPageRuler);
redrawOnResize(resultSection, showResult);
redrawOnResize(capture, () => { if (current) drawRuler(captureRuler, current.distanceCm, { isCapture: true }); });

if ("requestPointerLock" in capture && matchMedia("(any-pointer: fine)").matches) {
  startButton.hidden = false;
} else { // nothing here can be measured, so nothing asks for a measurement
  byId("cannot-measure").hidden = false;
  byId("fields").hidden = true;
  byId("steps").hidden = true;
}
