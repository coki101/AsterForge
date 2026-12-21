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

## 04 · Validación integrada y revisión del 21 de diciembre de 2026

Base del fork 307c27216752909bcd8d6e066a15d80288dc1c16. [Instalación, uso, respaldo y reversión](../forge/ENTREGA.md). La promoción sigue reservada al propietario. No se toca DNS. Los resultados siguientes corresponden al entorno local de validación, no a producción.

| Función | Estado | Prueba | Evidencia | Bloqueo o alcance |
|---|---|---|---|---|
| Compilar y tipar | Correcto | npm run build, build:lib, lint y tsc -p forge | Node 24, tipo de importaciones .ts corregido, lint sin errores | 7 avisos de estilos de Canvas y paquete WASM superior a 500 kB |
| Canvas original | Parcial | npm test -- --maxWorkers=2 y repeticiones por archivo | Fallos de espera en automatizaciones, navegación y configuración. El caso de apertura tras instalar el proveedor falla también sobre la base 307c272 sin cambios | No declarar verde la suite global. Reproducir con node_modules/.bin/vitest run __tests__/components/automations/recommended-automations.test.tsx -t 'opens the setup page once the provider' |
| Tres especialidades | Correcto local | journey.cjs, una sesión nueva por especialidad | Plantilla, cambio de objetivo, alta, guardado, doble clic, eventos, informe, análisis guardado y descarga, nueva sesión e historial. Borradas las cuentas | Solo lectura de datos públicos. Comprobar manualmente exactitud de la respuesta generada |
| OpenHands | Correcto local | LIVE_LOCAL=1 con SPECIALTY=0, 1 y 2 | SDK 1.73.1 y Qwen2.5 3B Instruct Q4_K_M real mediante llama.cpp local y adaptador compatible con /v1 en 11449 | Sin GPU ni servicio de modelo en Render. Para repetir con Ollama usar el asistente de Windows. Sin autorización de ejecución de shell |
| Datos externos | Correcto local | LIVE_EVIDENCE=1 y service.test.mjs | GitHub 3 fuentes de proyecto, 2 de cambio y Solana Mainnet 1 fuente | Disponibilidad y cuotas externas |
| Aislamiento y cuota | Correcto local | recovery.test.mjs y journey.cjs | Reinicio de API sobre PostgreSQL desechable, dos usuarios, 404 cruzado, cancelación, horario duplicado, diez trabajos y 429. Corte de la primera respuesta tras aceptar el POST, una fila por misión | El límite de un minuto vive en un único proceso. Sin prueba de suspensión prolongada |
| Publicación | Correcto local | service.test.mjs | Nota privada fuera del JSON público, acceso revocado 404. Eventos privados por cursor, sin acceso de otro propietario | No existe canal público de eventos abierto que interrumpir |
| Fallo de proveedor | Aislado | failure.test.mjs | HTTP 503 inducido sin filtrar el cuerpo de error | Doble, no caída de proveedor real |
| Phantom y CA | Aislado | wallet.test.mjs | Ausencia, rechazo, cuenta distinta, desconexión, dirección ausente, inválida, válida, copia exacta y destino pump.fun | Sin extensión real ni CA oficial en este entorno. No se hicieron compras |
| JavaScript | Correcto local | runtime.test.mjs y lab-check.cjs | Aislamiento, límite de memoria y tiempo, bucle infinito en Chromium a 390 y 1440 | QuickJS sin red, wallet, archivos ni instalación de paquetes |
| Visual | Revisado | visual.cjs y check.cjs | 11 secciones y 360×800, 390×844, 768×1024, 1440×900, 3840×2160 sin desbordamiento horizontal en la prueba local. Además 320 px en navegación | Comparación de composición, no equivalencia píxel a píxel |
| CI y publicación | Configuradas para revisión | validate.sh, build.sh y flujo de revisión | Compilación, contrato, migración, salud con consulta SQL y pruebas de navegador | Consultar la ejecución de GitHub Actions y el SHA de Render antes de promover. Sin restauración de datos reales |

### Comparación visual

