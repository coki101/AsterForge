# AsterForge · 01 · Revisión de arquitectura

20 de diciembre de 2026. Fork coki101/AsterForge de OpenHands/OpenHands, rama design-preview desde eac4f8fd320e716a046b2b8fd8404c81e3239603. Árbol inicial limpio. Se conserva Canvas y su licencia MIT. El cliente TypeScript y extensions tienen sus propios avisos MIT. El paquete visual incorpora los avisos de React, React DOM, Scheduler y Lucide. Cloud, modelos y proveedores externos requieren sus propias cuentas y condiciones.

## Límites

- Canvas conserva sus rutas en src y su cliente en src/api/agent-server-adapter.ts. El registro backend-registry gestiona selección y autenticación, main-app-auth y device-flow-client cubren accesos externos, event-service y conversation-service tratan eventos y conversaciones. Los perfiles de modelo se configuran mediante settings-service y agent-profiles-service. runtime-service y workspaces-service enlazan los entornos. El servidor de agentes y Automation son procesos externos, con versiones en config/defaults.json. El modo local puede acceder al equipo anfitrión.
- La entrada autónoma de React en forge/web reutiliza BackNavButtonContent de Canvas. La marca reside en config.ts. Solo guarda un borrador local por origen y exporta JSON. El filtro de patrones es preventivo, nunca introducir credenciales. La política del navegador bloquea conexiones de la revisión. El paquete excluye el servidor, credenciales y la interfaz operativa de Canvas.
- forge/contract.ts contiene los tipos compartidos y la validación. forge/private/api.ts escucha en loopback, puerto 4180. GET /me, GET y POST /agents y GET /runs requieren un token aleatorio de 32 bytes en hexadecimal como Bearer. La tabla forge_users almacena únicamente su SHA-256 hexadecimal. Para desarrollo, generar el token con randomBytes de Node e insertar el digest mediante una consulta parametrizada. Revocar fijando revoked_at. La migración 001.sql se aplica al arrancar. La clave compuesta impide relacionar ejecuciones con agentes ajenos.
- POST /runs comprueba propiedad y devuelve 503 hasta disponer de aislamiento por usuario y trabajador. El adaptador engine.ts usa el cliente oficial en proceso privado. Se verificó ready con Agent Server 1.73.1 local. Pendientes el inicio de sesión web, el despacho, la pausa y seguimiento de misiones reales, resultados e historial de extremo a extremo. No se conectaron proveedores de pago ni se publicaron servicios privados.

## Reproducción desde la raíz

Con Node 24.22.1 y npm 11.12.1 según Volta, ejecutar

```sh
npm ci
npm ci --prefix forge/private
npm run build
npm run build:lib
node_modules/.bin/tsc -p forge
node_modules/.bin/vitest run src/api/no-direct-agent-server-calls.test.ts
sh forge/build.sh
python -m http.server 4411 -b 127.0.0.1 -d forge/web/dist
```

En otra terminal, con Playwright de Python y Chromium instalado, ejecutar
`python forge/review.py http://127.0.0.1:4411`. CHROME admite la ruta del ejecutable. También se puede abrir forge/web/dist/AsterForge.html directamente. Para Canvas completo usar npm run dev con uvx y acceder por localhost en puerto 8000.

Para las pruebas privadas usar PostgreSQL desechable y una base vacía. Copiar forge/private/.env.example a forge/private/.env y definir DATABASE_URL con el nombre de la base sin parámetros. Fuera de localhost se exige TLS verificado. Reservar AGENT_SERVER_URL y AGENT_SERVER_KEY al proceso del motor.

```sh
node --env-file=forge/private/.env --test forge/private/api.test.ts
node --env-file=forge/private/.env forge/private/api.ts
```

## Verificación y referencias

Node 24.24.0, npm 11.21.3 en instalación raíz y 11.12.1 en API. Primer intento de arranque durante instalación falló por binarios pendientes. Tras npm ci se iniciaron Vite, Agent Server y Automation. Compilaciones de aplicación, biblioteca y revisión completadas con advertencias de bundler. Pasaron TypeScript de forge, dos pruebas de contrato, la protección de llamadas directas y una prueba HTTP con dos usuarios en PostgreSQL 17.12. Chromium validó selección, edición, guardado, recarga, exportación, retorno, FAQ y ancho de página a 320, 390, 768, 1891 y 3840 px. No se ejecutó toda la suite de Canvas ni una auditoría de producción.

