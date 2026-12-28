# Publicación

Fuente canónica en coki101/AsterForge, rama main. Servicio web existente asterforge, srv-dco6l1vlk1mc73dv1b50, https://asterforge.onrender.com/. Sin Actions ni servicios paralelos.

Render tiene publicación automática por commit en feature/asterforge-design-system. Hasta cambiar Branch a main en el panel autenticado, avanzar esa referencia solo al mismo commit integrado en main, sin reescribir historial. Verificar después la rama, el commit live y la disponibilidad de / y /api/v1/system. El estado live no sustituye la validación funcional.

El comando de compilación es `npm ci --include=dev --ignore-scripts && npm run build`. Incluye dependencias privadas. El arranque existente es `node scripts/static-server.mjs --host 0.0.0.0 --port "$PORT" --dir build --disable-telemetry --reject-prefix /api --reject-prefix /server_info`. La ruta v1 se procesa antes del bloqueo genérico.

El servidor web tiene DATABASE_URL, SESSION_SECRET y CREDENTIAL_ENCRYPTION_KEY. Reservar DATABASE_DIRECT_URL para migraciones y ejecución del worker con los permisos necesarios para aster_queue. Usar npm run start:worker con WORKER_ENABLED=true en infraestructura disponible. No se inicia el worker durante la compilación. Activar solo módulos con sus dependencias listas. Mantener los cuatro controles financieros en false.

Para recuperar la versión anterior usar el despliegue de 90e3d3b o la referencia recovery/production-90e3d3b. Revertir por commit, sin restablecer datos.
