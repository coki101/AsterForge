# AsterForge Workspace — Integration Status

**Branch:** `feature/asterforge-design-system`  
**Scope:** Connect AsterForge to the existing OpenHands runtime without creating a parallel backend.

## Integration map

| Requested capability | Implementation | Boundary / limitation |
| --- | --- | --- |
| Ollama | Infrastructure calls the existing `useProviderModels("ollama")` query, backed by the typed OpenHands model metadata client. Model settings are linked at `/settings/llm`. | A live catalogue requires a configured, reachable Agent Server and Ollama provider. |
| Agent execution | AsterForge links to the native agent profile manager (`/agents`) and conversation execution surface (`/conversations`). | Agent definitions in AsterForge are browser-persisted drafts, not deployed OpenHands profiles. Deployment/execution happens in the native UI. |
| AI Flows | AsterForge links to the native automation engine at `/automations`. | Availability depends on the active backend and the automation interface manifest. Local AsterForge workflow cards remain drafts/templates. |
| Database | Live conversations, settings, agent profiles and automations remain owned by the connected OpenHands backend and its existing persistence layer. | No second database or schema has been introduced in the frontend repository. |
| Persistence | AsterForge chat, agent, workflow, library metadata and configuration drafts use `usePersistentState` and browser `localStorage`. OpenHands runtime entities persist through the native backend. | Browser drafts are per-browser profile; they are not synced between devices or users. |
| File upload | Library provides a direct route to the native conversation workspace, whose existing `uploadFilesToConversation` service uploads files with `RemoteWorkspace` and the active runtime's credentials. | Files are uploaded to a conversation workspace, not to a standalone global AsterForge bucket. |
| Production authentication | The existing OpenHands backend registry, local session API key, Cloud bearer/cookie authentication and main-app login gate remain the authentication authority. Configuration links to backend and secret settings. | AsterForge does not introduce a second login/session system or handle raw credentials itself. |
| Telemetry | Infrastructure reads the real active-backend connection verdict from `useBackendsHealth`. | Host CPU, memory, disk and process telemetry are not exposed by the current browser API. A permission-scoped Electron main-process bridge is still required for those metrics. |

## Code changes

- `src/asterforge/use-persistent-state.ts` — guarded browser-profile persistence for AsterForge-only drafts and preferences.
- `src/routes/asterforge-app-section.tsx` — live active-backend health, Ollama model catalogue, and links to native OpenHands execution, agent, automation, file, model, backend and secret-management surfaces.
- `src/asterforge/asterforge.css` — presentation for live integration cards and model inventory.
- `docs/asterforge-integrations.md` — this integration map.

## Security and transport

- No raw agent-server `fetch` or `axios` calls have been added. Model discovery uses the existing typed client/query layer.
- Existing OpenHands backend health probing validates the active backend and its configured authentication.
- Secrets are managed by the native OpenHands secrets/settings UI; AsterForge does not store provider keys in its own local preferences.
- Existing conversation upload logic uses the active backend and runtime session credentials. No credentials are placed in links or browser preferences.

## Remaining platform-specific work

The eight product capabilities are connected to the existing OpenHands facilities where they exist. Two items cannot honestly be marked fully complete from the frontend repository alone:

1. **Hardware telemetry:** implement and permission-gate CPU, memory, disk and process metrics in the Electron main process, then expose a narrow typed IPC contract to the renderer. The current backend health monitor only reports service connectivity.
2. **Standalone global Library storage:** current uploads are stored in the selected OpenHands conversation workspace. A shared, cross-conversation library needs a backend-owned resource API and storage contract in the OpenHands Agent Server / SDK; it must not be simulated with browser-only files.

## Validation

A focused GitHub Actions workflow runs `npm ci`, translation generation, TypeScript typecheck and the production app build on pushes to this feature branch. Results must be read from the resulting Actions run; a pushed commit alone is not proof of a passing build.
