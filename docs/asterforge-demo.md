# AsterForge · Demo 2/2

En la portada, Launch App abre /app/home. Workspace conserva el anterior panel de Agent Canvas. Todos los agentes de esta demo usan reglas locales. Ningún agente puede firmar operaciones, minar con el equipo o crear tokens en cadena.

## Primer recorrido

1. Observa NEXUS, HELIOS y GENESIS. En la primera visita se reproducen 75 segundos virtuales de actividad. El reloj avanza con la página visible. No se calcula actividad retroactiva al cerrar.
2. Cambia la velocidad entre 1×, 2×, 5× y 10×. Pause All congela la evolución automática. Los botones manuales siguen disponibles.
3. En My Agents crea, edita o duplica un perfil. El capital se retira de la reserva. Pausar conserva la posición y suspende incluso las reglas de salida. Stop y Archive liquidan las posiciones. Delete devuelve los fondos restantes a la reserva.
4. En Trading Terminal, compara SOL, BTC o ETH frente a USDC. Las velas, el volumen y las órdenes del simulador son sintéticos. Los precios externos se muestran por separado. Cierra una posición antes de cambiar el activo.
5. Mining Center permite gestionar equipos virtuales. Launchpad permite crear propuestas en cola, participar en la curva y liquidar el proyecto. Las compras y ventas manuales utilizan el saldo del agente.
6. Treasury permite asignar y retirar efectivo, igualar fondos líquidos entre reserva y agentes activos, reinvertir y exportar movimientos. Activity permite filtrar el historial.
7. Settings permite exportar JSON antes de borrar datos locales. Una importación reemplaza la simulación de ese navegador. No hay sincronización entre dispositivos.

El CA permanece vacío y el ticker es provisional. Usar npm run set:ca -- seguido del contrato verificado y recompilar. Se mantiene VITE_ASTERFORGE_X_URL para perfiles oficiales. No se requiere Phantom.

## Ejecución y pruebas

El ZIP incluye build y preview.mjs. Con Node 24, ejecutar `node preview.mjs` en la carpeta AsterForge y abrir http://127.0.0.1:4610/. Para recompilar desde el repositorio:

```sh
npm ci --include=dev --ignore-scripts
npm run build
npm run lint
node --test scripts/tests/asterforge-*.test.mjs
npx vitest run src/asterforge/demo src/asterforge/neural-chat-local.test.ts
npm audit --omit=dev
node scripts/static-server.mjs --host 127.0.0.1 --port 4610 --dir build --disable-telemetry --reject-prefix /api --reject-prefix /server_info
```

Con el servidor local activo, Python con Playwright y CHROMIUM apuntando al binario, ejecutar `python scripts/tests/asterforge-demo-browser.py`. La prueba usa un contexto aislado y reemplaza solo sus datos virtuales. Para comprobar resoluciones se incluye QA/v2.py en la entrega. No se ha certificado Safari, Firefox, Edge ni hardware móvil real.

## Límites

El modo local depende del almacenamiento del navegador. Se muestran avisos si IndexedDB no está disponible. Conservar una exportación antes de borrar datos del sitio. El visor de la demo sirve los archivos estáticos y no levanta los servicios de OpenHands. No se ha añadido una conexión a Phantom ni se han utilizado claves o servicios de pago. La web no ofrece ejecución financiera ni funciona en segundo plano las 24 horas.