Las once vistas de escritorio miden 1873–1905 px de ancho. En 190227 el titular parte de x79 con altura tipográfica aproximada de 76 px y el editor de x895, y139. Fondo #101010 y blanco cercano a #f6f6f6, contraste aproximado 17.6 a 1. Se aplicó la variante menta de AsterForge. En 190253 y 190319 los títulos parten de x76–80. Los paneles de 190307, 190334, 190400 y 190421 dejan unos 18–27 px. En 190345 el selector comienza en x959, en 190411 las columnas en x575, en 190440 las preguntas en x795 y en 190501 el cierre se centra. Las secciones completas quedan para diseño. Móvil es una adaptación propuesta.

## Render

Se buscó el repositorio en los servicios existentes, incluidas las revisiones. El espacio existente rechazó la creación del sitio gratuito por el límite de 25 servicios Hobby. Sin ID asignado ni URL HTTPS verificada. Cuando exista capacidad, volver a comprobar duplicados y conectar design-preview con despliegue automático, Node 24.22.1, comando HUSKY=0 npm ci --no-audit --no-fund && sh forge/build.sh y directorio forge/web/dist. Verificar SHA y repetir review.py contra HTTPS. Solo publicar ese directorio.


## 02 · Diseño y estudio local

20 de diciembre de 2026. La primera revisión b0bfe998 se publicó y abrió en https://asterforge-design-preview.onrender.com en el sitio estático srv-dck22ueq1p3s738oqi60. Se conserva design-preview, con despliegue automático, sin cambios de DNS ni del servicio de Canvas. No es producción.

La entrada Vite de la revisión carga módulos DOM independientes de Canvas. El contrato de misión y la configuración de marca siguen compartidos. El repositorio conserva su frontend original en src. Local Canvas requiere arrancarlo por separado. Sin nuevas dependencias ni permisos de red. El editor migra el borrador anterior al guardar, permite varias fichas, duplicación, archivo, restauración, memoria opcional y límites. Las pestañas detectan conflictos al guardar. Export JSON conserva el contrato anterior de tres campos sin memoria ni permisos. El filtro preventivo no detecta todos los secretos. Los datos no están cifrados. Usar un perfil personal y datos públicos. La interfaz no concede permisos ni impone límites sobre un motor.

Se contrastó la página completa a 1891 px con las once referencias. Portada con margen de 78 px, panel a 894 y cabecera persistente. Carrusel con pausa, teclado y arrastre. Circuito de seis pasos explicativo. Seis misiones, mosaico reducido a nueve fichas con estado, selector restringido a borrador local, esquema de informe, tres especialidades, volumen isométrico SVG, cinco preguntas y cierre centrado. Sin testimonios, clientes ni marcas ajenas. Comparación visual, sin medición píxel a píxel. Móvil 390 ajustado para mostrar los botones. Los SVG son originales, tipografía del sistema Arial con alternativa sans-serif y Consolas con alternativa monoespaciada. X abre el compositor al faltar una cuenta oficial. CA y compra quedan ocultos sin configuración verificada.

Prueba local con Chrome y Playwright sobre los módulos reales, sirviendo el código desde archivos con transformación de TypeScript y SVG, sin servicios de prueba. Pasaron 320, 390, 768, 1891 y 3840 px, selección, edición, recarga, descarga, duplicación, archivo, restauración, borrado de memoria, rechazo de credenciales, FAQ, circuito y ficha de herramienta. Para reproducir tras compilar como en 01, con Playwright de Node disponible y CHROME apuntando a Chrome, ejecutar desde la raíz:

```sh
node forge/check.cjs http://127.0.0.1:4411
node forge/identity.cjs
```

La segunda orden genera en identity los originales y variantes SVG monocromas transparentes y PNG de 4096 y 512 px. No incluir capturas ni esos derivados en el sitio. No se repitió la suite completa de Canvas. El primer build de Render informó de 29 alertas de dependencias (21 moderadas, 7 altas, 1 crítica). Pendiente separar dependencias de desarrollo y producción y evaluar correcciones antes de producción. No se cambió el lockfile.

