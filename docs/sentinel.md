# SENTINEL · 4/7

/app/security admite mint, enlaces y pares compatibles. /report/solana/:mint reevalúa bajo caché. /report/:id presenta una instantánea del histórico retenido. No incluir datos de usuario en esos informes.

Bajo /api/v1/security, GET analyze/:mint admite stream=1 y POST analyze/:mint/refresh fuerza actualización limitada. Eventos sentinel.analysis.started, progress, completed y failed. tokens/:mint admite secciones, history y depth?amount=100 (USDC entero). GET wallets, developers y reports por identificador. recent, trending e history admiten histórico acotado, paginación offset en recent e history. compare usa hasta cinco parámetros mint.

Con sesión, verification admite solicitudes y retirada. alerts ofrece GET, POST, PATCH y DELETE con pause, resume, check e history. Se evalúa una regla vencida por minuto con reserva SQL mientras hay worker. Umbrales de 15, 60, 360 y 1440 minutos u operación manual. Eventos sentinel.alert.triggered y sentinel.project.verified. Sin envíos externos.

Ver sentinel-methodology.md, sentinel-risk-engine.md, sentinel-wallet-graph.md, sentinel-providers.md, proof-of-development.md y nexus-handoff.md.
