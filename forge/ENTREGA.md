# AsterForge · Guía de revisión

Rama design-preview del fork coki101/AsterForge. [Web de revisión](https://asterforge-design-preview.onrender.com/) · [salud de la API](https://asterforge-evidence-api.onrender.com/health) · [comparación con main](https://github.com/coki101/AsterForge/compare/main...design-preview). No promover automáticamente.

## Uso

1. Elige Research a project, Review a code change o la plantilla de Solana. Personaliza la misión y selecciona el formato. Usa como objetivo un repositorio público (octocat/Hello-World), el enlace de un commit público con SHA completo o una dirección pública de Solana. Autoriza la lectura correspondiente. No introduzcas secretos.
2. Pulsa Sign in to run y crea una cuenta con una contraseña única. No hay recuperación de contraseña. El borrador sin sesión puede permanecer en el dispositivo. Guarda la versión privada y pulsa Review & run. La lectura consulta el objetivo. Cancel interrumpe trabajos activos. En Runs puedes revisar eventos, fuentes y el informe. Para volver desde otro navegador inicia sesión y abre Runs.
3. Para interpretar los resultados con la misión personalizada instala el [asistente local](companion/README.md). En el informe pulsa Analyze with local OpenHands. Se envían al equipo la misión, el tono, el formato, la especialidad y hasta 600 caracteres de evidencia pública. No se envían credenciales, el diff completo ni la memoria de otros agentes. Revisa las afirmaciones y contrasta las fuentes. Stop analysis cancela la petición. Download report incluye el último análisis visible. Save private analysis lo guarda únicamente si lo confirmas. Una nueva generación puede sustituir la anterior al guardarla.
4. Preview sharing enseña los campos de la vista depurada. Confirma para publicar o usa Revoke link para retirarla. La vista pública es JSON estático bajo un identificador revocable. Los eventos son lotes SSE privados y requieren sesión de propietario en cada petición. La revocación no puede retirar copias ya descargadas.
5. Phantom es opcional, solo lectura. CA y X se habilitan desde web/config.ts con valores verificados. El acceso BUY-IN requiere confirmación reciente del mint en Mainnet. La prueba de wallet usa un doble, sin compras. Para repetir con extensión, rechaza Connect Phantom, vuelve a conectar, cambia de cuenta y desconecta. No firmes transacciones.

## Instalación reproducible

Usa Node 24, npm 11, Python 3 y PostgreSQL local desechable. Desde la raíz en Bash usa una base vacía llamada forge_test con permisos de creación de esquema. Adapta DATABASE_URL en el entorno si el usuario local exige contraseña. El ejemplo supone autenticación local ya configurada.

```sh
HUSKY=0 npm ci --no-audit --no-fund
set -a
. ./forge/example.env
set +a
node_modules/.bin/playwright install chromium
sh forge/validate.sh
LIVE_EVIDENCE=1 node --test forge/private/service.test.mjs
npm run build
npm run build:lib
npm run lint
npm test -- --maxWorkers=2
```

Para iniciar, conserva las mismas variables en cada terminal. Ejecuta los tres comandos de servidor y pruebas en consolas separadas tras compilar.

```sh
sh forge/build.sh
node forge/private/service.mjs
python3 -m http.server 4411 -b 127.0.0.1 -d forge/web/dist
node forge/journey.cjs http://127.0.0.1:4411/
LIVE_LOCAL=1 node forge/journey.cjs http://127.0.0.1:4411/
node forge/visual.cjs http://127.0.0.1:4411/ ../capturas
```

CHROME puede apuntar al ejecutable de Chromium. journey crea cuentas temporales y solicita su eliminación al terminar. SPECIALTY=0, 1 o 2 selecciona una sola especialidad. En local corta la respuesta inicial tras el alta real del trabajo y comprueba la recuperación sin duplicados. Para la revisión HTTPS sustituye la URL y deja SITE_ORIGIN del asistente con el valor de revisión. Si se usa otra máquina, ejecuta el asistente en el equipo del navegador.

## Operación y reversión

- El sitio estático compila con HUSKY=0 npm ci --no-audit --no-fund && sh forge/build.sh y publica forge/web/dist. VITE_API_ORIGIN controla el origen de API y la CSP al compilar. VITE_SITE_ORIGIN fija la URL canónica. La configuración pública predeterminada está en web/.env.production. La marca y los SVG editables se mantienen en web/config.ts y web/*.svg. No subir capturas ni archivos privados.
- API con Node 24, npm ci --prefix forge/private --ignore-scripts y node forge/private/service.mjs. Configurar DATABASE_URL directa con TLS fuera de local, SITE_ORIGIN exacto sin barra final y PORT del alojamiento. RENDER_GIT_COMMIT identifica la revisión. /health consulta la tabla y devuelve 503 ante pérdida de base. Los campos model y sandbox describen exclusivamente el servidor. La cola vive con la API, admite dos tareas en paralelo y recupera trabajos interrumpidos marcándolos fallidos. Los horarios pueden retrasarse con la suspensión del plan gratuito. Las cuotas en memoria se reinician con el proceso.
- El arranque aplica private/002.sql y 003.sql de forma idempotente. 001.sql pertenece al prototipo anterior, no al servicio de revisión. La migración nueva añade una columna opcional. No requiere Docker anidado. QuickJS WebAssembly solo ejecuta JavaScript aislado en el navegador. La ejecución de proyectos externos está bloqueada.
- Antes de una promoción usa un destino privado cifrado y credenciales por PGSERVICE. Ejecuta umask 077 y pg_dump --format=custom --schema=studio --file=studio.dump con el servicio de origen seleccionado. Comprueba pg_restore --list studio.dump y ensaya PGSERVICE=restore_test pg_restore --no-owner --exit-on-error --single-transaction --dbname=forge_restore studio.dump en una base vacía aislada. Verifica recuentos, inicio de sesión e historial. No guardar volcados en Git. No se ha restaurado la base remota.
- Para revertir, despliega el commit anterior de ambos servicios desde su historial de Render y verifica /health y una sesión. Conserva la columna adicional, compatible con el código anterior. Si hay corrupción, restaura en otra base, revisa diferencias y conmuta DATABASE_URL únicamente tras aprobación. No sobrescribas datos recientes.
- Dominio futuro solo con nombre y autorización. Confirmar destino estable separado de la revisión. Exportar registros actuales, añadir dominio en Render y aplicar exclusivamente los valores DNS que muestre. Conservar MX, TXT y otros servicios. Validar DNS, TLS, redirección raíz/www, canónica, CSP, SITE_ORIGIN, asistente local y rutas directas. Hoy se usa Bearer en memoria, sin cookies de sesión, callbacks OAuth ni firma de Phantom. Revisarlos si se incorporan. Para volver atrás, restaurar orígenes, URL y registros anteriores y retirar únicamente el dominio añadido.

## Comprobaciones de conexión y compra sin transacciones

Abre [la comprobación de Phantom](https://asterforge-design-preview.onrender.com/#phantom-check) en el navegador que tenga la extensión de Phantom. Si el sitio ya está autorizado, desconéctalo desde la wallet antes de comenzar. Usa una cuenta de prueba. Pulsa Connect Phantom y rechaza el primer aviso. Vuelve a pulsar y permite la conexión de lectura. Cambia a otra cuenta autorizada en la extensión. Por último pulsa Disconnect Phantom. La guía registra los cuatro eventos de esa pestaña y se reinicia al salir de la vista. No pide una firma ni una frase de recuperación. Si no detecta la extensión, comprueba los permisos del sitio. El indicador recoge eventos del proveedor del navegador y no acredita la propiedad de una dirección.

Para verificar la ruta de CA, ejecuta desde la raíz con las dependencias de la guía instaladas, una base local desechable y los puertos 4181 y 4411 libres:

```sh
set -a
. ./forge/example.env
set +a
node forge/mint-live.mjs
```

La prueba usa una configuración temporal en memoria. Comprueba ausencia de mint, formato inválido y un mint conocido de Solana Mainnet (SOL envuelto). El navegador consulta la API, verifica el valor copiado al portapapeles y el enlace exacto de BUY-IN sin abrirlo. El mint de esta prueba nunca identifica al proyecto. Para publicar el token se requiere la dirección oficial completa del propietario. Modificar solo links.mint en forge/web/config.ts y volver a desplegar ambos servicios desde la misma revisión. Confirmar que /mint devuelve esa dirección, que se copia completa y que la página de destino corresponde al proyecto. La existencia de una cuenta mint inicializada en Mainnet no implica que exista mercado en Pump.fun.

## Validación si GitHub Actions no puede arrancar

La compilación del sitio en Render ejecuta pruebas de contrato, wallet, aislamiento, utilidades de sincronización del SDK y el caso de instalación del proveedor de Canvas. Un fallo detiene la compilación. La matriz completa requiere ejecutar además validate.sh y npm test. Los tests de integración simulada de Canvas con MSW deben interceptar la red en el proceso de pruebas, sin reenviar solicitudes de prueba a un proxy externo. El estado del flujo de GitHub se consulta por separado. Tras desbloquear la cuenta, relanzar el trabajo fallido desde Actions.

## Portada y nueva identidad

En la portada, Create Agent abre un borrador nuevo. Launch App conserva el editor activo. Agents lleva al catálogo en la portada y a los agentes guardados dentro del estudio. Missions permite elegir entre las seis plantillas. El botón de X ofrece compartir mientras no haya perfil oficial. Para Phantom móvil se ofrece abrir la raíz HTTPS en el navegador de Phantom. No se añaden parámetros de la sesión a ese enlace.

El paquete independiente forge/web fija Three.js y las tres fuentes latinas de Fontsource. No necesita React Three Fiber ni un segundo árbol de estado. build.sh instala el lock antes de compilar. Para desarrollo, tras instalar las dependencias de la raíz y de forge/isolate, ejecutar:

```sh
npm ci --prefix forge/web --ignore-scripts
node_modules/.bin/vite forge/web --host 127.0.0.1 --port 4411
```

Para la validación completa usar primero la instalación y las variables de la sección anterior. Con el servidor de archivos de la compilación en 4411 y CHROME configurado si procede, ejecutar desde la raíz:

```sh
node forge/home.mjs http://127.0.0.1:4411/ ../capturas-core
node forge/identity.cjs
node forge/logo.mjs
node_modules/.bin/oxlint forge/web/*.js forge/*.mjs
```

El primer comando mide renderizado por software en Chromium y escribe capturas. Los otros dos exportadores generan SVG, monocromos y PNG transparentes en identity. El generador 3D usa temporalmente el puerto 4493 en localhost. No publicar los directorios generados.

- web/config.ts centraliza marca, orígenes, nombre de token, ticker, mint, prefijo de compra y X. Verificar los valores antes de publicar y desplegar ambos servicios juntos si cambia el mint.
- web/system.css define fuentes, color, escala, cabecera y tarjetas. theme.css mantiene la estructura del editor. components.js y navigation.js contienen la portada y la navegación. El panel siguiente puede reutilizar la configuración, iconos, límites y estado de studio.js sin duplicar la persistencia.
- web/core.js construye placas, chips, luces, halos, pistas, nodos y órbitas. Las reflexiones se generan localmente. motion.js carga el motor bajo demanda, libera recursos al salir de vista y respeta movimiento reducido. fallback.js dibuja la alternativa vectorial. models.js usa un solo contexto temporal para las tres miniaturas. El HTML autónomo utiliza los dibujos SVG para funcionar sin red.
- El núcleo es ilustrativo. Solo una comprobación privada activa observada en Runs puede cambiar la etiqueta a CHECK tras confirmar el estado con la API. Al perder la sesión o no poder verificarlo vuelve a la presentación decorativa. Las animaciones no prueban ejecución.
- Mantener la validación en Render con sh forge/build.sh y el recorrido completo en local. En caso de fallo volver a la revisión anterior 131af34 en ambos servicios. Esta entrega no requiere migración de base de datos.

## Generación en servidor y JavaScript remoto

En Studio inicia sesión y confirma Generate on server para enviar únicamente misión, especialidad y formato. En Runs usa Analyze on server tras una comprobación finalizada. El servidor utiliza la versión privada y un extracto de hasta 480 caracteres, sin el diff. Verifica la respuesta antes de elegir Save private analysis. Las vistas públicas no incluyen análisis. Run on server envía el código tras confirmación. Run isolated sigue en el navegador. OpenHands con Qwen sigue disponible sin cambios en el equipo local.

La API de revisión usa Node 24, Linux x64 y CPU. La instalación con npm ci --prefix forge/private --ignore-scripts omite binarios gráficos. En otras plataformas se puede instalar con --os=linux --cpu=x64 para usar la API sin el modelo nativo. FORGE_HOSTED_MODEL=1 activa la inferencia (predeterminado en Render), 0 la desactiva. No se necesitan credenciales de inferencia. Al iniciar se descarga el archivo de [SmolLM2 135M Instruct](https://huggingface.co/bartowski/SmolLM2-135M-Instruct-GGUF) fijado por versión y SHA-256 en hosted.mjs. FORGE_GGUF admite una copia local idéntica. La descarga de 138 MB se repite al reiniciar. /health distingue modelState, model y sandbox. Esperar ready en modelState antes de generar.

Para reproducir, arrancar la API con FORGE_HOSTED_MODEL=1 node forge/private/service.mjs y servir la compilación como se indica arriba. Ejecutar LIVE_HOSTED=1 SPECIALTY=0 node forge/journey.cjs http://127.0.0.1:4411/ en otra consola. Para medir el equipo abrir [diagnóstico de la portada](https://asterforge-design-preview.onrender.com/?performance=1) con animación habilitada. El contador mide fotogramas enviados a WebGL, no la frecuencia física del monitor.

Límites de revisión por minuto y cuenta: 4 generaciones de hasta 96 tokens, 10 pruebas JS de hasta 8192 bytes. Una sola tarea de cómputo a la vez. Código en QuickJS con 12 MiB, interrupción a 1,4 segundos y terminación del subproceso a 5,5 segundos. No hay acceso de la VM a Node, sistema de archivos ni red. No usar para secretos, instalación de paquetes ni comandos de sistema. Para revertir, desplegar 08d863b en ambos servicios.

## Command Center · segunda fase

Desde Launch App o `/#command`, entra en Sign in or register. El catálogo también se abre sin cuenta en `/#command/library`. Elige una ficha disponible y Create Agent. Para probar Researcher usa octocat/Hello-World, selecciona GitHub, confirma la lectura y revisa el objetivo. Guardar no ejecuta la misión. Save draft crea una versión privada inactiva que se recupera con Resume draft. My Agents permite abrir el editor anterior, versionar, duplicar como copia archivada, descargar la configuración, lanzar Run y revisar el historial. Editar o guardar un borrador de una instancia existente pausa su programación. Restore version genera otra versión. Delete retira la instancia y su horario, y conserva las versiones que sustentan el historial. Para eliminar todos los datos usa Settings → Account & deletion.

El panel usa React con carga diferida en un árbol de estilos aislado. Reutiliza el cliente de Studio, la sesión en memoria, los componentes de informe, los eventos SSE por cursor y las geometrías de Three.js. El catálogo no mantiene contextos de renderizado en bucle. ASTER CORE muestra nodos hasta su capacidad gráfica y cambia a azul con trabajo activo. Las cifras de cabecera son los totales exactos, incluidos borradores y archivados salvo las instancias retiradas. Los movimientos de fondo son decorativos. El panel actualiza las consultas visibles cada 45 segundos, cada 6 con trabajo activo. Los avisos se producen a partir de la migración. No se inventan eventos históricos. Ctrl+K o Cmd+K abre la búsqueda. La lista muestra 24 resultados por página. Se pueden consultar informes y fuentes, pero no se indexa el contenido de los archivos diff. El intervalo se introduce en la zona del navegador y se transmite en milisegundos UTC. Las barras agrupan por fecha de creación en doce intervalos iguales. La duración usa inicio efectivo y evento terminal. Una cancelación antes del arranque no tiene duración de ejecución.

### Contratos privados

La API exige el origen configurado y Authorization Bearer. La sesión dura ocho horas como máximo. Al cerrar el navegador hay que autenticarse de nuevo. No se guarda ningún token en almacenamiento persistente. Las escrituras reciben objetos JSON, máximo 16 KiB. Las consultas de búsqueda usan POST para no registrar el texto en URLs. Cada operación deriva el propietario de la sesión. Se aplica el cupo de 180 solicitudes por minuto y cuenta con sublímite de 90 para Command. Los límites de proceso se reinician al reiniciar la API. 401 exige renovar sesión, 409 indica conflicto y 429 requiere esperar un minuto.

| Ruta | Datos y respuesta |
|---|---|
| GET /command | Perfil, preferencias, contadores, estado de trabajadores y seis eventos recientes |
| POST /command/agents | agent opcional y page. Últimas versiones, creación, último uso, completadas y próxima programación |
| POST /command/versions | agent y page. Configuraciones anteriores de la instancia |
| POST /command/validate | Configuración de /agents. Verifica permisos, especialidad y formato de destino sin ejecutar |
| POST /command/delete | agent y version. Retirada lógica y cancelación del horario en una sentencia. Rechaza trabajo activo |
| POST /command/search | q hasta 120 caracteres, kind vacío o Agents, Missions, Active, Reports, Sources. agent opcional para historial y page |
| POST /command/activity | start y end en ms, intervalo semiabierto de hasta 366 días. Devuelve bucket, status, n y seconds |
| POST /command/services | Objeto vacío. GitHub rate_limit y Solana getHealth, caché compartida de tres minutos, espera máxima de 4,2 s por proveedor. Compara los estados con la última consulta del usuario y registra cambios. Disponibilidad del modelo y de QuickJS según la API |
| POST /command/inbox | category opcional y page. Novedades privadas en orden descendente |
| POST /command/read | seq decimal como cadena o all |
| POST /command/preferences | compact booleano, muted como lista de categorías excluidas del contador |

page empieza en cero. Las colecciones paginadas devuelven hasta 25 filas para detectar la página siguiente. El catálogo se distribuye con el frontend. El servidor aplica la lista permitida de especialidades del contrato. Las plantillas futuras no tienen motor ni permiso para ejecutarse. Se mantienen /agents, /plans, /runs y sus subrutas. El editor visual de nodos, los documentos subidos y la coordinación automática quedan para desarrollo posterior. La automatización actual es diaria. El agente completo de OpenHands y Qwen siguen siendo locales. La generación opcional del servidor usa SmolLM2. La conexión Phantom solo afecta al navegador.

### Migración y recuperación

El arranque aplica 002, 003 y ahora private/004.sql en PostgreSQL. 004 utiliza una transacción con bloqueo asesor y añade preferences, retired, inbox, índices y triggers. No se reescriben los informes existentes. Los eventos solo incluyen categorías, etiquetas predefinidas y referencias internas. Para un entorno nuevo usar Node 24, npm ci en la raíz y los comandos de operación anteriores. La revisión no requiere otro proceso de colas.

Antes de cambios en datos conservar un respaldo privado con pg_dump --format=custom --schema=studio --file=studio.dump usando PGHOST, PGDATABASE, PGUSER, PGSSLMODE y un archivo de contraseñas protegido. Ensayar pg_restore --no-owner --exit-on-error --dbname=base_aislada studio.dump en una base vacía. Para revertir la interfaz volver a c0a7940 en el sitio estático. Mantener la API compatible con 004 para que no reaparezcan retirados. Para revertir también el esquema, detener escrituras y trabajadores, restaurar la copia previa en una base separada, conciliar nuevas misiones y retiradas, comprobar aislamiento e historial y solo entonces cambiar DATABASE_URL y volver a c0a7940 en la API. Nunca borrar las tablas directamente en la base activa.

### Pruebas reproducibles

Usar PostgreSQL local desechable y el entorno de ejemplo de esta guía. Con SITE_ORIGIN y VITE_SITE_ORIGIN en http://127.0.0.1:4411 y VITE_API_ORIGIN en http://127.0.0.1:4181 ejecutar sh forge/validate.sh. Para lecturas públicas reales ejecutar LIVE_EVIDENCE=1 node --test --test-concurrency=1 forge/private/*.test.*. Con la API y el sitio compilado servidos en esos puertos, ejecutar node forge/command.cjs http://127.0.0.1:4411/ /tmp/command-qa. Definir CHROME si el navegador no está en la ruta habitual de Playwright. El recorrido crea y elimina una cuenta de prueba, consulta GitHub y guarda capturas fuera del repositorio. Verificar la línea Mission completed true antes de dar por válida la misión. El mismo recorrido acepta el origen HTTPS de revisión. No hacerlo contra otros entornos.
