# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.1.1] - 2026-12-24

### Security

- Runtime dependency `ws` updated to 8.23.4 (GHSA-37g9-w4hg-h9qr: memory exhaustion through unbounded automatic pong replies).

## [1.1.0] - 2026-12-17

### Added

- First version of the EcoFlow PowerOcean integration: an EcoFlow cloud client (cloud transport only, the PowerOcean has no local API) and a read-only device with solar, home, grid, battery and daily production sensors.
- Scene triggers `battery_low`, `battery_full`, `grid_direction_changed` and `system_offline`, fired when the situation changes.
- Scene action `refresh_data` and dashboard widget `power_flow`.
- Manifest texts and documentation in English, French, German and Spanish.

### Changed

- The SDK `@gladysassistant/integration-sdk` stays at 0.16.1, already the latest version.

### Removed

- The demo devices, the Open-Meteo example and their tests, manifest entries and documentation.

[Unreleased]: https://github.com/gboulvin/gladys-ecoflow-powerocean/compare/v1.1.1...HEAD
[1.1.1]: https://github.com/gboulvin/gladys-ecoflow-powerocean/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/gboulvin/gladys-ecoflow-powerocean/releases/tag/v1.1.0