Bloque 3 pendiente: autenticación y retorno con borrador, ejecución aislada, aplicación de límites, seguimiento, cancelación, fuentes, resultados, publicación depurada, historial de servidor y automatizaciones. La revisión estática bloquea conexiones con CSP. No hay proveedor, modelo, informe autorizado ni cuenta social verificados. No se publicaron credenciales, referencias ni datos privados.


## 03 · Cuentas privadas y comprobaciones públicas

Revisión de 21 de diciembre de 2026. La portada sigue en https://asterforge-design-preview.onrender.com. La API gratuita https://asterforge-evidence-api.onrender.com usa PostgreSQL 17 de Neon, esquema studio. El servicio estático conserva su identificador y rama. El motor local de Canvas y el contrato de la primera API siguen separados. Esta entrega no es producción.

### Uso y alcance

En Create Agent, elegir una plantilla, completar el campo específico de destino bajo Public evidence check, autorizar la lectura y pulsar Sign in to run. Crear una cuenta con un nombre de 4–32 caracteres y una contraseña única de 12–128. No hay recuperación por correo. Revisar y confirmar con Review & run. Runs permite ver eventos, cancelar, reintentar hasta dos veces, descargar y publicar o revocar una ficha. Al volver a entrar, abrir Agents o Runs para recuperar las versiones guardadas. Se conserva el borrador durante la autenticación. La sesión en memoria se pierde al recargar. Los borradores de invitado continúan en el navegador, separados de las cuentas.

Las comprobaciones son funciones de lectura de alcance fijo, sin inferencia generativa. Researcher compara referencias a ramas del README con la rama predeterminada y recoge hasta tres commits. Developer comprueba espacios finales y marcadores de conflicto en un parche público y permite descargar el diff original. Solana Analyst lee cuentas en Mainnet con compromiso finalized y opcionalmente las últimas diez firmas. No firmar ni ejecutar los parches descargados sin revisarlos. Las peticiones externas solo admiten rutas validadas a GitHub y al RPC público de Solana, sin redirecciones ni credenciales. Máximo 600 KB por respuesta, 30 segundos y dos consultas de trabajo concurrentes. Sin ejecución de código externo. Ante 403 o 429 de la API de GitHub se consultan el README público, el feed Atom y el diff web. Su disponibilidad y estructura pueden cambiar.

Los permisos y la memoria se guardan en la versión exacta del agente. Una nueva versión pausa su horario. El borrado de la memoria afecta a la nueva versión. Settings → Account & deletion elimina en cascada la cuenta, sesiones, versiones, planes, eventos, enlaces, resultados y auditoría de la base activa. Las descargas locales y copias externas no se eliminan. La API usa consultas parametrizadas, scrypt, tokens aleatorios de ocho horas con digest en servidor y control por propietario. No introducir secretos en la misión. El formulario de publicación solo ofrece especialidad, fecha de creación de la ejecución, alcance y cantidad de fuentes. La revocación invalida el enlace. El encadenado añade solo los enlaces fuente al informe siguiente del mismo propietario, con permisos independientes y dos pasos como máximo.

Automations programa una comprobación diaria por agente con zona IANA. El proceso recupera una cita vencida al despertar, sin garantía de puntualidad en Render Free. Reintento manual. Los eventos SSE se leen en lotes autenticados con cursor, deduplicación y reconexión acotada. Las últimas 100 ejecuciones se muestran por cuenta. El botón de cancelación aborta las lecturas de la instancia activa.

### Reproducción

Usar Node 24.22.1 o compatible. Instalar según el apartado 01. Definir DATABASE_URL exclusivamente en el servidor, con PostgreSQL desechable local para las pruebas. SITE_ORIGIN debe ser el origen exacto del frontend. La migración 002.sql se aplica al arrancar. En desarrollo local adaptar endpoint en forge/web/config.ts y connect-src en forge/web/index.html al origen local de la API antes de compilar. Para la revisión desplegada no es necesario cambiarlos.

```sh
npm ci --prefix forge/private --ignore-scripts
node --test forge/private/service.test.mjs
LIVE_EVIDENCE=1 node --test forge/private/service.test.mjs
GITHUB_PUBLIC_FEED=1 LIVE_EVIDENCE=1 node --test forge/private/service.test.mjs
node forge/private/service.mjs
```

