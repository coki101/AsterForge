# Continuidad de AsterForge

## Consolidación sobre main

Base publicada 90e3d3b. Se integra el trabajo previo de feature/asterforge-design-system con main f947de6. Se conserva recovery/production-90e3d3b en GitHub. Las ramas antiguas quedan como referencias históricas. Se retiran el Studio web duplicado, el servidor de contraseñas y las capturas antiguas. Canvas queda disponible para desarrollo. El frontend comparte origen con la API v1. El directorio muestra configuración, sin atribuir actividad a un agente.

## Estado recuperado en código

Motores de 2–7 por solicitud expresa. No reiniciar su implementación. 4f7af22 añade sesiones nativas, roles por organización y recuperación de texto. 1b21d5c integra perfiles, archivos, dispositivos, modelos Zod, conectores y worker remoto.

- PROMETHEUS integra proyectos, ideas, fuentes, planes multiagente, comunidad y tareas de Studio. La investigación es evidencia preliminar.
- SENTINEL inspecciona autoridades SPL, cuentas mayores, balances, delegados y último commit de un repositorio público.
- NEXUS usa precios, cotizaciones, alertas, estrategia condicional, cartera y síntesis con Sentinel.
- GENESIS calcula asignaciones, prepara pools devnet, lee curvas y administra posiciones DAMM v2 existentes mediante instrucciones sin firmar.
- HELIOS lee recibos y pesos, prepara depósito, retirada y claim en Devnet y distribuye cantidades teóricas por restos mayores.

Continuar desde los controladores de core/engines.ts, core/protocols.ts, core/studio.ts, core/monitor.ts y el panel compartido. Consultar docs/pending.md antes de ampliar o validar. Migraciones 004–009 instaladas en el esquema aster. Configurados en Render la conexión de aplicación, el origen, los secretos y los cinco módulos de herramientas directas. Sin worker activo, Studio, modelos ni operaciones financieras. Completar la conexión de 1/7 antes de ampliar PROMETHEUS en 2/7.

Render ya sigue main con despliegue automático por commit. La API confirmó acceso al esquema aster en 5a90337. Se incorpora almacenamiento en PostgreSQL con la migración 010. Las pruebas funcionales siguen pendientes.

## Ejecución y validación

Se incorporan inferencia CPU local, worker integrado, Studio JavaScript y cotizaciones sin clave. Validación con PostgreSQL desechable local, firma Ed25519 de prueba, carga, descarga y borrado de archivos, organización, perfil, preferencias, asignaciones, ideas, idempotencia, generación de texto y cierre de sesión. Chromium con proveedor Phantom de prueba verificó navegación, sesión y ejecución aislada de 6*7. Las pruebas de QuickJS pasaron. No se ha utilizado una extensión Phantom real ni un servidor Docker remoto.

## Etapa 1 · 2/7

Integración de PROMETHEUS y THE FORGE con cuatro entradas, entrevista recuperable, fuentes, comparador, documentos, hitos, exportación ZIP, comunidad, candidaturas y bandeja de Studio. Migración 011 aplicada en Neon. Se reserva la validación integral para la etapa correspondiente.

La entrevista conserva el campo activo hasta avanzar. El catálogo permite buscar por título y descripción. El comparador puede transferir hasta 20 fuentes entre proyectos del propietario sin sobrescribir las notas de destino.

## Etapa 1 · 3/7

Development Studio abre el proyecto por su UUID y reutiliza la sesión, la cola de ASTER CORE, el chat, SSE y QuickJS. Integra Monaco local, propuestas con revisión, GitHub y publicación de páginas estáticas aisladas. Punto de recuperación fad5778. No se han ejecutado suites.

Studio permite solicitar conjuntos de hasta cinco archivos, editar una selección de Monaco, consultar los diagnósticos del editor y preparar correcciones. Al empezar desde una idea o una entrega nueva, se solicita la primera pantalla al modelo local si está disponible. Las versiones también aparecen en el historial de THE FORGE.

## Ampliación de Studio

