// -----------------------------------------------------------------------------
// Integration configuration, filled in by the user from the manifest
// `config_schema`. This module provides the defaults and normalizes the object
// received from the SDK, so the rest of the code never deals with `undefined`.
// -----------------------------------------------------------------------------

// Defaults: they MUST stay consistent with the `default` values declared in the
// `config_schema` of the manifest.
export const DEFAULT_CONFIG = {
  // Seconds between two reads of the cloud. Gladys polls at most once a
  // minute: slower intervals are applied by skipping polls (see createPoller).
  poll_frequency: 300,
  // Battery level (%) under which the `battery_low` scene trigger fires.
  low_battery_threshold: 20,
};

const trimmed = (value) => (typeof value === 'string' ? value.trim() : '');

/**
 * Merge the user config with the defaults.
 * @param {Record<string, unknown>} raw config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  return {
    ...DEFAULT_CONFIG,
    ...raw,
    email: trimmed(raw.email),
    // The password is kept as typed: spaces can be part of it.
    password: typeof raw.password === 'string' ? raw.password : '',
    serial: trimmed(raw.serial).toUpperCase(),
    // Config may arrive as strings from a form.
    poll_frequency: Number(raw.poll_frequency ?? DEFAULT_CONFIG.poll_frequency),
    low_battery_threshold: Number(
      raw.low_battery_threshold ?? DEFAULT_CONFIG.low_battery_threshold,
    ),
  };
}

/** True when the account and the serial number needed to read the cloud are set. */
export function isConfigured(config) {
  return Boolean(config.email && config.password && config.serial);
}