En otra terminal, con Playwright de Node, CHROME definido y ambos servicios disponibles:

```sh
sh forge/build.sh
python -m http.server 4411 -b 127.0.0.1 -d forge/web/dist
# En otra consola
node forge/check.cjs http://127.0.0.1:4411
node forge/account.cjs http://127.0.0.1:4411
```

### Resultados y límites

Pruebas con PostgreSQL local 17.12 y Node 24.24.0. Se verificaron separación entre dos cuentas, control de versión, idempotencia, cancelación, sesión revocada, programación y pausa, tres lecturas externas, encadenado de fuentes, publicación y revocación. En Render se corrigió el arranque pasando del pooler a la conexión directa. Las lecturas de GitHub al principio fallaron con HTTP 403. Tras incorporar fuentes públicas alternativas, las tres misiones terminaron en la API de Render, con eventos, resumen revocable y borrado de la cuenta de prueba. Se consultó octocat/Hello-World, el commit 4cdf30c de este fork y el mint público de SOL envuelto. Ninguno representa un token del proyecto.

Vite local y Chromium a 320, 390, 768, 1891 y 3840 px sin desbordamiento de página en las vistas probadas. Prueba móvil con API y base local, consulta real de Mainnet, registro, cierre por recarga, nueva sesión, historial, Escape y borrado. No se repitió la suite completa de Canvas ni se certificó accesibilidad. No se probó Phantom instalado. La wallet es opcional, solo conexión y desconexión, sin firma ni autenticación. El mint y X quedan vacíos hasta contar con configuración aprobada. Sin mint verificado no hay compra.

Pendientes del bloque 03: conexión de un modelo y trabajador OpenHands aislado, ejecución de instrucciones libres y pruebas de terceros, cambios remotos, espera de aprobación operativa, equipos compartidos, cobertura exhaustiva de fuentes, reintentos automáticos de horarios, validación de cuotas y endurecimiento antes de producción. No se han contratado recursos de pago ni modificado main.

La interfaz publicada en 1fee65c y la API se probaron juntas con Chromium, usando el transporte HTTPS del entorno para las peticiones reales. Se comprobó aparte el preflight CORS. La prueba móvil completó alta, consulta, eventos, informe, recarga, nueva sesión, recuperación del agente, historial y borrado. Se confirmó la eliminación de las cuentas y trabajos de prueba en Neon. Se ajustó después la altura del primer bloque móvil y se repitieron los cinco anchos. Para repetir contra el servicio activo, ejecutar los dos scripts de navegador con https://asterforge-design-preview.onrender.com/ como argumento. account.cjs crea una cuenta temporal y la borra al terminar con éxito.

## 04 · Generación local y aislamiento, 21 de diciembre de 2026

- Studio incorpora generación real con OpenHands SDK 1.73.1 y Ollama Qwen 2.5 3B. Ver [instalación](../forge/companion/README.md). La prueba local en Chrome pidió la capital de Portugal y comprobó la respuesta. El servicio local se limita a generar texto, sin agente autónomo con terminal. Los indicadores del servidor siguen describiendo exclusivamente sus capacidades.
- JavaScript independiente en QuickJS WASM con worker nuevo, memoria limitada a 12 MiB, interrupción a 1,4 segundos y terminación externa a los 4 segundos. Sin archivos, red ni Phantom. No ejecuta repositorios ni otros lenguajes.
- Reproducción desde la raíz con Node 24, dependencias instaladas y Playwright disponible. Ejecutar sh forge/build.sh y servir forge/web/dist en 127.0.0.1 puerto 4411. Ejecutar node forge/lab-check.cjs http://127.0.0.1:4411/ con CHROME apuntando al ejecutable y LIVE_LOCAL=1 para incluir el modelo. Pruebas locales de aislamiento superadas, incluido bucle infinito en Chrome a 390 y 1440 px. Vite avisa del tamaño del paquete por el WASM integrado.
- Phantom requiere una extensión configurada y aprobación del titular. Comprobar conexión, cambio de cuenta y desconexión sin firmar ni transferir fondos.

## 05 · ASTER CORE local — rama asterforge-functional-final (26 de diciembre de 2026)

