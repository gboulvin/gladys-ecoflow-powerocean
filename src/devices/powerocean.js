// -----------------------------------------------------------------------------
// Device type: ECOFLOW POWEROCEAN (storage system with solar inverter).
//
// One device per configured serial number. Read-only sensors refreshed by
// polling the EcoFlow cloud; the scene triggers are fired when a read differs
// from the previous one (never on every poll).
// -----------------------------------------------------------------------------

import {
  createLogger,
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
  DEVICE_POLL_FREQUENCIES,
} from '@gladysassistant/integration-sdk';
import { createClient } from '../ecoflow.js';
import { isConfigured } from '../config.js';

const DEVICE_TYPE = 'powerocean';
const logger = createLogger({ name: DEVICE_TYPE });

// Scene trigger keys, as declared in the manifest `scene_triggers` field.
export const TRIGGERS = {
  BATTERY_LOW: 'battery_low',
  BATTERY_FULL: 'battery_full',
  GRID_DIRECTION_CHANGED: 'grid_direction_changed',
  SYSTEM_OFFLINE: 'system_offline',
};

// Below this grid power (W, either way) the direction is left unchanged, so a
// reading hovering around zero does not fire the trigger over and over.
const GRID_DEAD_BAND_W = 20;

// Feature keys, kept in one place so discovery and polling always agree.
export const FEATURE = {
  SOLAR_POWER: 'solar_power',
  HOME_POWER: 'home_power',
  GRID_POWER: 'grid_power',
  BATTERY_LEVEL: 'battery_level',
  BATTERY_CHARGE_POWER: 'battery_charge_power',
  BATTERY_DISCHARGE_POWER: 'battery_discharge_power',
  DAILY_PRODUCTION: 'daily_production',
};

let client = createClient();
// What the previous read saw: `null` until the first read of the process.
let previous = { online: null, batteryLevel: null, gridDirection: null };
let lastValues = null;

/** Replace the cloud client (tests) and forget what was seen. */
export function resetState(newClient = createClient()) {
  client = newClient;
  previous = { online: null, batteryLevel: null, gridDirection: null };
  lastValues = null;
}

/** Drop the cloud session: the credentials changed. */
export function resetSession() {
  client.reset();
}

/** Last values read from the cloud, or null before the first read. */
export function getLastValues() {
  return lastValues;
}

const powerFeature = (ids, key, name, category, type, min, max) => ({
  name,
  external_id: ids.feature(key),
  category,
  type,
  unit: DEVICE_FEATURE_UNITS.WATT,
  min,
  max,
  read_only: true,
  has_feedback: false,
  keep_history: true,
});

export const powerocean = {
  key: DEVICE_TYPE,
  sceneTriggers: Object.values(TRIGGERS),

  // The device id is the serial number of the system: stable, given by EcoFlow.
  deviceExternalId(gladys, config) {
    return gladys.externalIds(DEVICE_TYPE, config.serial).device;
  },

  featureExternalId(gladys, config, key) {
    return gladys.externalIds(DEVICE_TYPE, config.serial).feature(key);
  },

  buildDevice(gladys, config) {
    const ids = gladys.externalIds(DEVICE_TYPE, config.serial);
    const { ENERGY_PRODUCTION_SENSOR, HOME_OUTPUT_SENSOR, GRID_SENSOR, BATTERY_STORAGE } =
      DEVICE_FEATURE_CATEGORIES;
    const types = DEVICE_FEATURE_TYPES;
    return {
      name: `EcoFlow PowerOcean ${config.serial}`,
      external_id: ids.device,
      should_poll: true,
      poll_frequency: DEVICE_POLL_FREQUENCIES.EVERY_MINUTES,
      features: [
        powerFeature(
          ids,
          FEATURE.SOLAR_POWER,
          'Solar production',
          ENERGY_PRODUCTION_SENSOR,
          types.ENERGY_PRODUCTION_SENSOR.POWER,
          0,
          50000,
        ),
        powerFeature(
          ids,
          FEATURE.HOME_POWER,
          'Home consumption',
          HOME_OUTPUT_SENSOR,
          types.HOME_OUTPUT_SENSOR.POWER,
          0,
          50000,
        ),
        // Signed: positive imports from the grid, negative exports to it.
        powerFeature(
          ids,
          FEATURE.GRID_POWER,
          'Grid (import +, export -)',
          GRID_SENSOR,
          types.GRID_SENSOR.POWER,
          -50000,
          50000,
        ),
        {
          name: 'Battery level',
          external_id: ids.feature(FEATURE.BATTERY_LEVEL),
          category: BATTERY_STORAGE,
          type: types.BATTERY_STORAGE.BATTERY_LEVEL,
          unit: DEVICE_FEATURE_UNITS.PERCENT,
          min: 0,
          max: 100,
          read_only: true,
          has_feedback: false,
          keep_history: true,
        },
        powerFeature(
          ids,
          FEATURE.BATTERY_CHARGE_POWER,
          'Battery charge power',
          BATTERY_STORAGE,
          types.BATTERY_STORAGE.CHARGE_POWER,
          0,
          50000,
        ),
        powerFeature(
          ids,
          FEATURE.BATTERY_DISCHARGE_POWER,
          'Battery discharge power',
          BATTERY_STORAGE,
          types.BATTERY_STORAGE.DISCHARGE_POWER,
          0,
          50000,
        ),
        {
          name: 'Solar production today',
          external_id: ids.feature(FEATURE.DAILY_PRODUCTION),
          category: ENERGY_PRODUCTION_SENSOR,
          type: types.ENERGY_PRODUCTION_SENSOR.DAILY_PRODUCTION,
          unit: DEVICE_FEATURE_UNITS.KILOWATT_HOUR,
          min: 0,
          max: 1000,
          read_only: true,
          has_feedback: false,
          keep_history: true,
        },
      ],
    };
  },

  // Manifest action: a button of the Configuration screen.
  actions: {
    async test_connection(gladys, { config }) {
      const values = await refresh(gladys, config);
      return {
        en: `EcoFlow cloud OK: solar ${values.solar_power ?? '?'} W, battery ${values.battery_level ?? '?'} %.`,
        fr: `Cloud EcoFlow OK : solaire ${values.solar_power ?? '?'} W, batterie ${values.battery_level ?? '?'} %.`,
        de: `EcoFlow-Cloud OK: Solar ${values.solar_power ?? '?'} W, Batterie ${values.battery_level ?? '?'} %.`,
        es: `Nube de EcoFlow OK: solar ${values.solar_power ?? '?'} W, batería ${values.battery_level ?? '?'} %.`,
      };
    },
  },

  async onPoll(gladys, config) {
    await refresh(gladys, config);
  },
};

