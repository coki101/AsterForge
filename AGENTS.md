# ASTERFORGE — DEVELOPMENT POLICY

## Production

- The canonical production branch is main.
- Integrate each completed functional change into main.
- Deploy completed integrations to the existing Render service.
- Do not use GitHub Actions.
- Do not create unnecessary permanent branches.
- Do not create duplicate production services.
- Preserve a recoverable production version.

## Architecture

- Maintain a single application architecture.
- Maintain one primary PostgreSQL database.
- Maintain one authentication system.
- Maintain one shared agent orchestration engine.
- Reuse existing ASTER CORE services.
- Preserve the current visual identity.
- Do not rebuild the project from scratch.

## Code reuse

- Prioritize existing project code.
- Reuse compatible open-source engines and official SDKs.
- Respect licenses and attribution requirements.
- Avoid unnecessary repository imports.
- Remove obsolete implementations after replacement.
- Do not retain duplicate active implementations.
- Do not introduce unnecessary dependencies.

## Development stage

- Prioritize implementation and integration.
- Defer comprehensive testing to the validation stage.
- Perform only essential deployment checks.
- Never present simulated data as real activity.
- Keep unavailable integrations explicitly disabled.
- Do not enable real financial operations without validation
  and explicit authorization.

## Continuity

- Read the current architecture and progress documents.
- Continue from the latest integrated implementation.
- Do not repeat completed work.
- Update progress and pending tasks after each integration.
- Keep production synchronized with completed development.

## Project conventions

- Keep the interface in English and project documentation in Spanish.
- Pin dependencies exactly, commit matching lockfiles, preserve attribution and keep secrets server-side.
- Regenerate translation declarations with npm run make-i18n when changing translations.
- Use src/asterforge/public-config.ts and its token-config.ts input for public identity.
- Preserve historical SQL and use additive migrations. Never infer ownership from browser state.
- Read docs/deployment.md for the current Render branch binding and recovery reference.

## SENTINEL
Aplicar las mismas reglas a AFORGE. Mantener separación entre evidencia pública, alertas privadas, evaluación técnica y políticas financieras. Consultar docs/sentinel.md y docs/nexus-handoff.md.

## NEXUS 5/7
Mantener la terminal diferida y la política SENTINEL central. Separar precios observados, velas, operaciones virtuales y saldos reales. No aceptar datos del navegador para decidir o liquidar posiciones.


## GENESIS 6/7

Conservar la separación entre publicación, emisión verificada y recibo de reserva. No activar firmas o recompensas desde el navegador.

## HELIOS
Mantener separadas observaciones, propuestas y pagos finalizados. Consultar docs/helios.md y docs/stage-two-handoff.md antes de modificar custodia.

## Consolidación 8/8

Mantener las migraciones 020–022. Consultar docs/stage-one-completion.md. Conservar SIWS Testnet, la separación por mint, pool y red y el bloqueo de custodia. No elevar privilegios a partir de tenencias.
