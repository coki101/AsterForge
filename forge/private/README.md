# Forge Private Service

## Active path

The Studio frontend in `forge/web/` uses the public API origin in `forge/web/config.ts`. The maintained PostgreSQL service entry point is `service.mjs`.

The service:

- connects through `DATABASE_URL`;
- applies the `002.sql` migration in the `studio` schema;
- owns accounts, memberships, sessions, versioned agent configurations, jobs, events, schedules and audit records;
- uses `queue.mjs` to process scheduled/manual jobs;
- uses `evidence.mjs` for bounded, fixed-scope public evidence collection;
- binds to loopback locally and uses the platform-provided `PORT`/Render binding when `RENDER` is set.

Required runtime configuration is documented in `.env.example`. Use a disposable PostgreSQL database for local tests. Do not point test runs at a production Neon database.

## Removed legacy API

The former `api.ts`, `api.test.ts` and `001.sql` were an earlier, reduced API generation on a separate default-schema model (`forge_users`, `forge_agents`, `forge_runs`). The browser client does not call that API; the active Studio service uses `service.mjs` and the separate `studio` schema in `002.sql`. The old API only had consumers in its own test file and returned HTTP 503 for actual run creation. It was removed to avoid keeping two conflicting PostgreSQL APIs and schemas active in the source tree.

## OpenHands adapter

`engine.ts` is deliberately retained. It wraps the typed OpenHands TypeScript client and validates operator-supplied Agent Server configuration. It is not currently wired into `service.mjs`; its integration must be designed explicitly rather than assumed active.

## Reproducible checks

From the repository root:

```bash
npm ci --prefix forge/private
node --test forge/private/service.test.mjs
```

The service tests require a disposable local PostgreSQL instance and a `DATABASE_URL` targeting it. The tests are not executed by this cleanup branch creation.
