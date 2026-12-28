# Agent Canvas architecture

Agent Canvas is a React and TypeScript frontend for running and monitoring OpenHands agents across local, remote, and hosted environments. It is adapted from the OpenHands frontend to talk directly to the OpenHands Agent Server and related automation services.

## System boundaries

Agent Canvas is responsible for:

- Rendering the agent conversation, terminal, browser, files, settings, and automation UI.
- Managing frontend state for conversations, backend selection, settings, profiles, and local metadata.
- Translating UI actions into OpenHands Agent Server API calls.
- Packaging the UI both as a standalone app and as library entrypoints for host applications.

Agent Canvas is not responsible for:

- Executing agent actions directly.
- Providing the sandbox or workspace isolation layer.
- Hosting LLM provider credentials outside the configured backend.
- Running scheduled or event-triggered automations without an automation backend.

## Runtime services

The primary backend is the [OpenHands Agent Server](https://github.com/OpenHands/software-agent-sdk/tree/main/openhands-agent-server/openhands/agent_server). Agent Canvas can connect to one or more Agent Server instances and switch between them from the UI.

Optional runtime services include:

- An ingress service that routes frontend, Agent Server, and automation traffic behind one local origin.
- An Automation Server for scheduled or event-triggered agent runs.
- OpenHands Cloud APIs for hosted sandbox and organization workflows.

Agent Canvas stack launchers expose runtime service information through the backend `/server_info.runtime_services` field. The frontend forwards that backend-provided information into new conversations as an agent context suffix so agents can use the correct URLs instead of guessing ports.

## Frontend modules

The most important source areas are:

- `src/api/`: service adapters for Agent Server, cloud, settings, git, skills, automations, and backend registry behavior.
- `src/components/`: route and feature UI, including conversation, chat, browser, files, settings, backend, automation, and onboarding components.
- `src/hooks/`: reusable React Query, state, and feature hooks.
- `src/stores/`: Zustand state stores for conversation and UI state.
- `src/i18n/`: translation resources and generated bundles.
- `src/mocks/`: MSW handlers for mock-mode development and tests.
- `bin/` and `scripts/`: CLI and development stack launchers.

## Runtime modes

Agent Canvas supports several modes:

| Mode | Purpose |
|---|---|
| `npm run dev` | Starts the full local stack directly on the host: agent-server and automation backend via `uvx`, the Vite dev server, and an ingress proxy. The agent has host filesystem access; use only in trusted environments. |
| `npm run dev:minimal` | Starts just the agent-server plus Vite dev server, without the automation backend. |
| `npm run dev:static` | Same as `dev`, but serves a production build of the frontend instead of the Vite dev server. |
| `npm run dev:mock` | Runs the frontend against MSW mocks for UI development and tests. |
| `npm run build` | Builds the standalone application. |
| `npm run build:lib` | Builds library entrypoints for embedding Agent Canvas components. |

## Packaging and distribution

The npm package is `@openhands/agent-canvas`. The package exposes:

- The `agent-canvas` binary for launching a local stack.
- A standalone app build.
- Library entrypoints for browser, conversation, files, settings, sidebar, terminal, and i18n modules.

Tagged releases are published through the `Publish to npm` GitHub Actions workflow using npm trusted publishing and provenance.

## Quality gates

The main CI workflow installs dependencies with `npm ci` and runs:

- Typecheck, ESLint, and Prettier through `npm run lint`.
- Unit and component tests through `npm test`.
- Standalone app build through `npm run build`.
- Library build through `npm run build:lib`.
- Package verification through `npm pack --dry-run`.

Additional workflows run optional live end-to-end QA.

## Security posture

Local operation can give agents access to user workspaces. The README and self-hosting guide call out this risk and recommend Docker sandbox mode for laptop usage. Self-hosted deployments should use normal server hardening practices, authentication, HTTPS, firewall rules, and careful workspace scoping.

## ASTER CORE · etapa 1

La consola existente incorpora /app/prometheus en src/asterforge/demo/console.tsx. WalletButton solicita una firma, core-client.ts mantiene la sesión en memoria con cookie HttpOnly y core-panel.tsx recupera recursos privados. IndexedDB y el espacio local de Canvas conservan sus propios datos. Solo se importa explícitamente la preferencia de movimiento.

El servidor Node existente forge/private/service.mjs monta /api/v1 mediante core/api.ts. Orígenes exactos, sesión y límites preceden al acceso a recursos. El registro y los planes se encuentran en core/registry.ts. POST /runs requiere Idempotency-Key UUID y un cuerpo con prompt, steps y opcionalmente project, conversation y parent. Cada paso indica agent, action (context, chat o structured), after con índices anteriores desde cero y opcionalmente approval, needsInput o whenContains.

La misma transacción persiste el plan, sus tareas y eventos. El worker usa pg-boss para despertar consumidores y LangGraph para seleccionar la acción. La tarea persistida es el punto de recuperación. Los eventos se leen por propietario en GET /events/stream o GET /events?after=0. Los módulos futuros responden 501 hasta su implementación.

Node 24. Instalar la raíz y forge/private con sus respectivos lockfiles. Desde la raíz, dev y build conservan Canvas, start sirve los estáticos. dev:api y start:api abren el servidor. dev:worker y start:worker requieren WORKER_ENABLED=true en un proceso persistente separado. Para Namecheap utilizar solo estáticos. Configurar APP_URL o SITE_ORIGIN y VITE_API_ORIGIN. Preferir un mismo sitio para cookies. CROSS_SITE_COOKIE exige HTTPS y depende de la política del navegador.

## Ampliación funcional

El panel privado de /app/prometheus usa el selector de los cinco agentes. account-panel.tsx administra el perfil, las sesiones, los archivos, las organizaciones y los permisos. standard-wallet.ts prioriza el registro de Wallet Standard de Phantom, comprueba los bytes firmados y admite signMessage. Autenticarse y firmar operaciones financieras son flujos separados.

engine-panel.tsx invoca las rutas autenticadas de engines.ts. Los cálculos de tokenomics y recompensas son propuestas. Las consultas de mercado y las cotizaciones no envían órdenes. protocols.ts construye transacciones sin firmar con verificación de la red Devnet. El usuario aporta exclusivamente claves públicas. El worker procesa alertas por lotes y encargos de desarrollo, además de las ejecuciones de LangGraph. No ejecutar código de usuarios en el host de la API.

Un agente puede recibir tareas inspect o snapshot solo con la identidad correspondiente. El análisis conjunto ejecuta ambas y añade una síntesis posterior. Los fragmentos de texto se guardan bajo el lease de la tarea, en la misma transacción que el evento. Al reconectar se leen las respuestas parciales y el historial. El reintento pide al modelo el sufijo que falta. Las respuestas estructuradas incompletas se regeneran.
