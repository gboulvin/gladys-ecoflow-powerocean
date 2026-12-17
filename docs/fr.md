# EcoFlow PowerOcean

Suivez votre système de stockage EcoFlow PowerOcean dans Gladys : production solaire, consommation de la maison, soutirage/injection réseau et niveau de batterie.

## Configuration

1. Activez l'intégration et ouvrez ses réglages.
2. Saisissez l'e-mail et le mot de passe de votre compte de l'application EcoFlow, ainsi que le numéro de série du PowerOcean (visible dans l'application).
3. Cliquez sur **Tester la connexion EcoFlow**, puis ajoutez l'appareil depuis la liste de découverte.

Le PowerOcean n'a pas d'API locale : les valeurs viennent du cloud EcoFlow (comme l'intégration Home Assistant `niltrip/powerocean`). Le transport est donc **cloud** uniquement et une connexion internet est nécessaire. L'intervalle de rafraîchissement est de 5 minutes par défaut (1 minute minimum).

## Appareil

Un appareil par système, en lecture seule : production solaire (W), consommation de la maison (W), puissance réseau (W, positive = soutirage, négative = injection), niveau de batterie (%), puissances de charge et de décharge de la batterie (W) et production solaire du jour (kWh). Seul le premier onduleur d'une installation en parallèle est lu.

## Scènes et tableaux de bord

**Déclencheurs** : _Batterie faible_ (sous le seuil configuré), _Batterie pleine_, _Sens du réseau changé_ (soutirage/injection) et _Système hors ligne_. Chacun se produit une fois, au changement de situation, pas à chaque lecture.

**Action de scène** : _Rafraîchir les données du PowerOcean_ lit le cloud immédiatement et renvoie les puissances solaire, maison et réseau et le niveau de batterie.

**Widget** : _Flux d'énergie_ affiche en direct le solaire, la maison et le réseau, la jauge de batterie, l'état du cloud et un bouton de rafraîchissement.

## Aide

[Gladys community forum](https://community.gladysassistant.com) / [GitHub issues](https://github.com/gboulvin/gladys-ecoflow-powerocean/issues)