Base auditada: `main` 507f62dedd116610853e29292ba43bb6a1182573, última subida «Add files via upload». `design-preview` 8949786d773f4cc8ba7c611a3699727fbced5f06 divergía (13 commits por delante en main y 6 por detrás). El dashboard importado cambió package.json, package-lock, tsconfig y estilos, dejando los scripts/dependencias de Canvas incompatibles y estadísticas de ejemplo en producción. Se mantiene la interfaz de main y se recupera Canvas en un worktree exacto separado. `mockData.ts` queda en fixtures de test y se retira el dist obsoleto del control de versiones; la compilación genera nuevos archivos.

- Núcleo privado loopback en forge/private/core: SQLite con migraciones, sesiones HttpOnly revocables, scrypt, control de propietario, protección Host/Origin, colas, recuperación, exportación y borrado, modelos Ollama locales, cancelación por AbortSignal y streaming SSE de eventos y texto real. Diez perfiles editables, colaboración secuencial hasta cinco agentes, dos trabajos concurrentes. Sin herramientas automáticas ni gastos en servicios.
- La interfaz nueva conecta Home, Command Center, Neural Chat, Agent Builder, AI Flows, Infrastructure, Library y Configuration. No utiliza datos ficticios. El modo sandbox opcional requiere código aprobado por humano y Docker e imágenes locales fijadas por digest; se limita CPU/RAM/red/disco/tiempo, sin atajos host.
- ASTERFORGE CONNECT: scripts multiplataforma Node/PowerShell/sh, detección local, instalación con lock, estado, descarga con confirmación, inicio/detención y documentación. [Guía](ASTERFORGE-CONNECT.md).
- Validación: npm ci raíz y compilación Vite inicial pasaron con advertencia de chunks >500 KB; TypeScript enfocado a la nueva interfaz pasó. Vitest de la interfaz: 7/7 pruebas, con dobles de transporte. Núcleo Node: 4/4 pruebas, incluyendo aislamiento HTTP, eventos SSE, persistencia, revocación, contexto secuencial, cancelación, fallo explícito offline, parser NDJSON y especificación de sandbox. La prueba TCP/HTTP usa el servidor real con transporte de modelo de prueba.
- Canvas recuperado: npm ci, make-i18n, build y dos suites originales (`check-sdk-version-sync` y `no-direct-agent-server-calls`): 25/25 pruebas. No se declara cobertura completa.
- Bloqueos: Chromium wrapper instalado sin binario, descarga Playwright falló con ECONNRESET; prueba de navegador no ejecutada. Sin Ollama ni Docker: no se validó inferencia de modelo ni ejecución de contenedor; no se simuló su disponibilidad. La auditoría inicial completa arroja 8 avisos (1 crítico, 4 altos, 3 moderados); no declarar producción segura hasta resolverlos. Neon y Render se conservan sin cambios, y el nuevo núcleo utiliza SQLite local; no hay sincronización multiusuario remota. Pendiente integración del SDK/Agent Server como agente autónomo con herramientas, orquestación DAG paralela, repositorios y proyectos exportables, pruebas con Phantom real, GPU total, instalador gráfico y ejecución E2E real. No se ha integrado en main ni se ha ejecutado GitHub Actions.

### Ampliación de 05 · autenticación Web3, herramientas públicas, coordinación y dependencias
Se añadieron migraciones de wallets/challenges, evidencia, modo de ejecución y auditoría; firma Ed25519 con nonce de un solo uso, vinculación y login por Phantom sin transacciones, CA/BUY-IN/X solo mediante configuración y verificación de mint. Pruebas criptográficas con claves Ed25519 generadas para test, no una extensión real. Lectura pública opcional reutiliza evidence.mjs con consentimiento y agente correcto. Modos paralelo (dos inferencias globales) y coordinado (ASTER CORE planifica/sintetiza), conservan salidas y eventos, con generación de texto acotada. Adjunto de texto de hasta 4 KiB. El adaptador optativo del cliente OpenHands Agent Server 1.73.1 se restringe a loopback, workspace dedicado y herramientas deshabilitadas; pendiente prueba en vivo, no declara ejecución autónoma del entorno.
Se recuperó Chromium mediante paquete temporal de pruebas (no dependencia del repositorio) y pasó la prueba de navegador con servidor real y almacenamiento desechable: registro, agente personalizado, sesión tras recarga, estado offline real de misión, Library, descarga disponible y sign out; sin inferencia simulada. La descarga inicial de Playwright falló, pero el bloqueo de navegador fue resuelto. npm audit completo de la raíz tras actualizaciones conservadoras y fijadas, con política de antigüedad de 7 días: 0 avisos (antes 8). Sin modificar main, sin Actions, sin servicios de pago. La auditoría no cubre el host ni los paquetes de la copia histórica de Canvas.

