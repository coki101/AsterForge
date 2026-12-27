# AsterForge — Integrations and Persistence

**Branch:** `feature/asterforge-design-system`  
**Architecture:** AsterForge renderer + existing OpenHands Agent Server / Cloud runtime + Electron desktop bridge.

## Implemented integrations

| Capability | Implementation | What is genuinely operational |
| --- | --- | --- |
| Ollama | Infrastructure uses `useProviderModels("ollama")`, backed by the existing typed model metadata client. Provider configuration opens `/settings/llm`. | Queries the selected backend's actual Ollama model catalogue. Requires an online backend and configured provider. |
| Agent execution | Native OpenHands agent profiles at `/agents` and conversation runtime at `/conversations`. | Real execution is available through the existing OpenHands screens and services. AsterForge's own agent records remain persistent drafts until explicitly created as native profiles. |
| AI Flows | Native automation engine at `/automations`. | Real automations use the existing backend and manifest. AsterForge workflow cards remain drafts/templates; they are not submitted as executable automation definitions. |
| Database | OpenHands owns durable conversations, settings, agent profiles and automations. AsterForge's local file library uses IndexedDB. | No parallel server database or duplicate schema was added to the Agent Canvas frontend. |
| Persistence | `usePersistentState` stores AsterForge chat/agent/workflow/library metadata and preferences in localStorage. File blobs are stored in IndexedDB. | Data survives reloads in the same browser profile. It is not cloud-synced or shared across devices. |
| File upload | Library accepts multiple files, saves their Blob contents in IndexedDB, lists them, downloads them and deletes them. The native conversation workspace retains its existing authenticated runtime upload flow. | Local AsterForge files are real persistent browser-profile files (50 MB per file). Uploading into an OpenHands runtime workspace remains available from the native conversation UI. |
| Production authentication | The existing OpenHands backend registry, local session API key, Cloud bearer/cookie authentication, login gate and secret manager remain authoritative. | AsterForge uses the active authenticated backend and links to native backend/secret settings. It does not create a second login system. |
| Telemetry | Electron main process exposes a read-only IPC method for OS CPU, memory, filesystem capacity and desktop process metrics. Renderer polls every five seconds. Infrastructure also displays the existing backend health verdict. | Hardware metrics are available in the Electron desktop app. A normal browser correctly shows that host telemetry is unavailable. |

## Key implementation files

- `src/asterforge/use-persistent-state.ts` — guarded browser-profile persistence.
- `src/asterforge/library-file-store.ts` — IndexedDB file storage, listing, retrieval and deletion.
- `src/asterforge/use-desktop-telemetry.ts` — five-second renderer polling.
- `src/utils/desktop-shell.ts` — typed desktop bridge contract.
- `electron/main.mjs` — OS telemetry collection and sender-validated IPC.
- `electron/preload-main.cjs` — narrow context-isolated telemetry bridge.
- `src/routes/asterforge-app-section.tsx` — live Ollama catalogue, backend health, file management and native OpenHands integration links.
- `src/asterforge/asterforge.css` — presentation for model inventory, service cards and local files.

## Security

- The renderer cannot access Node APIs directly. The preload exposes only a read-only telemetry method.
- Telemetry IPC accepts calls only from the main AsterForge BrowserWindow and loopback application URL.
- The main process reads aggregate OS counters and the app filesystem; it does not return credentials, user files, process command lines or arbitrary process lists.
- Model discovery uses the existing typed OpenHands client/query layer; no direct renderer fetch to Agent Server was added.
- Provider secrets and backend authentication remain in OpenHands' native credential flow.
- IndexedDB files are local to the current browser profile and inherit that profile's security boundary. Do not treat this local store as encrypted server-side storage.

## Boundaries still requiring a backend contract

A shared Library across browsers/devices requires a resource API and storage contract in the OpenHands Agent Server / SDK. Current AsterForge file storage is local IndexedDB, while runtime uploads are stored in a conversation workspace.

AsterForge agent and workflow drafts are persisted locally. To promote them into executable entities automatically, a future backend integration must map their schemas to the supported OpenHands agent-profile and automation APIs rather than pretending a local draft has been deployed.

## Validation

The branch has a focused GitHub Actions workflow for `npm ci`, translation generation, TypeScript typecheck and production build. Check the latest Actions run before treating the code as build-verified. A source review alone is not a substitute for running the build or exercising Electron IPC on macOS, Windows and Linux.