Se conservan el fondo oscuro, los paneles claros y el acento menta propio de la marca. En la portada de 1891 px el margen es 78 px, panel en x894 y título a tres líneas frente a las cuatro del original. El editor es interactivo. Las plantillas, circuito y seis usos mantienen margen 78–79 px y dos líneas de título. La sección de herramientas muestra los nueve controles reales en una fila. El selector corresponde a las tres especialidades. La segunda superficie clara usa una estructura de informe en lugar de atribuir testimonios ajenos. Se ajustaron alineación de ese panel, altura de las tres columnas y cierre. El cubo, las preguntas desplegables y el pie mantienen su composición. No se incorporan marcas de clientes, cifras de terceros, widget de chat, capturas ni marcas de agua. Las capturas propias y métricas se entregan fuera del repositorio.

### Fallos corregidos

La repetición de una solicitud ya no consume otra plaza de la cuota en la misma ventana. El análisis se calcula a petición, permanece en la pestaña y solo se guarda tras confirmar. La columna de análisis es privada. Se corrigió la visibilidad prematura del botón de guardado y la reactivación de controles por el manejador global. La comprobación de salud falla con 503 si la base no está lista. El esquema inicial serializa sus migraciones mediante bloqueo transaccional y el cierre espera al trabajador antes de cerrar PostgreSQL. Se separan las pruebas de integración que comparten cola.

En la regresión general Vitest intentaba cargar pruebas de node:test de Forge en jsdom. Se separó ese directorio en la configuración de Canvas. validate.sh ejecuta su conjunto propio con PostgreSQL. Se comprobó de nuevo el arranque en paralelo tras corregir el bloqueo y las cuatro pruebas de API pasaron. Las lecturas externas se ejecutaron también en serie para no compartir trabajos entre procesos de prueba.

## 04 · Seguimiento de Canvas, Phantom, CA e integración continua

Revisión de design-preview sobre c1a4be9. Se mantiene main. [Guía de comprobación](../forge/ENTREGA.md).

