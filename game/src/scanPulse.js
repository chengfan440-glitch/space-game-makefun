// Slingshot Drift — the scan pulse: the visible answer to a scan.
// When a beacon is scanned the ship's scanner answers with an expanding
// ring and a beam back to the ship, plus the name of what was found.
// The pulse is pure presentation state: it lives on the game object, it
// is born from the scan itself, and it fades on its own after a short
// while, so a staged frame taken just after a scan catches it mid-bloom.

import { discoveryName } from './discoveryLog.js';

export const SCAN_PULSE_LIFETIME = 1.4; // seconds the pulse stays visible
export const SCAN_PULSE_SPEED = 220; // pixels per second the ring grows

/** Build the pulse for a scan that just happened. */
export function createScanPulse(site, elapsed, value, chain) {
  return {
    x: site.x,
    y: site.y,
    startedAt: elapsed,
    value,
    chain,
    label: `DISCOVERED: ${discoveryName(site)} — +${value} · CHAIN ×${chain}`,
  };
}

/** Seconds since the pulse began, or null when there is no pulse. */
export function scanPulseAge(game) {
  if (!game.scanPulse) return null;
  return game.elapsed - game.scanPulse.startedAt;
}

/** True while the pulse is still on screen. */
export function isScanPulseVisible(game) {
  const age = scanPulseAge(game);
  return age !== null && age >= 0 && age < SCAN_PULSE_LIFETIME;
}

/** The ring's radius at this age, growing out from the beacon ring. */
export function scanPulseRadius(age) {
  return 26 + Math.max(0, age) * SCAN_PULSE_SPEED;
}
