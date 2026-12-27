# AsterForge Workspace — Functional UI Foundation

**Phase:** Prompt 3/5  
**Scope:** Eight workspace sections, local interactions, reusable visualisations  
**State:** Frontend foundation published; live services and persistence intentionally deferred

## Routes and shell

AsterForge uses the existing React Router application and shares the design tokens and components created in Prompt 1. The public website remains at `/`; the design-system gallery remains at `/design-system`. The workspace routes are handled by a single dynamic route and share one application shell:

| Section | Route |
| --- | --- |
| Home | `/app/home` |
| Command Center | `/app/command-center` |
| Neural Chat | `/app/neural-chat` |
| Agent Builder | `/app/agent-builder` |
| AI Flows | `/app/ai-flows` |
| Infrastructure | `/app/infrastructure` |
| Library | `/app/library` |
| Configuration | `/app/configuration` |

The sidebar adapts to a mobile drawer. Header search navigates to a matching workspace section when Enter is pressed. The notifications control is disabled until a notification source is connected.

OpenHands routes remain in the original root layout. The workspace links to the existing Agent Canvas at `/conversations` and to its existing agents, automation and settings areas. AsterForge does not reimplement or replace those screens.

## Code organisation

- `src/routes/asterforge-app-layout.tsx` — shared application shell, sidebar, header, responsive navigation and section search.
- `src/routes/asterforge-app-section.tsx` — section-level UI, local state and interactions for the eight workspace areas.
- `src/asterforge/workspace-data.ts` — domain types and explicitly illustrative seed records for agents, tasks, conversations, workflows, resources and services.
- `src/asterforge/workspace-widgets.tsx` — reusable page headings, panels, status pills, forms, empty states, metrics and charts.
- `src/asterforge/asterforge.css` — shared identity tokens plus responsive workspace styling.

No new dependencies, second SPA, second router or second Vite configuration were introduced.

## Section behaviour

### Home

Quick actions navigate to Neural Chat, Agent Builder, AI Flows, Infrastructure and Library. Overview values remain unavailable until a runtime provides them. Recent Activity has an explicit empty state. The activity line and distribution donut are illustrative chart examples and visibly labelled as demo data.

### Command Center

Agent and task tables are searchable and filterable. Agent entries can be sorted by name. Selecting a record opens an inline detail panel. Execution trends, agent activity and task-state distribution use sample data with demo labels. These rows do not represent actual OpenHands processes.

### Neural Chat

The conversation sidebar contains example transcripts that are labelled as examples, plus new local drafts. Users can select, rename and delete them (deletion requires confirmation). The model selector is a preparation for provider integration. Enter adds the user's text to an **unsent local draft**; Shift+Enter inserts a newline. No model request is made and no artificial assistant response is generated. Drafts are held only in component state and are not persistent.

### Agent Builder

The catalogue includes illustrative definitions. Users can create and edit local definitions, duplicate them and delete them with confirmation. The form covers name, description, objective, system instructions, planned model, tools, visual identity and a temperature preview. The model and temperature fields do not affect a real model; execution remains unavailable until OpenHands integration.

### AI Flows

Users can search, filter and sort workflow definitions; create local drafts; inspect details; duplicate and delete them. The category and status charts use the current illustrative catalogue and local draft state. Execution history is empty and the Run control is disabled because no workflow engine is connected.

### Infrastructure

Ollama, OpenHands, Database, AI Runtime and Background Services are shown as **Not connected**. The endpoint field is an unsaved local preview; the interface does not send a health check or network request. No credentials or secrets are accepted. Model inventory and telemetry remain unavailable. CPU, memory, storage and runtime panels explicitly show that there is no telemetry source rather than inventing measurements.

### Library

The catalogue supports search, category filters, sort order, grid/list layouts and a detail panel. Adding and editing creates or updates local metadata drafts only; comma-separated tags are supported. Deletion requires confirmation. No file upload, download or persistent storage is claimed.

### Configuration

General, appearance, AI preference, integration and advanced sections are present. Workspace name, locale, time zone, density, theme, model preference and temperature are local preview state only. The Apply Preview action reports that state without persisting it or changing model behaviour. Integration and advanced security controls remain unavailable until a backend can enforce them.

## Reusable charts and data integrity

`workspace-widgets.tsx` provides:
- `AFLineChart` — trend series.
- `AFBarChart` — category distributions.
- `AFDonutChart` — state distributions.
- `AFProgress` — progress/telemetry slot.
- `AFDemoTag`, `AFPanel`, `AFPageTitle`, `AFStat`, `AFStatus`, `AFEmpty`, `AFActionButton` and `AFField`.

All chart primitives label their example series as `DEMO DATA`. Example records are kept in `workspace-data.ts`; labels such as `Sample`, `Example template` and `Example resource` distinguish them from live events. Where a trusted source is absent, values are displayed as unavailable and telemetry panels use empty states.

## Persistence and integrations deliberately not implemented

- Ollama model discovery or inference.
- OpenHands agent execution or task telemetry.
- AI Flow execution.
- Database connections or central persistence.
- Uploading, indexing or storing library files.
- Production authentication.
- Persisting workspace configuration.
- Runtime CPU, memory or storage measurements.

The next integration phases can replace the seed-data boundary with actual services without replacing the section layout and reusable visual layer.

## Validation status

Remote repository inspection confirms the files and routes are published on `feature/asterforge-design-system`. A static review was performed for section coverage, imports, suspicious JSX self-closing syntax, and the absence of unused named imports in the new workspace modules.

A TypeScript typecheck, production build, browser walkthrough and responsive screenshot tests have **not** been executed in this environment. The repository's existing `.github/workflows/ci.yml` push trigger targets `main` and release branches, not this feature branch; no Actions run or status checks were reported for the feature-branch commits. These validations remain to be run in a local checkout or a CI run authorised for this branch.
