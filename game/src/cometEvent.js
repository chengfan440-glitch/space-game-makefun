// Slingshot Drift — the comet event, as the player meets it.
// The comet is the system's wandering payoff: it crosses the map on its
// own orbit, and flying through its glowing coma samples it once per lap.
// This module owns the words for that moment, so the banner that lands
// when a sample is taken always says the same thing in the same place.

import { COMET_SCORE } from './config.js';

/** The banner text for a comet sample. */
export function formatCometBanner() {
  return `COMET SAMPLE +${COMET_SCORE}`;
}

/** The mission-log line for a comet sample. */
export function formatCometLog() {
  return `☄ COMET SAMPLE +${COMET_SCORE}`;
}

/** The short tag drawn beside the comet itself, so its value is visible
 * before anyone flies through it. */
export function cometTag() {
  return `COMET — SAMPLE +${COMET_SCORE}`;
}
