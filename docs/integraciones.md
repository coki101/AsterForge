# ASTERFORGE — fase 4/5: integraciones

Rama de desarrollo: feature/asterforge-design-system, base 86fbdac8d142d213451463fc2d2d12d53b87503. Se preserva main y no se emplean GitHub Actions ni Render para esta entrega.

## Arquitectura
React/TypeScript (la misma SPA Agent Canvas), un adaptador/gateway Ollama local compartido por Neural Chat, Infrastructure y AI Flows, servicios OpenHands ya existentes para agentes, catálogo y seguimiento en Command Center. Ninguna dependencia nueva ni base de datos ni mutación de datos de producción. El cliente sigue usando SDK 1.73.1 y contrato Agent Canvas 1.57.0. Los modelos y estados no se generan artificialmente; los antiguos ejemplos se conservan como ejemplos rotulados. La conexión real depende de los servicios locales.

Se reparó un fallo preexistente: el CSS principal había sido sobreescrito con un bloque de rutas TypeScript en 73102de. Se recuperaron los fundamentos originales de ee8bc7a, preservando las reglas posteriores; se corrigieron las importaciones CSS y errores de typecheck heredados (títulos de gráficos, rama imposible y opción TS de imports con extensión).

Documentos específicos: [Ollama](ollama.md), [OpenHands](openhands.md), [AI Flows](ai-flows.md).

## Estado de validación
- Instalación reproducible con lockfile: npm ci --ignore-scripts --no-audit --no-fund.
- Suite focal: node --test scripts/tests/asterforge-ai.test.mjs: 6/6 aprobadas (servidor upstream simulado, no inferencia real).
- npm run make-i18n, npm run typecheck y npm run build:app: completados sin error. Comprobación de transporte nativo Vitest src/api/no-direct-agent-server-calls.test.ts: 1/1 aprobada. Se mantiene la advertencia preexistente de Vite sobre futura configLoader native.
- Chromium del ejecutor no tiene binario; la descarga Playwright devolvió HTTP 403. No se declara validación visual ni E2E en navegador.
- El ejecutor no tiene Ollama ni Docker. Se constató rechazo de conexión a localhost:11434. No se han ejecutado pruebas de inferencia real o sesión de agente real.
- Render no fue modificado; el usuario requiere conservar la rama y esperar al quinto prompt para persistencia/backend definitivo.

## Fase 5 (no ejecutada)
Persistencia compartida, auth de la capa AsterForge en despliegues públicos, sincronización multi-dispositivo, orquestador durable, límites supervisor-side, permisos de herramientas nativas por agente, programa/eventos/notificaciones, validación real con hardware local y sandbox Docker.
