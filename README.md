# AsterForge

[Aplicación](https://asterforge.onrender.com/) · [Centro de agentes](https://asterforge.onrender.com/app/home)

AsterForge organiza el desarrollo de proyectos de Solana. ASTER CORE comparte identidad, permisos, archivos, conversaciones y ejecución entre cinco agentes.

| Agente | Ámbito implementado en código |
|---|---|
| PROMETHEUS | Ideas, proyectos, planificación y tareas de desarrollo |
| SENTINEL | Autoridades, concentración y exposición de wallets |
| NEXUS | Mercados, alertas, cartera y cotizaciones |
| GENESIS | Tokenómica, curvas y preparación de liquidez |
| HELIOS | Recibos de staking y cálculo de distribuciones |

La disponibilidad depende de los servicios configurados. No se ejecutan pagos, órdenes automáticas ni distribuciones reales.

## Desarrollo

Usar Node 24, instalar con `npm ci --include=dev --ignore-scripts` y `npm ci --prefix forge/private --ignore-scripts`. La interfaz React Router usa la API de Node en /api/v1. Para desarrollo separado, configurar SITE_ORIGIN y VITE_API_ORIGIN y ejecutar `npm run dev:api` y `npm run dev`. No versionar .env.

Consultar [arquitectura](docs/architecture.md), [despliegue](docs/deployment.md), [base de datos](docs/database.md), [integraciones](docs/integrations.md), [progreso](docs/progress.md), [pendientes](docs/pending.md) y [validación futura](docs/testing-backlog.md).

Basado en OpenHands Agent Canvas. Se conservan las licencias y atribuciones del proyecto original.

## PROMETHEUS · THE FORGE

[Incubadora](https://asterforge.onrender.com/app/forge) integrada en ASTER CORE. Inicia sesión con Phantom para trabajar sobre una idea, descubrir oportunidades, mejorar un producto o comparar repositorios públicos. El borrador es privado. La publicación comparte el título y el resumen elegidos. El envío a Studio entrega una especificación versionada.

[HELIOS · Mining Center](docs/helios.md) · [Pendientes de validación](docs/stage-two-handoff.md). Mainnet en lectura para HELIOS.

## Consolidación 8/8

[Estado técnico y dependencias](docs/stage-one-completion.md) · [Administración](https://asterforge.onrender.com/app/admin) para cuentas autorizadas.