Verificación final de esta ampliación: TypeScript OK; compilación Vite 6.4.6 OK con separación de Scene3D (advertencia de chunks >500 KB); pruebas de interfaz 7/7 y núcleo 9/9; navegador real confirmó además anchuras 390, 1440 y 3840 px sin overflow horizontal en Command Center; build:lib de Canvas recuperado OK con advertencias de bundler. Detección física de GPU/VRAM se intenta mediante nvidia-smi y system_profiler en macOS, y se indica cuando no hay telemetría, sin inventar capacidad. El worker Docker fuerza socket local y no registra logs del daemon; sigue sin prueba con daemon real. Exportación incluye registros completos, eventos y auditoría; las actualizaciones periódicas del dashboard usan resúmenes para limitar tráfico. Se verificó npm audit de nuevo con 0 avisos. No se ha certificado inferencia real con Ollama, ejecución de repositorios en Docker, firma desde Phantom instalado o sincronización Neon. La interfaz mantiene el arte de main pero las secciones operativas se reorganizaron para conectar acciones reales; no se ha comparado contra una maqueta gráfica suministrada.

## 06 · ASTERFORGE AAA GRAPHICS & CINEMATIC ANIMATION ENGINE — rama `asterforge-aaa-final` (26 de diciembre de 2026)

Base exacta: `asterforge-functional-final` 15cc5b1533e308934c85c822776f30d6edfa3867 (árbol 47943c87889dfbb17689b79b0e1a46a45e66ba57). Se revisaron AGENTS.md, este registro, la aplicación funcional y el banner oficial privado como referencia artística. Se capturaron las ocho páginas iniciales antes de cambiar código. No se copiaron ni recortaron las referencias.