La ruta development usa el acceso de AsterForge. Integrados índices AST con Babel, compilación esbuild en navegador, publicación con API PostgreSQL, WebLLM bajo demanda, GitHub App con PKCE y BashClient remoto. Migración 013 aplicada. Validación con base desechable PostgreSQL 17, generación CPU, firma de prueba, recorrido Chromium con compilación y publicación de dos módulos TypeScript y persistencia de visitante. Pasaron 32 pruebas de AsterForge y 2 de QuickJS. Referencia anterior b103533.

## Pi, Linux y aplicaciones con lógica de servidor

Pi sustituye la generación directa para trabajos de Studio del worker. Se mantiene la edición local con WebLLM. En Chromium se comprobó el arranque de Linux v86 y la ejecución de comandos desde Studio usando copias locales de las imágenes verificadas. PostgreSQL de prueba confirmó la publicación del manejador, la persistencia y el retiro. Se añadió el registro por manifiesto de GitHub y el diagnóstico de inferencia local. La migración 014 es aditiva.

## Etapa 1 · 4/7
SENTINEL público reutiliza Solana RPC de ASTER CORE. Persistencia 015 aplicada en Neon. Recuperación previa b08699be.

015 y bloques 1–8 integrados. 2814cfb, 509ac9c, 3e24d2a, 9d576e2, 0bc5eee, 5f4199b, c848391 y 20381f5. Cierre 4/7 con formulario de portada, autoridad Metaplex, seguimiento y conexión a LangGraph. Render agrupa commits pendientes. Validación funcional diferida. Continuar desde docs/nexus-handoff.md.

Las rutas security y report se registran en el shell público de root.tsx para no requerir Agent Server.

SENTINEL 1.1 · Censo RPC por programa, paginación finalizada, FIFO acotado y lectura de LP y Jito con confirmación por firma. Nueva prioridad de alertas críticas y control de cuota por método. Se valida en PostgreSQL desechable y Mainnet de solo lectura.

## 4.5 · Consolidación
Base 3067726. Reglas y contrato 3a6d05a, carga diferida 8f343e2, LP e historial 5e6c6d4, monitor 016 y límites ca49501, correcciones de ASTER CORE y Studio 78fb6e5, procedencia y SOL a84d99c. Estado vigente en optimization.md y pending.md. No se habilita ejecución financiera.

## 5/7 · NEXUS
Base 18435d83. Mercado c38a223, velas 824ad4c, scanner b47fbf2, indicadores 63236b0, flujo 8a36bc0, riesgo 7e23617, señales c41d52a, terminal 56a1456, cartera ee955b3 y replay y competición 94e6eba. Último bloque de alertas, continuidad y recuperación de fuentes en este commit. Migración 017 en Neon. Continuar desde genesis-handoff.md. Consultar nexus.md y pending.md para conocer la cobertura.


## GENESIS 6/7

Base c5eafef. Economía y comunidad 87fca30, interfaz 7516e51 y conciliación 34b411b. Continuar con docs/helios-handoff.md.

## HELIOS · 019
Migración aplicada en Neon. API, capturas, manifiestos y Mining Center conectados. Continuar con conciliación Devnet de la propuesta Squads, fondeo y reclamaciones. Mainnet desactivada.

Corregida la dependencia duplicada de buffer-layout. Ver [cierre parcial](stage-one-completion.md) y [siguiente etapa](stage-two-handoff.md).

Ampliación final de GENESIS y HELIOS. Calendarios configurables, cálculo de desbloqueo, comisiones y selección de reclamaciones por lotes. Se conserva la lectura del historial de preferencias previo.

## Consolidación 8/8

Código hasta f3801d8 en main. Migraciones 020–022 registradas. Ver [matriz por archivo](stage-one-completion.md). Continuar con la autorización Devnet de helios/setup.ts, controles de multisig y flujo de posiciones externas. No activar pagos.

## Testnet pública integrada
Se retira el recorrido independiente. La consola usa el motor original, sus agentes, reglas, historial y saldos locales en las rutas habituales. El visitante puede revisar el brief de THE FORGE y pasar su nombre y descripción a GENESIS. Las compras y ventas de lotes son virtuales, sin firma ni envío a Solana. La actividad local avanza con Testnet visible. Las herramientas de cuenta y de mercado siguen disponibles desde la cabecera y enlaces profundos.

