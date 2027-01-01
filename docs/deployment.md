# Publicación

Fuente canónica en coki101/AsterForge, rama main. Servicio web existente asterforge, srv-dco6l1vlk1mc73dv1b50, https://asterforge.onrender.com/. Sin Actions ni servicios paralelos.

Render publica automáticamente con cada commit de main. La rama feature/asterforge-design-system deja de ser un destino de publicación. Verificar después la rama, el commit live y la disponibilidad de / y /api/v1/system. El estado live no sustituye la validación funcional.

El comando de compilación es `npm ci --include=dev --ignore-scripts && npm run build`. Incluye dependencias privadas. El arranque existente es `node scripts/static-server.mjs --host 0.0.0.0 --port "$PORT" --dir build --disable-telemetry --reject-prefix /api --reject-prefix /server_info`. La ruta v1 se procesa antes del bloqueo genérico.

El servidor web tiene DATABASE_URL, SESSION_SECRET y CREDENTIAL_ENCRYPTION_KEY. Reservar DATABASE_DIRECT_URL para migraciones y ejecución del worker con los permisos necesarios para aster_queue. Usar npm run start:worker con WORKER_ENABLED=true en infraestructura disponible. No se inicia el worker durante la compilación. Activar solo módulos con sus dependencias listas. Mantener los cuatro controles financieros en false.

Para recuperar la versión anterior usar el despliegue de 90e3d3b o la referencia recovery/production-90e3d3b. Revertir por commit, sin restablecer datos.

## Worker y modelo locales

En el servicio gratuito usar WORKER_ENABLED=true, WORKER_MODE=embedded, AI_DEFAULT_PROVIDER=local y AI_DEFAULT_MODEL=SmolLM2-135M-Instruct. No arrancar un segundo proceso. La cola usa aster.tasks y bloqueos transaccionales. Un ciclo cada cinco segundos y mantenimiento por minuto mientras esté activo el proceso. Cuando Render suspende el servicio, se detiene el procesamiento. Las tareas vencen tras un día. /api/v1/system indica active si hubo un ciclo correcto durante los dos últimos minutos.

El build de Linux x64 instala el motor CPU y obtiene los pesos fijados por revisión y SHA-256. Una inferencia corta debe funcionar antes de publicar. No se envían prompts a APIs de pago. Jupiter usa solo cotizaciones, con un mínimo de 2,1 segundos entre solicitudes sin clave en cada instancia. Una JUPITER_API_KEY de servidor habilita las solicitudes autenticadas.

La incubadora requiere la migración 011 y FEATURE_PROMETHEUS=true. El mismo worker procesa investigación. FORGE_ARTICLE_HOSTS admite hosts HTTPS públicos autorizados separados por comas. Vacío desactiva la descarga de artículos. FORGE_RSS_URL permite cambiar el feed. FORGE_REDDIT_TOKEN y FORGE_PRODUCTHUNT_TOKEN son secretos opcionales de servidor. Punto de recuperación previo a la incubadora en main, 778cfb901dd7df2aa12671bcf147afd4ca605e84. La migración es aditiva.

El build de Studio copia los recursos locales a build/studio-editor. La versión anterior del servicio es fad5778. La edición y QuickJS no requieren Docker. El indicador de OpenHands solo refleja configuración. Mantener FEATURE_BUILD_STUDIO desactivado sin Agent Server aislado.

Con 014 aplicada, el propietario coki101 puede registrar la aplicación desde /app/studio/register y elegir los repositorios en GitHub. El manifiesto solicita escritura de contenidos. La clave privada devuelta se descarta. /app/studio/gpu ejecuta la comprobación local de cada modelo bajo demanda.

SENTINEL · 015 aplicada en Neon. Recuperación previa al bloque en b08699be2bff01f062919b13cce7be4aa237b9ca. FEATURE_SENTINEL_PUBLIC_ANALYSIS y FEATURE_SENTINEL_MONITORING admiten desactivación con false. Monitor embebido al estar activo el servicio. Sin segundo proceso. Revisar live y /api/v1/system tras los commits de main.

016-monitor.sql aplicada en Neon. El worker embebido procesa alertas pendientes al reanudarse. Existe un ejecutor opcional en forge/private/sentinel-worker.mjs para infraestructura autorizada con acceso a la misma base, con opción --once. No está provisionado fuera de Render. No mantener despierto el plan gratuito con tráfico artificial. Recuperación previa a 4.5 en el commit 306772641fa44109c47a1c9253b88c204ec2235d.

Para NEXUS se requiere la migración 017 con permisos del rol web. El servicio actual usa FEATURE_NEXUS y el worker embebido. Los interruptores secundarios de .env.example permiten suspender descubrimiento, scanner, cartera, replay y batalla. No hay envío de transacciones. Conservar 017 al recuperar la aplicación 18435d83.


## GENESIS 6/7

Recuperación c5eafefdcf606b3444425531a53cc5bd9ee527be. Conservar 018 al revertir. FEATURE_LAUNCHPAD controla la API. GENESIS_ENABLE_DEVNET_PREPARATION apagado.

HELIOS requiere FEATURE_HELIOS y permite apagar FEATURE_LAUNCHPOOL. Variables de red en .env.example. Mantener GENESIS_ENABLE_DEVNET_PREPARATION, HELIOS_ENABLE_DEVNET_PREPARATION y HELIOS_DEVNET_CUSTODY_VERIFIED en false. Sin pool ni mint no hay capturas. Render gratuito puede suspender el proceso.

## Consolidación 8/8

Conservar las migraciones hasta 022 al revertir. Verificar los 19 registros desde 004 y el SHA de /api/v1/system. La referencia previa es 91516623acec095f97918e6ef2d766360bd6d2b9. Mantener desactivadas ejecución real y custodia.

## Mercado global

Aplicada 023-global.sql en Neon, 20 registros desde 004. Comprobar /api/v1/system y /api/v1/global. Recuperación del código en 74810a171ae93244869da13ce0f1c0ea2426e13c. Mantener el libro tras revertir si existen cuentas. rollback/023-global.sql exige instalación vacía. Las pruebas SQL se ejecutan exclusivamente sobre PostgreSQL desechable con 023 y tres cuentas a, b y c. Ejecutar node --test forge/private/global.test.mjs para los controles puros. Render gratuito puede suspender el worker.
