# Inicio 6/7 · GENESIS

Partir de forge/private/core/protocols.ts y del adaptador Meteora existente. Verificar primero el evento de emisión, su firma, red, mint, creador y pool. Conservar los estados de curva, graduación y migración. Tras comprobar la procedencia consultar GET /api/v1/trading/handoff?origin=genesis&mint=MINT&pool=POOL y enlazar /app/trading?mint=MINT. Si cambia el pool, verificar la migración antes de usar la nueva referencia. El endpoint de lectura no registra un lanzamiento.

Para HELIOS usar origin=helios una vez comprobado el recibo del claim. La valoración es indicativa. No acredita saldo ni autoriza venta o reinversión. Falta el productor de eventos verificados de ambos módulos.


## GENESIS 6/7

Productor en core/genesis/chain.ts. genesis.nexus.market.available comunica el pool observado. No enviar órdenes. Continuar en helios-handoff.md.