## Herramientas avanzadas en Testnet
Las áreas públicas cargan los módulos de producción y las operaciones locales en la misma vista. PROMETHEUS usa su recopilador existente con proveedores públicos limitados y anotaciones de sesión. El formulario avanzado de GENESIS entrega planes compatibles al editor local para su revisión. Studio permite edición y ejecución local aislada. El escáner, las carteras virtuales y las alertas de NEXUS reutilizan los comandos y el análisis existentes con estado temporal en memoria separado por visitante, hasta 64 perfiles con cambios y 30 minutos de inactividad. El análisis se actualiza con el terminal visible, sin órdenes reales. Los balances de NEXUS y los lotes locales de GENESIS son independientes. No se crean cuentas ni permisos para el visitante.

## 31 de diciembre · Interfaz de Testnet

Se reutilizan ASTER CORE, el estado local de Testnet, el analizador de tokens y la vista aislada de Studio. La portada y el centro de operaciones muestran datos del motor local. Los retratos de los cinco agentes son recursos originales independientes. El grafo indica relaciones funcionales y resalta actividad registrada. No certifica ejecución de inferencias ni operaciones on-chain.

Desde New project se crea un borrador de pestaña con código editable y exportación ZIP. El editor local parte de la descripción y permite proponer cambios con Qwen en hardware compatible. La entrega a GENESIS precarga nombre y descripción. Los proyectos privados siguen disponibles en The Forge.

Pendientes de validación: inferencia GPU, flujo completo autenticado, perfiles de rendimiento y paridad visual exacta. La actividad local, los borradores y las operaciones virtuales no constituyen datos públicos de mercado. Base de recuperación en GitHub: feced4fd55b4fdeb90ea9e8cea41bc24a156e3ba.

## 31 de diciembre de 2026 · Recorridos de Testnet

- The Forge reúne idea, proyectos y creación de token. Studio sale de la navegación. Los enlaces anteriores a Launchpool y Mining redirigen a Staking.
- Launchpad abre Testnet launches y Security abre Launch checks. La dirección o URL se envía al informe de SENTINEL.
- NEXUS distingue actividad virtual de análisis externo de solo lectura. AUTO usa edad del par, ruptura y estructura. La búsqueda manual evalúa hasta tres candidatos líquidos por consulta y conserva los vetos de riesgo y caducidad.
- HELIOS conserva el motor local y las posiciones existentes. Las cuentas nuevas empiezan sin depósito. El reparto del 10 % por lanzamiento es proporcional al stake elegible mientras funciona Testnet en el navegador. Sin custodia ni operaciones en cadena.

## 1 de enero de 2027 · Actividad visible de PROMETHEUS y NEXUS

- El ticker público es ASTERF. Se mantienen el mint configurado, los saldos, las claves de entorno y las semillas históricas.
- La creación rápida de The Forge propone términos editables para GitHub. Se pueden borrar para omitir la consulta. PROMETHEUS ordena hasta tres referencias activas y solicita la estructura de la primera. No importa ni ejecuta código de terceros.
- El prototipo inicial se crea en una plantilla local según la idea. Se puede editar, usar Qwen opcionalmente y exportar el HTML con el resumen y las referencias. Pendiente el desarrollo autónomo de aplicaciones completas y su validación aislada.
- Trading muestra las reglas del motor Testnet, las órdenes virtuales del agente y velas con marcadores por activo. Si no hay velas de SOL se muestran series de lanzamientos identificadas por separado. Sin ejecución en Mainnet. Movimiento reducido según preferencias del dispositivo.

## 1 de enero de 2027 · Testnet compartida

La migración 023 añade el libro virtual al esquema aster. GET /api/v1/global devuelve la cartera propia, mercados y operaciones. POST requiere origen autorizado, identidad de la instantánea e Idempotency-Key UUID. El stream global solo invalida vistas. Al reconectar se carga otra instantánea. Los invitados dependen de su cookie privada. Con Phantom se usa la identidad de ASTER CORE. Sin importación de IndexedDB. Algunas vistas antiguas de proyectos, configuración y seguridad aún conservan estado local separado.

