// Slingshot Drift — what a scan discovers, and how it is announced.
// A beacon is not just a ring to fly through: each one guards a named
// find, and the find is what the log and the banner shout about, so a
// discovery reads as something found rather than a number going up.

const RELICS = {
  ember: 'EMBER RELIC',
  verdant: 'VERDANT RELIC',
  glacies: 'GLACIES RELIC',
  kronos: 'KRONOS RELIC',
  zenith: 'ZENITH RELIC',
  beltgap: 'BELT GAP RELIC',
  fareast: 'FAR EAST RELIC',
};

/** The named find a site guards, for banners and the mission log. */
export function discoveryName(site) {
  return RELICS[site.id] ?? `${site.name.toUpperCase()} RELIC`;
}

/** The banner text for a fresh scan: the find, its value, the chain. */
export function formatDiscoveryBanner(site, value, chain) {
  return `DISCOVERED: ${discoveryName(site)} — +${value} · CHAIN ×${chain}`;
}

/** The mission-log line for the same scan. */
export function formatDiscoveryLog(site, value) {
  return `✓ SCANNED ${site.name} +${value} — ${discoveryName(site)} FOUND`;
}
