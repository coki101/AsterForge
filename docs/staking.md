# Posiciones
@mithraic-labs/token-staking 1.1.7 (MIT, https://github.com/mithraiclabs/spl-token-staking) y Anchor 0.28 con una sola versión de buffer-layout 4.0.1. Programa STAKEGztX7S1MUHxcQHieZhELCntb9Ys9BgUbeEtMu1. Validamos red, mint, derivación de pool, vault y recibos. AFORGE Mainnet solo aporta contexto de acceso.

POST staking/{deposit,withdraw,claim}/prepare prepara una transacción Devnet sin firmar. POST staking/reconcile exige el mensaje original finalizado. No hay pool oficial configurado. No usar la dirección Mainnet en Devnet.
