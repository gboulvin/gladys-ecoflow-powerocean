import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createClient, parseDetail } from '../src/ecoflow.js';

const creds = { email: 'me@example.com', password: 'secret', serial: 'R371TEST0001' };
const json = (body, status = 200) => ({ ok: status < 400, status, json: async () => body });
const detail = {
  data: {
    data: {
      mpptPwr: 3000,
      sysLoadPwr: 1200,
      sysGridPwr: -500,
      bpPwr: 1300,
      bpSoc: 60,
      todayElectricityGeneration: 12.5,
    },
  },
};

test('parseDetail maps the cloud keys to the published values', () => {
  assert.deepEqual(parseDetail(detail), {
    solar_power: 3000,
    home_power: 1200,
    grid_power: -500,
    battery_power: 1300,
    battery_level: 60,
    daily_production: 12.5,
  });
});

test('parseDetail turns a missing key into null and rejects an empty answer', () => {
  assert.equal(parseDetail({ data: { mpptPwr: 10 } }).battery_level, null);
  assert.throws(() => parseDetail({}), /Unexpected answer/);
});

test('the client logs in once, encodes the password and reads the detail', async () => {
  const urls = [];
  const bodies = [];
  const client = createClient({
    fetchImpl: async (url, options) => {
      urls.push(url);
      bodies.push(options.body);
      return url.includes('/auth/login') ? json({ data: { token: 'T' } }) : json(detail);
    },
  });
  assert.equal((await client.read(creds)).solar_power, 3000);
  await client.read(creds);
  assert.equal(urls.filter((u) => u.includes('/auth/login')).length, 1, 'one login');
  assert.equal(JSON.parse(bodies[0]).password, Buffer.from('secret').toString('base64'));
});

test('the client falls back to the second region host', async () => {
  const client = createClient({
    fetchImpl: async (url) => {
      if (url.includes('/auth/login')) return json({ data: { token: 'T' } });
      return url.includes('api-e.') ? json({}, 500) : json(detail);
    },
  });
  assert.equal((await client.read(creds)).home_power, 1200);
});

test('a refused login is an auth error, and an expired token triggers one new login', async () => {
  const refused = createClient({ fetchImpl: async () => json({ data: {} }) });
  await assert.rejects(refused.read(creds), /refused the login/);

  let logins = 0;
  let first = true;
  const client = createClient({
    fetchImpl: async (url) => {
      if (url.includes('/auth/login')) {
        logins += 1;
        return json({ data: { token: 'T' } });
      }
      if (first) {
        first = false;
        return json({}, 401);
      }
      return json(detail);
    },
  });
  assert.equal((await client.read(creds)).solar_power, 3000);
  assert.equal(logins, 2);
});

test('a network failure is reported without the credentials', async () => {
  const client = createClient({
    fetchImpl: async () => {
      throw new Error('boom secret');
    },
  });
  await assert.rejects(client.read(creds), (err) => {
    assert.match(err.message, /unreachable/);
    assert.ok(!err.message.includes('secret'));
    return true;
  });
});