| Función | Estado | Prueba y evidencia | Dependencia |
|---|---|---|---|
| Regresión de automatizaciones | Corregida | 521 de 521 casos en los 17 archivos afectados. El caso de alta del proveedor comprueba la llamada de guardado de credencial y la navegación final, con un doble de SecretsService.createSecret exclusivo de la prueba | Ejecutar Vitest con las peticiones de MSW aisladas del proxy externo |
| Inicialización del SDK | Corregida | La primera ejecución general dio 13.046 casos correctos y 24 errores de proceso porque importar el comprobador ejecutaba su CLI. Se añadió guarda de entrada y se repitieron sus 24 pruebas. Importar el módulo y ejecutar el CLI con --help se probaron por separado | Mantener la comprobación de versiones en ejecución directa |
| CA | Prueba local con proveedor real | forge/mint-live.mjs pasó con dirección vacía, inválida y mint público de SOL envuelto. Chromium consultó la API local con Solana Mainnet, copió exactamente el valor y verificó BUY-IN sin abrir la URL | Falta la dirección oficial del proyecto para activar la compra |
| Phantom | Parcial | Guía de cuatro eventos probada con doble. Se comprobó sin extensión en Chromium a 390 y 1440 px. Chrome for Testing no pudo arrancar con perfil de extensión por la restricción de sockets del entorno. Chromium sin interfaz no registró el trabajador de la extensión | Completar #phantom-check con Phantom instalado y cuentas del titular. Sin firmas |
| GitHub Actions | Bloqueo externo | [Reintento de la ejecución](https://github.com/coki101/AsterForge/actions/runs/50730960169/attempts/2) detenido por facturación antes del primer paso. La compilación de Render incorpora comprobaciones de Canvas, wallet, contratos y aislamiento | Resolver el estado de la cuenta en GitHub. No se modificó la facturación |
| Validación de Forge | Correcta localmente | sh forge/validate.sh pasó con PostgreSQL desechable y Chromium. Tipos y ESLint del caso modificado pasaron | La base y el CA de las pruebas nunca se publican |

### Cierre de la regresión sin Actions

La segunda ejecución completa de Canvas con `npm test -- --maxWorkers=4` terminó con código 0, 951 archivos aprobados y uno omitido. Pasaron 13.046 pruebas, se omitieron 4 y quedaron 7 TODO. No se repitieron los errores de proceso. La web y la API de revisión desplegaron 981a3f3. Chromium comprobó la guía sin extensión y el CA ausente a 390 y 1440 px sobre HTTPS. Falta validar con Phantom instalado y el mint oficial.

La revisión automática queda en Render mediante `sh forge/build.sh`. Se retira el disparador de push del flujo de AsterForge. No se requiere iniciar Actions ni cambiar la facturación. Para repetir la validación completa en local, seguir ENTREGA.md y ejecutar también la suite de Canvas indicada arriba.

## 05 · Portada y sistema visual · 21 de diciembre de 2026

Rama design-preview sobre 131af34. La referencia de OpenHands se conserva como guía de densidad y estructura de secciones. El nuevo encargo reemplaza la paleta amarilla, el titular anterior y el editor a la derecha por el diseño 45/55 con ASTER CORE. El editor rápido permanece debajo de la portada. Las tarjetas, permisos, fuentes, plantillas, integración de cuentas y rutas siguen disponibles. Sin cambios de contrato, esquema, servidor, DNS ni producción.

| Área | Resultado local | Prueba y límite |
|---|---|---|
| Compilación | Correcta | npm run build, npm run build:lib, sh forge/validate.sh, tsc -p forge. Lint de Canvas con 7 avisos y 0 errores. Oxlint de módulos de Forge sin errores |
| Regresión | Correcta | npm test -- --maxWorkers=4 con MSW aislado del proxy. 13.046 aprobadas, 4 omitidas y 7 TODO. Se acotó el enlace Agents de la prueba al menú del editor |
| API y sesiones | Correctas | PostgreSQL desechable local, cuatro pruebas privadas. journey.cjs completó las tres especialidades con lecturas públicas, registro, reintento sin duplicado, descarga, nuevo contexto, acceso al historial y borrado. Sin modelo local en este recorrido |
| Visual | Correcta en Chromium | home.mjs comprobó 320×568, 390×844, 768×1024, 1440×900, 1891×1080, 2560×1440 y 3840×2160, sin desbordamiento horizontal. En 320 se permite desplazamiento vertical. visual.cjs recorrió las once dimensiones de referencia y cinco adicionales |
| 3D | Funcional, pendiente GPU física | En SwiftShader a 1440×900 se observaron unos 7,4 fotogramas/s durante las seis primeras muestras, búfer 819×644, carga local 150 ms y 1,55 MB de recursos decodificados. WebGL desactivado mostró el dibujo alternativo. No se midió VRAM real. Confirmar fluidez en equipos físicos |
| Accesibilidad | Sin infracciones automáticas en las vistas evaluadas | axe-core sobre portada, estudio y archivo autónomo con movimiento reducido tras corregir encabezados y regiones. Prueba de teclado y cierre del menú. Pendiente lector de pantalla físico |
| Web3 | Parcial | mint-live.mjs con RPC real y SOL envuelto temporal. Ausente e inválido bloqueados, copia y enlace exactos. Sin compra. Rechazo, cambio de cuenta y desconexión probados con doble. Sin extensión real, app móvil, CA, ticker ni cuenta X oficiales |
| Dependencias | Revisadas | npm audit sin avisos en forge/web, private e isolate. En el árbol de producción de Canvas hay dos altos (dompurify y zod) y dos moderados (moment y monaco-editor). Requieren actualización independiente del fork. No se aplicaron cambios forzados |

Las capturas y exportaciones se entregan aparte. Los resultados locales no certifican el modelo alojado ni una sesión real de Phantom. Véase [guía técnica](../forge/ENTREGA.md).

## 06 · Rendimiento, dependencias e inferencia en servidor · 21 de diciembre de 2026

Trabajo en design-preview sobre 08d863b. Sin cambios en main, DNS ni esquema. Se reutilizan la API y la web de revisión. No se usa Actions.

- WebGL. El ajuste reduce subdivisiones en equipos con renderizado por software, desactiva el multisampling y adapta el búfer. Con Chromium y SwiftShader en la misma máquina, 1440 × 900, tras 15 fotogramas de calentamiento y 8 segundos por muestra, se observaron 14,3 FPS antes (532 × 418 internos) y 20,4 después (450 × 354). Son mediciones puntuales a distinta resolución interna. La mejora sacrifica algo de nitidez. No hay dispositivo físico accesible. Añadir ?performance=1 muestra el ritmo de renderizado, búfer y llamadas sin transmitirlos al servidor.
- Canvas. Se conservaron Monaco 0.58.0 y sus funciones. DOMPurify 3.5.1, Moment 2.31.0 y Zod 4.6.7 dejaron a cero los cuatro avisos de producción. npm ci, npm run build, npm run build:lib, lint (7 advertencias) y 13.046 casos de Canvas correctos, 4 omitidos y 7 TODO. Posteriormente se actualizaron dependencias de desarrollo compatibles, entre ellas cross-spawn 7.1.2. La auditoría completa aún informa 18 avisos moderados y uno alto (tar en herramientas de desarrollo). No se forzaron cambios de versión mayor de Electron ni Stryker. Sin avisos en los tres paquetes de Forge.
- Servidor. SmolLM2 135M Instruct Q6_K en CPU para borradores breves y análisis privados bajo demanda. Estimación local de memoria máxima del proceso generador de 276 MiB. Es un modelo pequeño con errores y respuestas que pueden truncarse. No reemplaza las comprobaciones de evidencia. OpenHands SDK + Qwen 3B se mantiene como opción local independiente. No se ha alojado el agente completo OpenHands.
- QuickJS. Proceso nuevo sin variables privadas y VM WASM sin funciones del servidor. Pruebas de aislamiento, límites, reinicio, usuarios distintos y ausencia de sesión. El proceso no es una VM de sistema ni un contenedor para proyectos.
- Validación local. sh forge/validate.sh pasó con PostgreSQL desechable y Chromium. El recorrido LIVE_HOSTED=1 SPECIALTY=0 generó un borrador real, comprobó JavaScript remoto, ejecutó una misión, analizó evidencia, guardó y descargó el resultado y lo recuperó en una sesión nueva. Consultar forge/ENTREGA.md.

## 07 · ASTER COMMAND CENTER · 21 de diciembre de 2026

Rama design-preview, base c0a7940. Acceso por Launch App o #command. Conserva HOME, Studio, versiones, motor de evidencias, análisis opcional, QuickJS, Phantom y horarios existentes. La guía de rutas, migración, respaldo, reversión y pruebas está en [ENTREGA](../forge/ENTREGA.md#command-center--segunda-fase).

| Función | Comprobación local | Alcance |
|---|---|---|
| Compilación y regresión | npm run build, build:lib, lint, npm test -- --maxWorkers=4 | 13.046 casos de Canvas correctos, 4 omitidos, 7 TODO y 7 avisos de lint. TypeScript y sh forge/validate.sh correctos |
| API y migración | PostgreSQL desechable y arranque repetido con 004. Seis pruebas privadas correctas con LIVE_EVIDENCE=1 | Registro, sesión caducada y revocada, eliminación, usuarios distintos, lecturas privadas, avisos, actividad, reintento, acceso a historial tras retirar el agente y pruebas aisladas de fallo y límites |
| Proveedores | Researcher obtuvo tres fuentes, Developer dos con diff y Solana Analyst una en Mainnet | Prueba del backend local con proveedores públicos. Sin compras ni firma |
| Navegador | forge/command.cjs en Chromium, cuenta temporal, misión real con GitHub | Alta, panel, biblioteca, seis geometrías, asistente, edición, búsqueda, copia, archivo, restauración, retirada, marcar avisos, borrador, menú y vuelta al editor |
| Visual | Overview y Agent Library a 320×568, 390×844, 768×1024, 1440×900, 1891×1080, 2560×1440 y 3840×2160 | Sin exceso de ancho en el área de trabajo. axe-core sin incidencias en esas dos vistas a 1440. HOME sin errores en home.mjs. Sin GPU física ni lector de pantalla físico |
| Rendimiento y seguridad | Módulo Command diferido de unos 86 kB gzip. npm audit --omit=dev en raíz, web, private e isolate sin avisos | No se incluyen las herramientas de desarrollo en ese resultado. No hay prueba de carga multiusuario |
| Pendientes | Sentinel, Strategist y Orchestrator bloqueados. Agent Network sin orquestación automática. Knowledge Base abre fuentes de informes, sin subida de documentos | Sin editor de nodos ni OpenHands completo alojado. Sin restauración de la base remota. La comprobación de Phantom con extensión física sigue pendiente |

La publicación de esta revisión se comprueba después del commit en ambos servicios de Render. No se usa Actions ni se modifica main.
