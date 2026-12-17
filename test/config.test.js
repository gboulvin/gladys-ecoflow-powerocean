import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_CONFIG, isConfigured, normalizeConfig } from '../src/config.js';

test('normalizeConfig returns the defaults, not configured, with no argument', () => {
  const config = normalizeConfig();
  assert.equal(config.poll_frequency, DEFAULT_CONFIG.poll_frequency);
  assert.equal(config.low_battery_threshold, DEFAULT_CONFIG.low_battery_threshold);
  assert.equal(isConfigured(config), false);
});

test('normalizeConfig trims the e-mail, upper-cases the serial and coerces numbers', () => {
  const config = normalizeConfig({
    email: ' me@example.com ',
    password: ' p w ',
    serial: ' r371abc ',
    poll_frequency: '600',
    low_battery_threshold: '15',
  });
  assert.equal(config.email, 'me@example.com');
  assert.equal(config.password, ' p w ', 'the password is kept as typed');
  assert.equal(config.serial, 'R371ABC');
  assert.equal(config.poll_frequency, 600);
  assert.equal(config.low_battery_threshold, 15);
  assert.equal(isConfigured(config), true);
});
