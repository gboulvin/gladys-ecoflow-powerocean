import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { normalizeConfig } from '../src/config.js';
import { buildDiscoveredDevices } from '../src/devices/index.js';
import { resetState } from '../src/devices/powerocean.js';
import { POWER_FLOW_WIDGET, WIDGETS, refreshWidgets } from '../src/widgets.js';
import { config, fakeClient, values } from './helpers.js';

const widget = WIDGETS[POWER_FLOW_WIDGET];
const gladys = createFakeGladys();
const getContent = (cfg = config) =>
  widget.get(gladys, { settings: {}, language: 'en', units: 'metric', config: cfg });

test('the power_flow content is rendered exactly as sent', async () => {
  assert.deepEqual(validateWidgetContent(await getContent()), []);
});

test('the unconfigured content is valid and asks for the settings', async () => {
  const content = await getContent(normalizeConfig());
  assert.deepEqual(validateWidgetContent(content), []);
  assert.equal(content.components[0].type, 'text');
});

test('the live tiles reference features the integration publishes', async () => {
  const featureIds = new Set(
    buildDiscoveredDevices(gladys, config).flatMap((d) => d.features.map((f) => f.external_id)),
  );
  const live = (await getContent()).components.filter((c) => c.device_feature);
  assert.ok(live.length >= 4);
  for (const tile of live) {
    assert.ok(featureIds.has(tile.device_feature), `unknown feature ${tile.device_feature}`);
  }
});

test('the refresh button reads the cloud and answers a short toast', async () => {
  resetState(fakeClient(values()));
  const fresh = createFakeGladys();
  const button = (await getContent()).components.find((c) => c.type === 'button');
  const message = await widget.action(fresh, {
    actionKey: button.action.key,
    params: {},
    settings: {},
    config,
  });
  assert.ok(message.en && message.en.length <= 200);
  assert.ok(fresh.fake.states.length > 0);
});

test('an unknown widget action fails, so the user sees the error', async () => {
  await assert.rejects(
    widget.action(gladys, { actionKey: 'unknown', params: {}, settings: {}, config }),
    /Unknown widget action/,
  );
});

test('refreshWidgets nudges every widget', () => {
  const fresh = createFakeGladys();
  refreshWidgets(fresh);
  assert.deepEqual(fresh.fake.widgetRefreshes, Object.keys(WIDGETS));
});
