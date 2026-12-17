// -----------------------------------------------------------------------------
// Entry point of the Gladys external integration: SDK wiring only. The
// handlers are registered BEFORE connect(); the work lives in src/.
// The SDK reads GLADYS_HOST_API_URL, GLADYS_INTEGRATION_TOKEN and
// GLADYS_INTEGRATION_SELECTOR from the environment by itself.
// -----------------------------------------------------------------------------

import { GladysIntegration, logger } from '@gladysassistant/integration-sdk';
import { isConfigured, normalizeConfig } from './src/config.js';
import { DEVICE_BLUEPRINTS, buildDiscoveredDevices, createPoller } from './src/devices/index.js';
import { resetSession } from './src/devices/powerocean.js';
import { SCENE_ACTIONS } from './src/scenes.js';
import { WIDGETS, refreshWidgets } from './src/widgets.js';

const gladys = new GladysIntegration();

// Current configuration (hot-reloaded via onConfigUpdated).
let config = normalizeConfig();

// Publish the device (idempotent upsert by external_id), once configured.
async function publishDevices() {
  const devices = buildDiscoveredDevices(gladys, config);
  if (devices.length > 0) {
    await gladys.publishDiscoveredDevices(devices);
  }
}

gladys.onScanRequest(async () => {
  logger.info('onScanRequest -> publishing discovered devices');
  await publishDevices();
});

// The PowerOcean is read-only: no onSetValue handler.

// Gladys polls the device once a minute; the poller applies the user's interval.
const pollDevice = createPoller();
gladys.onPoll(async (device) => {
  if (!(await pollDevice(gladys, device, config))) {
    logger.debug(`onPoll skipped (not due) for ${device.external_id}`);
  }
});

// Manifest actions: buttons of the Configuration screen.
for (const blueprint of DEVICE_BLUEPRINTS) {
  for (const [actionKey, handler] of Object.entries(blueprint.actions ?? {})) {
    gladys.onAction(actionKey, (fields) => handler(gladys, { fields, config }));
  }
}

// Scene actions (manifest `scene_actions`).
for (const [actionKey, handler] of Object.entries(SCENE_ACTIONS)) {
  gladys.onSceneAction(actionKey, (fields) => handler(gladys, { fields, config }));
}

// Dashboard widgets (manifest `widgets`).
for (const [widgetKey, widget] of Object.entries(WIDGETS)) {
  gladys.onWidgetGet(widgetKey, (request) => widget.get(gladys, { ...request, config }));
  if (typeof widget.action === 'function') {
    gladys.onWidgetAction(widgetKey, (actionKey, params, { settings }) =>
      widget.action(gladys, { actionKey, params, settings, config }),
    );
  }
}

gladys.onConfigUpdated(async (newConfig) => {
  logger.info('onConfigUpdated -> new configuration received');
  config = normalizeConfig(newConfig);
  // The credentials may have changed: log in again at the next read.
  resetSession();
  await publishDevices();
  await gladys.setConnectionStatus(isConfigured(config), notConfiguredMessage(config));
  refreshWidgets(gladys);
});

function notConfiguredMessage(cfg) {
  if (isConfigured(cfg)) {
    return undefined;
  }
  return {
    en: 'Set the EcoFlow e-mail, password and serial number.',
    fr: "Renseignez l'e-mail, le mot de passe et le numéro de série EcoFlow.",
    de: 'Tragen Sie E-Mail, Passwort und Seriennummer von EcoFlow ein.',
    es: 'Indique el correo, la contraseña y el número de serie de EcoFlow.',
  };
}

// The SDK logs the WebSocket lifecycle itself.
gladys.on('connected', async () => {
  try {
    config = normalizeConfig(await gladys.getConfig());
    await publishDevices();
    refreshWidgets(gladys);
    await gladys.setConnectionStatus(isConfigured(config), notConfiguredMessage(config));
  } catch (err) {
    logger.error('Post-connection initialization failed', err);
    await gladys
      .setConnectionStatus(false, {
        en: 'Initialization failed, check the integration logs.',
        fr: "L'initialisation a échoué, consultez les logs de l'intégration.",
        de: 'Die Initialisierung ist fehlgeschlagen, prüfen Sie die Logs der Integration.',
        es: 'La inicialización falló, consulte los registros de la integración.',
      })
      .catch(() => {});
  }
});

gladys.handleShutdown((signal) => {
  logger.info(`Received ${signal} -> graceful shutdown`);
});

logger.info('Starting the EcoFlow PowerOcean integration...');
gladys.connect().catch((err) => {
  logger.error('Initial connection failed', err);
  process.exit(1);
});