/**
 * Read the cloud, publish the states and fire the scene triggers.
 * Resolves the values read; throws when the cloud cannot be read (after
 * firing `system_offline` on the first failure following a good read).
 */
export async function refresh(gladys, config) {
  if (!isConfigured(config)) {
    throw new Error('Set the EcoFlow e-mail, password and serial number first.');
  }
  const ids = gladys.externalIds(DEVICE_TYPE, config.serial);
  let values;
  try {
    values = await client.read(config);
  } catch (err) {
    logger.warn(`Read failed: ${err.message}`);
    if (previous.online === true) {
      await fire(gladys, config, TRIGGERS.SYSTEM_OFFLINE, { reason: err.message });
    }
    previous.online = false;
    throw err;
  }
  previous.online = true;
  lastValues = values;

  const states = [];
  const push = (key, state) => {
    if (state !== null) states.push({ device_feature_external_id: ids.feature(key), state });
  };
  push(FEATURE.SOLAR_POWER, values.solar_power);
  push(FEATURE.HOME_POWER, values.home_power);
  push(FEATURE.GRID_POWER, values.grid_power);
  push(FEATURE.BATTERY_LEVEL, values.battery_level);
  if (values.battery_power !== null) {
    push(FEATURE.BATTERY_CHARGE_POWER, Math.max(values.battery_power, 0));
    push(FEATURE.BATTERY_DISCHARGE_POWER, Math.max(-values.battery_power, 0));
  }
  push(FEATURE.DAILY_PRODUCTION, values.daily_production);
  if (states.length > 0) {
    await gladys.publishStates(states);
  }

  await fireTransitions(gladys, config, values);
  return values;
}

async function fire(gladys, config, key, data) {
  try {
    await gladys.publishSceneEvent(key, {
      device: gladys.externalIds(DEVICE_TYPE, config.serial).device,
      ...data,
    });
  } catch (err) {
    // A trigger that cannot be delivered must not fail the read.
    logger.error(`Scene trigger ${key} failed`, err);
  }
}

async function fireTransitions(gladys, config, values) {
  const level = values.battery_level;
  if (level !== null) {
    const before = previous.batteryLevel;
    if (before !== null) {
      const threshold = config.low_battery_threshold;
      if (before >= threshold && level < threshold) {
        await fire(gladys, config, TRIGGERS.BATTERY_LOW, {
          battery_level: level,
          threshold,
        });
      }
      if (before < 100 && level >= 100) {
        await fire(gladys, config, TRIGGERS.BATTERY_FULL, { battery_level: level });
      }
    }
    previous.batteryLevel = level;
  }

  const grid = values.grid_power;
  if (grid !== null && Math.abs(grid) > GRID_DEAD_BAND_W) {
    const direction = grid > 0 ? 'import' : 'export';
    if (previous.gridDirection !== null && previous.gridDirection !== direction) {
      await fire(gladys, config, TRIGGERS.GRID_DIRECTION_CHANGED, {
        direction,
        grid_power: grid,
      });
    }
    previous.gridDirection = direction;
  }
}
