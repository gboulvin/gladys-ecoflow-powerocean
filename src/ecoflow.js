// -----------------------------------------------------------------------------
// EcoFlow cloud client.
//
// The PowerOcean has no local API: like the Home Assistant integration
// (niltrip/powerocean), the values are read from the EcoFlow cloud with the
// account of the EcoFlow app. The token is kept in memory only (the container
// rootfs is read-only) and is never logged.
// -----------------------------------------------------------------------------

import { Buffer } from 'node:buffer';

const LOGIN_URL = 'https://api.ecoflow.com/auth/login';
// Regional API hosts, tried in order: the account lives on one of them.
const API_HOSTS = ['https://api-e.ecoflow.com', 'https://api-a.ecoflow.com'];
const REQUEST_TIMEOUT_MS = 20_000;

/** Error carrying a short message that is safe to show to the user. */
export class EcoFlowError extends Error {
  constructor(message, { auth = false } = {}) {
    super(message);
    this.name = 'EcoFlowError';
    this.auth = auth;
  }
}

const num = (value) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

/**
 * Turn the cloud payload into the values the integration publishes.
 * Powers are in watts. `grid_power` is positive when importing from the grid,
 * negative when exporting; `battery_power` is positive when charging.
 */
export function parseDetail(body) {
  const data = body?.data?.data ?? body?.data;
  if (!data || typeof data !== 'object') {
    throw new EcoFlowError('Unexpected answer from the EcoFlow cloud.');
  }
  return {
    solar_power: num(data.mpptPwr),
    home_power: num(data.sysLoadPwr),
    grid_power: num(data.sysGridPwr),
    battery_power: num(data.bpPwr),
    battery_level: num(data.bpSoc),
    // The Home Assistant integration reads this value as kWh.
    daily_production: num(data.todayElectricityGeneration),
  };
}

/**
 * Create a client. `fetchImpl` is injectable so the tests never touch the
 * network.
 */
export function createClient({ fetchImpl = globalThis.fetch } = {}) {
  let token = null;
  let host = null;

  async function request(url, options) {
    let response;
    try {
      response = await fetchImpl(url, {
        ...options,
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch {
      throw new EcoFlowError('The EcoFlow cloud is unreachable.');
    }
    if (response.status === 401 || response.status === 403) {
      throw new EcoFlowError('The EcoFlow session was refused.', { auth: true });
    }
    if (!response.ok) {
      throw new EcoFlowError(`The EcoFlow cloud answered HTTP ${response.status}.`);
    }
    return response.json();
  }

  async function login({ email, password }) {
    const body = await request(LOGIN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', lang: 'en_US' },
      body: JSON.stringify({
        email,
        password: Buffer.from(password).toString('base64'),
        scene: 'IOT_APP',
        userType: 'ECOFLOW',
      }),
    });
    if (!body?.data?.token) {
      throw new EcoFlowError('EcoFlow refused the login: check the e-mail and the password.', {
        auth: true,
      });
    }
    token = body.data.token;
  }

  async function detail(serial) {
    const hosts = host ? [host] : API_HOSTS;
    let lastError;
    for (const candidate of hosts) {
      try {
        const body = await request(
          `${candidate}/provider-service/user/device/detail?sn=${encodeURIComponent(serial)}`,
          { headers: { Authorization: `Bearer ${token}`, lang: 'en_US' } },
        );
        const values = parseDetail(body);
        host = candidate;
        return values;
      } catch (err) {
        if (err.auth) throw err;
        lastError = err;
      }
    }
    throw lastError;
  }

  return {
    /** Read the current values; logs in first, and again once if the token expired. */
    async read({ email, password, serial }) {
      if (!token) await login({ email, password });
      try {
        return await detail(serial);
      } catch (err) {
        if (!err.auth) throw err;
        token = null;
        await login({ email, password });
        return detail(serial);
      }
    },
    /** Forget the session (credentials changed). */
    reset() {
      token = null;
      host = null;
    },
  };
}
