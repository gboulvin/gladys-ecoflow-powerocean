import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEVICE_POLL_FREQUENCIES } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { EcoFlowError } from '../src/ecoflow.js';
import { normalizeConfig } from '../src/config.js';
import { buildDiscoveredDevices, createPoller } from '../src/devices/index.js';
import { FEATURE, TRIGGERS, powerocean, refresh, resetState } from '../src/devices/powerocean.js';
import { config, fakeClient, values } from './helpers.js';

const events = (gladys) => gladys.fake.sceneEvents.map((e) => e.key);

test('nothing is published until the account and the serial are set', () => {
  const gladys = createFakeGladys();
  assert.deepEqual(buildDiscoveredDevices(gladys, normalizeConfig()), []);
});

test('Gladys accepts the discovery payload', async () => {
  const gladys = createFakeGladys();
  await gladys.publishDiscoveredDevices(buildDiscoveredDevices(gladys, config));
  assert.equal(gladys.fake.discoveredDevices.length, 1);
});

test('the external ids are built from the serial number', () => {
  const gladys = createFakeGladys();
  const [device] = buildDiscoveredDevices(gladys, config);
  assert.equal(device.external_id, gladys.externalIds('powerocean', 'R371TEST0001').device);
  assert.ok(device.features.every((f) => f.external_id.startsWith(device.external_id)));
});

test('every feature carries the columns Gladys needs to create it', () => {
  const gladys = createFakeGladys();
  const [device] = buildDiscoveredDevices(gladys, config);
  const frequencies = Object.values(DEVICE_POLL_FREQUENCIES);
  assert.ok(frequencies.includes(device.poll_frequency));
  assert.equal(device.should_poll, true);
  for (const feature of device.features) {
    const where = feature.name;
    assert.ok(typeof feature.name === 'string' && feature.name.length > 0, `${where}: name`);
    assert.ok(Number.isFinite(feature.min) && Number.isFinite(feature.max), `${where}: range`);
    assert.ok(feature.min <= feature.max, `${where}: min <= max`);
    assert.equal(typeof feature.read_only, 'boolean');
    assert.equal(typeof feature.has_feedback, 'boolean');
  }
});

test('a poll publishes every state, splitting the battery power', async () => {
  const gladys = createFakeGladys();
  resetState(fakeClient(values({ battery_power: -400 })));
  await powerocean.onPoll(gladys, config);
  const byId = Object.fromEntries(
    gladys.fake.states.map((s) => [s.device_feature_external_id, s.state]),
  );
  const id = (key) => powerocean.featureExternalId(gladys, config, key);
  assert.equal(byId[id(FEATURE.SOLAR_POWER)], 3000);
  assert.equal(byId[id(FEATURE.GRID_POWER)], -500);
  assert.equal(byId[id(FEATURE.BATTERY_CHARGE_POWER)], 0);
  assert.equal(byId[id(FEATURE.BATTERY_DISCHARGE_POWER)], 400);
  assert.equal(byId[id(FEATURE.DAILY_PRODUCTION)], 12.5);
  assert.deepEqual(events(gladys), [], 'the first read fires nothing');
});

test('battery_low fires once when the level crosses the threshold', async () => {
  const gladys = createFakeGladys();
  resetState(
    fakeClient(
      values({ battery_level: 25 }),
      values({ battery_level: 19 }),
      values({ battery_level: 18 }),
    ),
  );
  for (let i = 0; i < 3; i += 1) await refresh(gladys, config);
  assert.deepEqual(events(gladys), [TRIGGERS.BATTERY_LOW]);
  assert.equal(gladys.fake.sceneEvents[0].data.battery_level, 19);
});

test('battery_full fires once when the battery reaches 100 %', async () => {
  const gladys = createFakeGladys();
  resetState(
    fakeClient(
      values({ battery_level: 98 }),
      values({ battery_level: 100 }),
      values({ battery_level: 100 }),
    ),
  );
  for (let i = 0; i < 3; i += 1) await refresh(gladys, config);
  assert.deepEqual(events(gladys), [TRIGGERS.BATTERY_FULL]);
});

test('grid_direction_changed fires on a real change only, not inside the dead band', async () => {
  const gladys = createFakeGladys();
  resetState(
    fakeClient(
      values({ grid_power: -500 }),
      values({ grid_power: 5 }),
      values({ grid_power: -10 }),
      values({ grid_power: 300 }),
      values({ grid_power: 400 }),
    ),
  );
  for (let i = 0; i < 5; i += 1) await refresh(gladys, config);
  assert.deepEqual(events(gladys), [TRIGGERS.GRID_DIRECTION_CHANGED]);
  assert.equal(gladys.fake.sceneEvents[0].data.direction, 'import');
});

test('system_offline fires on the first failure after a good read, and the error is rethrown', async () => {
  const gladys = createFakeGladys();
  resetState(
    fakeClient(values(), new EcoFlowError('down'), new EcoFlowError('still down'), values()),
  );
  await refresh(gladys, config);
  await assert.rejects(refresh(gladys, config), /down/);
  await assert.rejects(refresh(gladys, config), /still down/);
  assert.deepEqual(events(gladys), [TRIGGERS.SYSTEM_OFFLINE]);
  await refresh(gladys, config);
  assert.equal(events(gladys).length, 1, 'recovery fires nothing');
});

test('refresh refuses an unconfigured integration without calling the cloud', async () => {
  const client = fakeClient(values());
  resetState(client);
  await assert.rejects(refresh(createFakeGladys(), normalizeConfig()), /Set the EcoFlow/);
  assert.equal(client.calls.length, 0);
});

test('the poller reads at the interval of the config and retries a failed read', async (t) => {
  t.mock.timers.enable({ apis: ['Date'] });
  const gladys = createFakeGladys();
  resetState(fakeClient(new EcoFlowError('down'), values()));
  const pollDevice = createPoller();
  const device = { external_id: powerocean.deviceExternalId(gladys, config) };
  const cfg = normalizeConfig({ ...config, poll_frequency: 300 });

  await assert.rejects(pollDevice(gladys, device, cfg));
  assert.equal(await pollDevice(gladys, device, cfg), true, 'retried right away');
  t.mock.timers.tick(DEVICE_POLL_FREQUENCIES.EVERY_MINUTES);
  assert.equal(await pollDevice(gladys, device, cfg), false, 'skipped at 1 min');
  t.mock.timers.tick(4 * DEVICE_POLL_FREQUENCIES.EVERY_MINUTES);
  assert.equal(await pollDevice(gladys, device, cfg), true, 'read again at 5 min');
});

test('a poll for an unknown device is ignored', async () => {
  const gladys = createFakeGladys();
  assert.equal(await createPoller()(gladys, { external_id: 'other' }, config), false);
});
