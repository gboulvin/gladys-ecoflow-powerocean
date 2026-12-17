# EcoFlow PowerOcean

Follow your EcoFlow PowerOcean storage system in Gladys: solar production, home consumption, grid import/export and battery level.

## Setup

1. Enable the integration and open its settings.
2. Enter the e-mail and the password of your EcoFlow app account, and the serial number of the PowerOcean (shown in the app).
3. Click **Test the EcoFlow connection**, then add the device from the discovery list.

The PowerOcean has no local API: the values come from the EcoFlow cloud (the same source as the Home Assistant integration `niltrip/powerocean`), so the transport is **cloud** only and an internet connection is required. The refresh interval is 5 minutes by default (1 minute minimum).

## Device

One device per system, read-only: solar production (W), home consumption (W), grid power (W, positive = import, negative = export), battery level (%), battery charge and discharge power (W) and solar production of the day (kWh). Only the first inverter of a parallel installation is read.

## Scenes and dashboards

**Triggers**: _Battery low_ (under the configured threshold), _Battery full_, _Grid direction changed_ (import/export) and _System offline_. Each fires once, when the situation changes, not at every read.

**Scene action**: _Refresh the PowerOcean data_ reads the cloud now and returns the solar, home and grid power and the battery level.

**Widget**: _Power flow_ shows live solar, home and grid tiles, the battery gauge, the cloud status and a refresh button.

## Help

[Gladys community forum](https://community.gladysassistant.com) / [GitHub issues](https://github.com/gboulvin/gladys-ecoflow-powerocean/issues)
