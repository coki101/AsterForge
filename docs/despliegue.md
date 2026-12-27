# Preparación de despliegue (no despliega)

1. En rama de desarrollo: Node >=24, npm ci, npm run make-i18n, npm run typecheck, npm run build.
2. Configurar entorno local con PostgreSQL de prueba, aplicar explícitamente 003 según docs/base-de-datos.md, activar la persistencia.
3. Arrancar con npm run dev y abrir /app/home desde el origen loopback autenticado de Canvas. Para producción local estática, usar el launcher existente npm run dev:static. La landing puede publicarse separadamente con el gateway desactivado.
4. Instalar Ollama y un modelo local; activar ASTERFORGE_OLLAMA_ENABLED. Configurar su perfil restringido OpenHands nativo con Docker, sin herramientas/secrets ni MCP ajenos. Abrir la app y comprobar Neural Chat y el monitor real.
5. Validar reinicio, permisos, límites, logs, backup y restauración en pruebas antes de promover. El Dockerfile existente incluye gateway y dependencias pg; Electron incluye el módulo y dependencia. El build de escritorio y Docker no están validados en este entorno.
6. No exponer gateway local por túnel, proxy remoto o host público. El modelo multiusuario no está implementado. El Render público, Neon y otros proveedores no han sido modificados.

Pruebas: node --test scripts/tests/asterforge-ai.test.mjs scripts/tests/asterforge-workspace.test.mjs. Para integración PostgreSQL proveer ASTERFORGE_TEST_DATABASE_URL solo a base local dedicada, vacía, con nombre af_workspace_test.
