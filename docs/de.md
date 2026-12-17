# EcoFlow PowerOcean

Behalten Sie Ihr EcoFlow-PowerOcean-Speichersystem in Gladys im Blick: Solarertrag, Hausverbrauch, Netzbezug/Einspeisung und Akkustand.

## Einrichtung

1. Aktivieren Sie die Integration und öffnen Sie ihre Einstellungen.
2. Tragen Sie E-Mail und Passwort Ihres EcoFlow-App-Kontos sowie die Seriennummer des PowerOcean ein (in der App sichtbar).
3. Klicken Sie auf **EcoFlow-Verbindung testen** und fügen Sie das Gerät dann aus der Erkennungsliste hinzu.

Der PowerOcean hat keine lokale API: Die Werte stammen aus der EcoFlow-Cloud (wie bei der Home-Assistant-Integration `niltrip/powerocean`). Der Transport ist daher nur **Cloud**, eine Internetverbindung ist nötig. Das Aktualisierungsintervall beträgt standardmäßig 5 Minuten (mindestens 1 Minute).

## Gerät

Ein schreibgeschütztes Gerät pro System: Solarertrag (W), Hausverbrauch (W), Netzleistung (W, positiv = Bezug, negativ = Einspeisung), Akkustand (%), Lade- und Entladeleistung des Akkus (W) und Solarertrag des Tages (kWh). Bei einer Parallelinstallation wird nur der erste Wechselrichter gelesen.

## Szenen und Dashboards

**Auslöser**: _Akku niedrig_ (unter der eingestellten Schwelle), _Akku voll_, _Netzrichtung geändert_ (Bezug/Einspeisung) und _System offline_. Jeder löst einmal aus, wenn sich die Lage ändert, nicht bei jedem Lesen.

**Szenenaktion**: _PowerOcean-Daten aktualisieren_ liest sofort die Cloud und liefert Solar-, Haus- und Netzleistung sowie den Akkustand.

**Widget**: _Energiefluss_ zeigt live Solar, Haus und Netz, die Akku-Anzeige, den Cloud-Status und eine Aktualisieren-Taste.

## Hilfe

[Gladys community forum](https://community.gladysassistant.com) / [GitHub issues](https://github.com/gboulvin/gladys-ecoflow-powerocean/issues)
