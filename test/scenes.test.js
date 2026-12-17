import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { TRIGGERS, refresh, resetState } from '../src/devices/powerocean.js';
import { SCENE_ACTIONS } from '../src/scenes.js';
import { config, fakeClient, values } from './helpers.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);
const keysOf = (list) => (list ?? []).map((entry) => entry.key);

test('refresh_data reads the cloud and returns the declared outputs', async () => {
  const gladys = createFakeGladys();
  resetState(fakeClient(values()));
  const outputs = await SCENE_ACTIONS.refresh_data(gladys, { fields: {}, config });
  assert.deepEqual(outputs, {
    solar_power: 3000,
    home_power: 1200,
    grid_power: -500,
    battery_level: 60,
  });
  const declared = keysOf(manifest.scene_actions.find((a) => a.key === 'refresh_data').outputs);
  assert.deepEqual(Object.keys(outputs).sort(), [...declared].sort());
  assert.ok(gladys.fake.states.length > 0, 'the states are published too');
});

test('refresh_data fails when the cloud cannot be read', async () => {
  resetState(fakeClient(new Error('down')));
  await assert.rejects(
    SCENE_ACTIONS.refresh_data(createFakeGladys(), { fields: {}, config }),
    /down/,
  );
});

test('trigger data only carries keys the trigger declares', async () => {
  const gladys = createFakeGladys();
  resetState(
    fakeClient(
      values({ battery_level: 99, grid_power: -500 }),
      values({ battery_level: 100, grid_power: 500 }),
      values({ battery_level: 10 }),
      new Error('down'),
    ),
  );
  await refresh(gladys, config);
  await refresh(gladys, config);
  await refresh(gladys, config);
  await refresh(gladys, config).catch(() => {});
  const fired = new Set(gladys.fake.sceneEvents.map((e) => e.key));
  assert.deepEqual([...fired].sort(), Object.values(TRIGGERS).sort(), 'every trigger is fired');
  for (const { key, data } of gladys.fake.sceneEvents) {
    const trigger = manifest.scene_triggers.find((t) => t.key === key);
    const declared = [...keysOf(trigger.fields), ...keysOf(trigger.variables)];
    for (const [name, value] of Object.entries(data)) {
      assert.ok(declared.includes(name), `${key}: data.${name} is not declared`);
      assert.ok(value === null || typeof value !== 'object');
    }
    const direction = trigger.fields.find((f) => f.key === 'direction');
    if (direction) {
      assert.ok(direction.options.some((o) => o.value === data.direction));
    }
  }
});
