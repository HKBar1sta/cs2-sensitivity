// The arithmetic, kept apart from the page so that it can be tested without a browser.

const CM_PER_INCH = 2.54;
// Degrees turned per mouse count at sensitivity 1 (CS2's default m_yaw).
const DEGREES_PER_COUNT = 0.022;
const COMMON_DPI = [400, 600, 800, 1000, 1200, 1600, 2000, 2400, 3200, 6400];
const COMMON_DPI_TOLERANCE = 0.03;

export const LOWEST_DPI = 100;
export const HIGHEST_DPI = 40000;
/** The most CS2 accepts. */
export const HIGHEST_SENSITIVITY = 8;

export function measuredDpi(horizontalCounts, verticalCounts, distanceCm) {
  return Math.hypot(horizontalCounts, verticalCounts) / (distanceCm / CM_PER_INCH);
}

export function averageDpi(dpis) {
  return dpis.reduce((sum, dpi) => sum + dpi, 0) / dpis.length;
}

/** The gap between the highest and lowest run, as a share of the average. */
export function spread(dpis) {
  return (Math.max(...dpis) - Math.min(...dpis)) / averageDpi(dpis);
}

/** The widest spread at which runs count as repeating. */
export const WIDEST_GOOD_SPREAD = 0.03;
/**
 * Float noise allowed when a spread is compared with the widest good one: 2167, 2200 and 2233
 * counts over 25.4 cm spread exactly 3%, which computes as 0.030000000000000103.
 */
export const SPREAD_TOLERANCE = 1e-9;

export function runsRepeat(dpis) {
  return spread(dpis) <= WIDEST_GOOD_SPREAD + SPREAD_TOLERANCE;
}

/**
 * The spread as a percentage with one decimal, rounded up so that it never claims closer runs
 * than were measured, and never "3.0%" for runs that fail: a failing spread shows at least 3.1%.
 */
export function spreadPercentText(dpis) {
  // toFixed(6) first, so that float noise such as 30.000000000000004 does not round up a tenth.
  const tenths = Math.ceil(Number((spread(dpis) * 1000).toFixed(6)));
  const firstFailingTenths = Math.round(WIDEST_GOOD_SPREAD * 1000) + 1;
  // The verdict decides: runs that repeat never read above 3.0%, runs that fail never at or below it.
  const shown = runsRepeat(dpis) ? Math.min(tenths, firstFailingTenths - 1) : Math.max(tenths, firstFailingTenths);
  return `${(shown / 10).toFixed(1)}%`;
}

/** The common mouse setting a measurement is close to, or null if there is none. */
export function commonDpiNear(dpi) {
  const nearest = COMMON_DPI.reduce((best, setting) =>
    Math.abs(setting - dpi) < Math.abs(best - dpi) ? setting : best);
  return Math.abs(nearest - dpi) / nearest <= COMMON_DPI_TOLERANCE ? nearest : null;
}

/** The CS2 setting as text. Small values get a third decimal, where 0.01 would be a large step. */
export function sensitivityText(targetEdpi, dpi) {
  const sensitivity = targetEdpi / dpi;
  return sensitivity.toFixed(sensitivity < 0.5 ? 3 : 2);
}

export function degreesTurned(targetEdpi, distanceCm) {
  return (distanceCm / CM_PER_INCH) * targetEdpi * DEGREES_PER_COUNT;
}

/** The number typed into a field, or null if it is not one within the limits. */
export function numberWithin(text, lowest, highest) {
  const number = Number(text);
  return text.trim() !== "" && number >= lowest && number <= highest ? number : null;
}