Parámetros iniciales de producto sujetos a revisión. Cada cuenta recibe 50.000 USD y 10.000 ASTERF virtuales. Cada publicación asigna 900.000 unidades al AMM de producto constante y 100.000 a HELIOS. El creador aporta 10.000 USD virtuales y la liquidez queda bloqueada. Comisión del 0,3 %. El fondo absorbe las operaciones entre participantes. Los identificadores son UUID internos. Sin conexión de fondos a Solana. No se debe atribuir valor económico a cuentas que se pueden volver a crear.

HELIOS usa seis decimales y conserva la razón exacta por lanzamiento con un índice de cambios de participación. El residuo inferior a una microunidad por participante y las reservas sin elegibles quedan bloqueados. Claim all admite 100 reservas pendientes por lote. No hay barrido de usuarios al lanzar. Un bloqueo transaccional serializa las escrituras y limita el rendimiento máximo.

El worker existente requiere WORKER_ENABLED, FEATURE_NEXUS y FEATURE_SENTINEL. Mientras Render esté activo, procesa un mercado pendiente cada cinco segundos y reevalúa después de cada ejecución. El bloqueo se libera al terminar la transacción o desconectarse. Registra decisiones, reintenta errores hasta tres veces y limita la lectura a las últimas mil operaciones. La autorización automática se configura por activo, hasta cinco por cuenta. Afecta a toda la posición, incluidas recompensas. Gráficos en seis períodos e indicadores automáticos de un minuto. Pendientes estrategias completas, señales multitemporales, atribución verificable y pruebas de carga.

The Forge separa HTML, estilos y JavaScript del prototipo, compila con esbuild en el navegador, conserva doce revisiones por pestaña y ofrece Qwen por archivo, vista aislada, ZIP y entrega de nombre a GENESIS. No garantiza desarrollo autónomo ni reparación funcional. Faltan inferencia autónoma fiable, pruebas de comportamiento y persistencia de estas revisiones entre dispositivos.

## 1 de enero de 2027 · Integración parcial sobre ba04646

Las rutas de producción dejan de montar la consola económica de IndexedDB. Proyectos conserva los borradores de la pestaña y muestra el mercado compartido. Los datos históricos del navegador no se publican. El motor antiguo que aún usan pruebas de regresión no controla saldos. Ajustes y seguridad usan sus paneles de ASTER CORE.

PROMETHEUS genera tres comportamientos mediante reglas locales. Reservas detecta solapamientos, inventario admite entradas, salidas y umbrales, y el panel cripto calcula variaciones sobre cotizaciones manuales. La edición del enunciado regenera solo archivos sin personalizar. Los cambios manuales requieren edición o una propuesta de Qwen en un dispositivo compatible. La vista aislada conserva filas en memoria hasta recargar. No se garantiza ejecución arbitraria de aplicaciones ni aislamiento estricto de CPU por pestaña.

NEXUS comprueba coherencia, continuidad de velas cerradas y tendencia superior disponible. Los 1.000 intercambios más recientes pueden ser insuficientes para los seis marcos. HELIOS procesa hasta 100 cobros por petición. La cuota de altas de invitados es de 12 por minuto por dirección de conexión y proceso. Revisar la agrupación de direcciones detrás del proxy antes de ampliar el acceso.

Validación local con Node 24, PostgreSQL efímero y Chromium. Tras generar traducciones y compilar, ejecutar node --test forge/private/global.test.mjs forge/private/sentinel-rules.mjs. Para node forge/private/browser-global.mjs utilizar únicamente servidor local conectado a una base nueva sin participantes, ambas URL en 127.0.0.1 mediante SITE_ORIGIN y DATABASE_URL. CHROMIUM_PATH permite seleccionar el binario. El escenario escribe operaciones virtuales y consulta GitHub con términos de ejemplo.

Pendientes de beta abierta incluyen la suite completa, tipado de respuestas de API, estrategias y límites por usuario, verificación de Phantom, ejecución aislada de backends y disponibilidad continua del worker. El servicio embebido reanuda búsquedas y análisis al arrancar. No se modifican las migraciones 004–023.
