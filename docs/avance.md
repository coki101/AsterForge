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


---

## Prompt 1 de 3 — auditoría real de recuperación (26 de diciembre de 2026)

### Referencias comprobadas

- `main`: `507f62dedd116610853e29292ba43bb6a1182573`.
- `design-preview`: `8949786d773f4cc8ba7c611a3699727fbced5f06`.
- `asterforge-functional-final`: `15cc5b1533e308934c85c822776f30d6edfa3867`.
- `asterforge-aaa-final`: `12367f5cb5643bfb29a0a2fb2997cc0c886b9bff`.
- `asterforge-production-final`: `74694135e591d4f365339b7a0347a592fc1f9ff6`.

Se compararon los cinco árboles completos. Las tres ramas funcional/AAA/producción son avances lineales de main; `design-preview` está divergida y contiene una SPA independiente en `forge/web`. No se eliminó ni se movió ninguna rama.

### Recuperación

Se creó `recovery/pre-cleanup-2026-12-26` y se volvió a consultar su referencia. SHA verificado: `507f62dedd116610853e29292ba43bb6a1182573`, idéntico al `main` auditado. No había etiquetas Git previas. La integración GitHub disponible no expone creación de etiquetas, por lo que la recuperación comprobada es una rama y no una etiqueta.

### Hallazgos principales

- `main` conserva la base OpenHands/Canvas en `src/routes`, `src/api`, `src/components`, `src/root.tsx`, además de una SPA AsterForge cuya entrada es `src/main.tsx` y `src/App.tsx`.
- Conviven `vite.config.js` y `vite.config.ts`; la primera configuración es la SPA AsterForge y la segunda configura React Router/Canvas.
- `asterforge-production-final` es la rama AsterForge más completa inspeccionada: tiene las ocho secciones requeridas, pero su nuevo Core utiliza SQLite en `~/.asterforge/core.sqlite`.
- `forge/private/api.ts` utiliza PostgreSQL con un esquema reducido distinto; la documentación registra además un servicio de evidencia Neon separado. No se conectó ni modificó Neon.
- El adaptador OpenHands del nuevo Core está limitado a texto y configura `tools: []`; no reemplaza todas las capacidades upstream.
- QuickJS existe; el uso real de Docker y la extensión Phantom no se consideran verificados por la documentación de la rama.
- `main` rastrea `dist/`; la rama de producción lo elimina. La raíz de `main` y la rama de producción no contienen `render.yaml` ni `Dockerfile` en la raíz.
- La rama `design-preview` contiene `forge/web/.env.production` con dos variables de origen `VITE_*`; no son secretos de servidor. Esto no sustituye un escaneo completo del historial.
- Se revisaron manifiestos y configuraciones de raíz, API privada y runtime aislado. No se ha reejecutado `npm audit` ni auditoría Python.

### Acciones realizadas en esta revisión

- Verificación de permisos de administración/escritura del repositorio.
- Inventario de ramas, SHA y árboles recursivos; comparación entre variantes.
- Creación y verificación de la rama de recuperación.
- Creación de la rama `phase1/architecture-audit-2026-12-26`.
- Documentación de la arquitectura observada en `docs/arquitectura.md`.
- Documentación del mapeo de migración propuesto en `docs/migracion.md`.

### Pruebas ejecutadas en esta revisión

- Consulta de metadatos/ramas y árboles GitHub: **correcta**.
- Lectura de archivos de arquitectura/manifiestos y comparación de referencias: **correcta**.
- Verificación de recuperación por coincidencia exacta de SHA: **correcta**.
- Instalación desde clon limpio, build, typecheck, suites unitarias, backend, rutas, streaming, Neon, Docker y Phantom: **no ejecutadas** desde esta sesión. El conector permite leer/escribir GitHub pero no ejecutar comandos del proyecto en un runner local; no se utilizaron GitHub Actions.
- Escaneo integral de secretos y auditoría actual de vulnerabilidades: **pendientes**. Los recuentos en documentación anterior se consideran históricos y no como resultados nuevos.

### Estado de la fase

**NO COMPLETADA. No integrar en main todavía.** No se ha modificado el código de la aplicación ni la base de datos. El bloqueo principal es decidir y validar la migración del Core SQLite al contrato PostgreSQL/Neon sin mezclar esquemas, además de unificar el frontend sin perder Canvas. Las verificaciones de instalación, build y tests deben ejecutarse sobre el candidato antes de integrar.