- Sistema global esmeralda/titanio, identidad y favicon transparentes originales, Home con hero/CTA/auth, especialidades/arquitectura/FAQ, navegación compacta, Command Center, Neural Chat, Agent Builder, AI Flows, Infrastructure, Library y Configuration. Se conservaron las acciones del núcleo, autenticación, permisos, exportación, Phantom y enlaces configurables; sin CA/BUY-IN/X inventados.
- Reactor ASTER CORE interactivo Three.js/R3F: materiales PBR, GLB propio de 42 160 bytes, armadura, órbitas, pernos/placas instanciadas, iluminación y partículas según fase. ASTER GRID con selección real de perfiles, misiones, modelo, instrucciones, permiso de texto y descargas. Iconografía específica original; los módulos del grid son CSS/HTML, no mallas 3D separadas. AI Flows añade ordenación drag-and-drop y por botones, zoom y desplazamiento, persistencia por la API existente. Library permite búsqueda y filtro de estado.
- Migración incremental `007.sql` y eventos estructurados por agente/fase/estado. No se deduce Planning de una misión en cola ni Multi-agent sin dos eventos activos. La base anterior se conserva; los eventos antiguos no se reinterpretan como evidencia. La UI usa el resumen autenticado de eventos reales; SSE del chat permanece intacto. Ninguna relajación de CSP: se deshabilitaron los decodificadores Draco/Meshopt no necesarios para el GLB sin compresión. Se añadió MIME GLB/WebP a la lista cerrada de assets.
- Low/Balanced/High/Ultra con límite de resolución y frecuencia, detalle geométrico adaptado, medición de cadencia, suspensión por visibilidad, limpieza al desmontar, fallback SVG y reducido movimiento. Detección WebGL/software y recomendación heurística. Escenas y rutas diferidas. Vite declara advertencia de chunks >500 kB (Three 668,89 kB; charts 536,97 kB sin gzip); el JS de entrada es 144,50 kB (48,24 kB gzip). No se añadieron dependencias, infraestructuras ni servicios de pago.
- Evidencia final: compilación Vite OK (10,77 s en la última construcción), TypeScript OK; interfaz 10/10, núcleo 9/9. Las pruebas de modelo usan dobles de transporte y no equivalen a inferencia real. Regresión de navegador real: registro, agente personalizado, recarga de sesión, misión offline fallida, Library/descarga, logout. La prueba visual final recorrió Home y siete páginas privadas en 320/390/768/1024/1440/1920/2560/3840 px (64/64 sin overflow horizontal). Editor: reordenación mediante flecha y arrastre y creación del flujo real. Zero errores JS y recursos en esa ronda. Fallback y desmontaje del canvas verificados. Correcciones de contraste/estructura de medición, preferencia de movimiento y transición de navegación al comprobar capturas.
- axe-core (WCAG 2 A/AA y 2.1 A/AA): ocho páginas examinadas con fallback y movimiento reducido, 0 infracciones detectadas en la ronda final; no equivale a certificación de accesibilidad completa. npm audit raíz: 0 avisos.
- Rendimiento medido en navegador local Chromium, ANGLE/SwiftShader (renderizado software, sin GPU física): navegación inicial `loadEventEnd` 85,3 ms (no mide carga completa del reactor); Low 15,68 FPS de cadencia de página y 8,81 FPS de escena muestreados durante aproximadamente 2,8 s, 34 draw calls, 9.332 triángulos, 33 geometrías, 1 textura reportada. Son recuentos WebGL, no medición de bytes VRAM. Captura High real en viewport 3840×2160 con movimiento reducido; no significa 60 FPS a 4K. El objetivo de 60 FPS y fotorrealismo AAA no está validado; el entorno carece de GPU física y la escena es una construcción procedural, no un render de producción cinematográfica. Reportes reproducibles en [visual-validation](visual-validation/README.md) y [guía gráfica](ASTERFORGE-GRAPHICS.md).
- Pendiente: producción AAA de modelos 3D individuales, fondos/atlas 4K y acabado hiperrealista; validación en GPU física, presupuesto de memoria GPU en bytes, navegadores/dispositivos físicos y accesibilidad manual. El editor soporta cadenas ordenadas, no DAG arbitrarios. Los bloqueos funcionales de 05 siguen: inferencia generativa local real (Ollama no instalado), OpenHands Agent Server real, Docker, Phantom instalado, Neon/Render de producción. No se declara resuelto lo que no se pudo probar. No se contrató nada, no se invocaron GitHub Actions y main permanece intacta.

Siguiente: **PROMPT 3/3 — ASTERFORGE SECURITY, FINAL VALIDATION & PRODUCTION DEPLOYMENT**.

## 07 — PROMPT 3/3: candidato de seguridad y validación (26/12/2026)
Rama `asterforge-production-final`, derivada de AAA (árbol 5337d7156a4bc258325ad37eb8cc853d3285a8f2). Se conserva main (507f62d) y la publicación design-preview. No Actions ni facturación.

