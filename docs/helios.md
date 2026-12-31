# HELIOS · Mining Center
/app/launchpool y sus vistas stake, positions, rewards, strategies, calculator, history, leaderboard y UUID del lanzamiento. /app/mining conserva el acceso anterior. Sesión ASTER CORE para datos privados.

API bajo /api/v1. GET launchpool, launchpool/{id}, helios/statistics, helios/leaderboard, staking/pool. POST launchpool/calculator estima unidades con mine, seconds, others (peso-tiempo ajeno) y total como cadenas enteras. GET autenticado staking/balance, staking/positions, staking/history, helios/dashboard, helios/portfolio, rewards/history. GET y POST helios/preferences. La visibilidad en clasificación requiere consentimiento y una captura reciente. Clasifica el peso actual por antigüedad de depósitos, no rentabilidad.

[Staking](staking.md) · [Economía](economic-model.md) · [Custodia](reward-vault.md) · [Distribución](reward-distribution.md) · [Claims](claim-management.md) · [Conciliación](reconciliation.md) · [Ecosistema](ecosystem-integration.md)
