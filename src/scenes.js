// -----------------------------------------------------------------------------
// Scene actions: operations a scene author places in a scene. Each entry is
// keyed by the manifest `scene_actions` key and returns the declared outputs.
// Scene TRIGGERS need no handler: the device fires them (src/devices/powerocean.js).
// -----------------------------------------------------------------------------

import { refresh } from './devices/powerocean.js';

export const SCENE_ACTIONS = {
  // Read the cloud now instead of waiting for the next poll.
  async refresh_data(gladys, { config }) {
    const values = await refresh(gladys, config);
    return {
      solar_power: values.solar_power ?? 0,
      home_power: values.home_power ?? 0,
      grid_power: values.grid_power ?? 0,
      battery_level: values.battery_level ?? 0,
    };
  },
};
