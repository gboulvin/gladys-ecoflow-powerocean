import { normalizeConfig } from '../src/config.js';

export const config = normalizeConfig({
  email: 'me@example.com',
  password: 'secret',
  serial: 'R371TEST0001',
});

/** A cloud client stub answering the given values, one after the other. */
export function fakeClient(...answers) {
  const calls = [];
  let i = 0;
  return {
    calls,
    async read(cfg) {
      calls.push(cfg.serial);
      const answer = answers[Math.min(i, answers.length - 1)];
      i += 1;
      if (answer instanceof Error) throw answer;
      return answer;
    },
    reset() {},
  };
}

export const values = (overrides = {}) => ({
  solar_power: 3000,
  home_power: 1200,
  grid_power: -500,
  battery_power: 1300,
  battery_level: 60,
  daily_production: 12.5,
  ...overrides,
});