- Se reforzaron sesiones/Host/Origin, HTTPS de proxy explícito, cuotas, SSE, aislamiento de propietario, datos, descarga, auditoría y restauración SQLite online (migraciones 008–010). Los borradores del modelo se validan y almacenan como datos privados, no se escriben ni ejecutan automáticamente. Library permite inspeccionar y aprobar pruebas con el Test Engineer presente, manteniendo el resultado de ejecución separado del texto del modelo. QuickJS en worker desechable y limitado permite ejecutar JavaScript puro sin daemon Docker; el modo Docker sigue siendo opcional y no se ha validado en un daemon real.
- 11 originales GLB + 11 miniaturas WebP PBR generadas en Blender (10 perfiles y custom), inspector WebGL demand-render con fallback estático, suspensión del reactor offline. No se afirma fotorrealismo AAA, texturas completas 4K ni validación GPU física.
- Instalación npm limpia y compilación + TypeScript correctas. UI 10/10, núcleo 18/18, aislante original 2/2. Navegador real: registro, agente, recuperación de sesión, misión offline fallida, Library, aprobación QuickJS, borrado del registro y cierre; 64 comprobaciones responsive sin desbordamientos, ocho páginas axe-core sin infracciones detectadas, cero errores JS/recursos en la ronda visual. Se corrigieron errores de test por selectores ambiguos.
- Ollama 0.40.26 CPU, Qwen2.5 1.5B: 10/10 perfiles con inferencia real; misión coordinada 168.315 s, persistencia y cancelación reales. Segundo recorrido 140.793 s con generación JSON forzada produjo sum.js (159 bytes). El archivo original falló en QuickJS por usar console y no cumplir la instrucción de devolver PASS; tres aserciones independientes pasaron con console puramente local del VM y el mismo código sin modificar. **No se declara aprobada la misión autónoma completa con ejecución directa.**
- OpenHands Agent Server 1.73.1 + SDK + Qwen 0.5B: readiness y respuesta real «The answer is 5.» (37.729 s); adaptador text-only, no streaming incremental equivalente a Ollama ni herramientas autónomas con permisos aislados. Auditoría Python reportó 9 avisos (orjson 8 entradas y pillow 1), sin versiones corregidas indicadas. npm audit raíz, private e isolate: 0; Canvas histórico 17 (4 altas y 13 moderadas).
- Rendimiento software SwiftShader: navegación inicial 49,5 ms; rAF de página offline 57,66 FPS, 34 draw calls y 9.332 triángulos; escena demand-render pasiva, arrastre 18 frames/789,8 ms (~22,8 FPS). Capturas nativas 4K y fallback, desmontaje de canvas. No es medición de GPU física ni certificación 60 FPS.
- Render: verificación de servicios existentes del workspace autorizado; ambos siguen en design-preview. Neon: comprobación de esquema ya disponible, sin modificar ni mezclar datos. El nuevo núcleo SQLite requiere integración PostgreSQL específica y validación staging. No host remoto autorizado activo para inferencia, Docker no disponible, Phantom extensión ausente.
- Decisión: **NO GO para versión de producción**. Mantener el candidato en rama independiente. Pendientes: corregir avisos Canvas/Python, validar Docker/Phantom, Neon y restauración remota, host TLS autorizado, ejecución autónoma de proyectos multiarchivo con revisión y pruebas, instalador gráfico, DAG, GPU física, compatibilidad móvil real y acabado AAA. Evidencia depurada: [production-validation](production-validation/README.md); administración [ASTERFORGE-PRODUCTION.md](ASTERFORGE-PRODUCTION.md).

### 07a — corrección adicional de dependencias históricas
En el worktree Canvas 8949786, `npm audit fix --ignore-scripts --no-fund` corrigió 3 de 4 avisos altos sin cambiar dependencias directas (14 restantes: 1 alto tar y 13 moderados). Build, build:lib y 38/38 pruebas focalizadas pasaron. Parche versionado `forge/companion/patches/canvas-8949786-security.patch`, comprobación inversa exitosa, aplicación manual documentada; las ramas históricas y sus lockfiles originales no se modifican. No se fuerza un cambio de versión mayor de tar/electron-builder ni se afirma validado el empaquetado Electron. El candidato sigue NO GO y no se modifica Render. Ver [evidencia adicional](production-validation/canvas-recovery-patch.json).

## 08 — publicación web a solicitud del propietario (26/12/2026)
Deploy **LIVE** en Render Static Sites: https://asterforge.onrender.com/. Fuente: rama `asterforge-production-final`, commit publicado `04ffa0b4a52ef98c0b1f6f2a5a19a8b346bf1c3a`. Compilación: `npm ci --include=dev --ignore-scripts --no-audit --no-fund && npm run typecheck && npm run test:run && npm run build`, directorio `dist`. Despliegue manual, auto-deploy desactivado; no GitHub Actions, sin nuevo servicio de cómputo ni facturación activada. La URL pública, JS/CSS, logotipo, WebP y GLB seleccionados devolvieron HTTP 200; se verificó la portada en navegador remoto real a 1363 px, sin desbordamiento y con panel WEB MODE. Las únicas incidencias de la consola remota observadas provenían de la extensión del navegador, no de la aplicación. La primera comprobación Chromium local no pudo navegar por ERR_EMPTY_RESPONSE; la prueba en navegador remoto sí cargó. `/core/health` devuelve 404 en el sitio estático, comportamiento esperado sin núcleo remoto. La vista previa y el evidence API existentes se conservan; main no se modificó. **Se publica el frontend, no se levantan Ollama ni OpenHands en Internet**. Para uso funcional se inicia CONNECT en equipo propio y se abre su workspace privado. Sigue pendiente el GO de backend alojado, integración Neon, sandbox Docker/Phantom reales y los bloqueos descritos antes.
