// -----------------------------------------------------------------------------
// Dashboard widgets: declarative content rendered by the Gladys core.
// Each entry is keyed by the manifest `widgets` key: `get` returns the content,
// `action` handles the taps on its buttons.
// -----------------------------------------------------------------------------

import { createLogger, WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { isConfigured } from './config.js';
import { FEATURE, getLastValues, powerocean, refresh } from './devices/powerocean.js';

const logger = createLogger({ name: 'widgets' });

export const POWER_FLOW_WIDGET = 'power_flow';
const ACTIONS = { REFRESH: 'refresh' };

const NOT_CONFIGURED = {
  en: 'Set the EcoFlow account and the serial number in the integration settings.',
  fr: "Renseignez le compte EcoFlow et le numéro de série dans les réglages de l'intégration.",
  de: 'Tragen Sie das EcoFlow-Konto und die Seriennummer in den Einstellungen der Integration ein.',
  es: 'Indique la cuenta de EcoFlow y el número de serie en los ajustes de la integración.',
};

export const WIDGETS = {
  [POWER_FLOW_WIDGET]: {
    async get(gladys, { config }) {
      logger.debug(`onWidgetGet <- ${POWER_FLOW_WIDGET}`);
      if (!isConfigured(config)) {
        return { ttl_seconds: 300, components: [{ type: 'text', text: NOT_CONFIGURED }] };
      }
      const feature = (key) => powerocean.featureExternalId(gladys, config, key);
      const last = getLastValues();
      return {
        ttl_seconds: 300,
        components: [
          // Device-bound tiles: LIVE, they follow the published states.
          {
            type: 'value',
            label: { en: 'Solar', fr: 'Solaire', de: 'Solar', es: 'Solar' },
            icon: 'sun',
            device_feature: feature(FEATURE.SOLAR_POWER),
          },
          {
            type: 'value',
            label: { en: 'Home', fr: 'Maison', de: 'Haus', es: 'Casa' },
            icon: 'home',
            device_feature: feature(FEATURE.HOME_POWER),
          },
          {
            type: 'value',
            label: { en: 'Grid', fr: 'Réseau', de: 'Netz', es: 'Red' },
            icon: 'zap',
            device_feature: feature(FEATURE.GRID_POWER),
          },
          {
            type: 'gauge',
            label: { en: 'Battery', fr: 'Batterie', de: 'Batterie', es: 'Batería' },
            device_feature: feature(FEATURE.BATTERY_LEVEL),
            min: 0,
            max: 100,
            color: WIDGET_COLORS.SUCCESS,
          },
          {
            type: 'status',
            items: [
              {
                label: { en: 'Cloud', fr: 'Cloud', de: 'Cloud', es: 'Nube' },
                icon: 'cloud',
                value: last
                  ? { en: 'Connected', fr: 'Connecté', de: 'Verbunden', es: 'Conectado' }
                  : {
                      en: 'No data yet',
                      fr: 'Pas encore de données',
                      de: 'Noch keine Daten',
                      es: 'Sin datos',
                    },
                color: last ? WIDGET_COLORS.SUCCESS : WIDGET_COLORS.NEUTRAL,
              },
            ],
          },
          {
            type: 'button',
            label: { en: 'Refresh', fr: 'Rafraîchir', de: 'Aktualisieren', es: 'Actualizar' },
            icon: 'refresh-cw',
            style: 'secondary',
            action: { key: ACTIONS.REFRESH },
          },
        ],
      };
    },

    async action(gladys, { actionKey, config }) {
      logger.info(`onWidgetAction <- ${POWER_FLOW_WIDGET}.${actionKey}`);
      if (actionKey === ACTIONS.REFRESH) {
        await refresh(gladys, config);
        return {
          en: 'Data refreshed.',
          fr: 'Données rafraîchies.',
          de: 'Daten aktualisiert.',
          es: 'Datos actualizados.',
        };
      }
      // Throwing acks the action as failed: the message reaches the user.
      throw new Error(`Unknown widget action: ${actionKey}`);
    },
  },
};

/** Ask the core to re-pull every widget now instead of waiting for the TTL. */
export function refreshWidgets(gladys) {
  for (const key of Object.keys(WIDGETS)) {
    gladys.requestWidgetRefresh(key);
  }
}
