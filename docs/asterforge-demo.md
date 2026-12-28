# AsterForge · Economía de lanzamientos

La demo es local. No requiere cuenta ni wallet. No hay transacciones, minería física, rentabilidad real ni servicios nuevos. Los agentes usan reglas deterministas. La moneda provisional, el nombre y los enlaces se resuelven desde src/asterforge/demo/data.ts. El contrato se importa de src/asterforge/token-config.ts y puede configurarse ejecutando npm run set:ca -- seguido del contrato verificado. X utiliza VITE_ASTERFORGE_X_URL.

## Recorrido de dos minutos

1. Abre /app/home. Las cuentas nuevas tienen 50.000 unidades virtuales del token nativo, de las que 10.000 ya están en staking. El saldo en USDC de los agentes es independiente.
2. En Launchpad elige Create Token. Puedes editar la identidad y aportar un logo de hasta 2 MB. Configura el 90 % de la oferta. El 10 % restante se reserva siempre. Los porcentajes son enteros y el suministro debe ser múltiplo de 100. Elige un plazo de 90 segundos, distribución cada 5 y lanzamiento inmediato. Confirma con Launch Token.
3. En Mining Center elige Stake, 25% y Stake Tokens. Auto Mining reparte entre todas las piscinas activas. Selective Mining permite seleccionar varias a partes iguales. Smart Mining elige las dos de mayor puntuación. Usa View details para ver tu parte y Leaderboard para comparar cuentas ficticias.
4. En Trading Terminal, al final, elige una estrategia y confirma Apply to future claims. La opción inicial mantiene los tokens. Custom Strategy permite, por ejemplo, vender un 30 %, reinvertir un 20 % y conservar el resto.
5. Vuelve a Mining Center, selecciona 10× y pulsa Claim o Claim All. En All rewards siguen disponibles los proyectos terminados. Consulta la cartera en Treasury. La venta depende de que el mercado continúe abierto y de que haya contrapartida. Un proyecto liquidado puede seguir entregando tokens que ya no son negociables.
6. Settings exporta o importa toda la sesión en JSON. Export history guarda los últimos movimientos en CSV. Reset sustituye la sesión después de confirmarlo. El progreso solo avanza con una pestaña visible. No se sincroniza entre dispositivos.

Los antiguos saldos de minería se liquidan una vez. No se deposita automáticamente el saldo nativo de una cuenta migrada. La configuración de staking es compartida y la controla un solo agente minero. Cambiar la estrategia desde otro agente le transfiere el control. El interruptor Autonomous controla la creación de proyectos por plantilla. Las operaciones manuales siguen disponibles con Pause All.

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

Con el servidor local activo, Python con Playwright y CHROMIUM apuntando al binario, ejecutar `python scripts/tests/asterforge-demo-browser.py`. La prueba usa un contexto aislado y reemplaza solo sus datos virtuales. Para comprobar resoluciones se incluye QA/res3.py en la entrega. No se ha certificado Safari, Firefox, Edge ni hardware móvil real.

## Límites

El modo local depende del almacenamiento del navegador. Se muestran avisos si IndexedDB no está disponible. Conservar una exportación antes de borrar datos del sitio. El visor de la demo sirve los archivos estáticos y no levanta los servicios de OpenHands. La conexión opcional a Phantom es de solo lectura y no requiere servicios de pago. La web no ofrece ejecución financiera ni funciona en segundo plano las 24 horas.

## Solana Testnet y Phantom

Connect Wallet está disponible en la portada y en la aplicación. En móvil aparece como un icono de cartera. Al conectar, Phantom solicita compartir la dirección pública. La aplicación consulta su saldo en api.testnet.solana.com, aunque el usuario tenga otra red elegida en Phantom. No solicita claves ni firmas y no cambia la red de la extensión. Se puede consultar la cuenta en el explorador, copiar su dirección o desconectar. El indicador de red usa getSlot con compromiso confirmed y se actualiza cada minuto. El saldo se consulta al abrir el panel y cada 30 segundos mientras esté visible. La dirección no forma parte del estado exportado. No se convierte SOL de prueba en créditos de la demo.

SOL/USDC muestra el cierre más reciente de la vela de un minuto de Binance spot con Kraken como alternativa. Las velas históricas se solicitan por intervalo. El reloj virtual no acelera el mercado. Se solicitan nuevos datos aproximadamente cada 12 segundos mientras la página está visible. Tras 45 segundos sin cotización reciente se suspenden las decisiones automáticas de SOL. El precio anterior queda identificado como última lectura y en una cuenta nueva sin conexión se muestra un guion. En el primer cambio a mercado se ajustan las unidades y los niveles de las posiciones antiguas conservando su valoración virtual. Los otros mercados siguen siendo sintéticos. Los nombres de los proyectos se generan con un catálogo local ficticio y no indican afiliación ni lanzamiento real.

## SENTINEL y NEXUS

En /app/security consulta los motivos de cada resultado. SENTINEL revisa los proyectos cada 10 segundos virtuales. Puedes cambiar el mínimo inicial de 80 sobre 100, revisar al instante o pausar las entradas. El informe usa los datos simulados de la demo. No verifica contratos, identidades ni activos en la cadena.

En /app/trading, Launch priority reserva hasta un 65 % del presupuesto para lanzamientos y limita el mercado secundario al 35 %. NEXUS elige primero las puntuaciones más altas y, en caso de empate, el lanzamiento más reciente. Solo compra una vez por proyecto, con un máximo de tres posiciones simultáneas de Launchpad. Excluye preventas y proyectos ya graduados de las nuevas entradas. Close trade permite cerrar una posición. Al desactivar la prioridad o pausar SENTINEL, NEXUS sigue gestionando las salidas mientras permanezca activo. La venta de recompensas minadas se configura por separado.
