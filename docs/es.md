# EcoFlow PowerOcean

Siga su sistema de almacenamiento EcoFlow PowerOcean en Gladys: producción solar, consumo de la casa, consumo/inyección de red y nivel de batería.

## Configuración

1. Active la integración y abra sus ajustes.
2. Introduzca el correo y la contraseña de su cuenta de la app de EcoFlow, y el número de serie del PowerOcean (visible en la app).
3. Haga clic en **Probar la conexión con EcoFlow** y añada el dispositivo desde la lista de descubrimiento.

El PowerOcean no tiene API local: los valores vienen de la nube de EcoFlow (como en la integración de Home Assistant `niltrip/powerocean`). El transporte es por tanto solo **nube** y hace falta conexión a internet. El intervalo de actualización es de 5 minutos por defecto (mínimo 1 minuto).

## Dispositivo

Un dispositivo por sistema, de solo lectura: producción solar (W), consumo de la casa (W), potencia de red (W, positiva = consumo, negativa = inyección), nivel de batería (%), potencias de carga y descarga de la batería (W) y producción solar del día (kWh). En una instalación en paralelo solo se lee el primer inversor.

## Escenas y paneles

**Disparadores**: _Batería baja_ (por debajo del umbral configurado), _Batería llena_, _Sentido de la red cambiado_ (consumo/inyección) y _Sistema sin conexión_. Cada uno se activa una vez, al cambiar la situación, no en cada lectura.

**Acción de escena**: _Actualizar los datos del PowerOcean_ lee la nube al instante y devuelve las potencias solar, de la casa y de la red y el nivel de batería.

**Widget**: _Flujo de energía_ muestra en directo solar, casa y red, el indicador de batería, el estado de la nube y un botón de actualización.

## Ayuda

[Gladys community forum](https://community.gladysassistant.com) / [GitHub issues](https://github.com/gboulvin/gladys-ecoflow-powerocean/issues)
