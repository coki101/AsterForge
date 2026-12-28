# Arquitectura de AsterForge

React Router sirve la portada y /app/:section desde src/routes/asterforge-public.tsx y asterforge-core.tsx. La identidad pública se genera en src/asterforge/public-config.ts a partir de token-config.ts. El perfil de X solo aparece con URL válida. El laboratorio local requiere VITE_PAPER_TRADING=true y modo de desarrollo. Ni sus balances ni su historial alimentan ASTER CORE.

scripts/static-server.mjs sirve build y deriva /api/v1 al servicio Node de forge/private. Las rutas públicas system, agents y providers informan de configuración. Las rutas privadas requieren PostgreSQL y un secreto válido. Wallet Standard y Phantom firman un desafío. El servidor comprueba la firma y mantiene una sesión revocable por dispositivo.

core/resources.ts aplica permisos y activación de módulos. core/organizations.ts gestiona miembros y roles. core/models.ts y domain.ts validan y versionan registros. core/runs.ts crea planes y core/worker.ts ejecuta LangGraph mediante pg-boss. Los fragmentos se recuperan mediante eventos y runs/partials. La continuación generativa puede variar. El almacenamiento externo requiere un bucket privado.

Canvas y Ollama quedan para desarrollo. Studio reutiliza el cliente de OpenHands en un servidor aislado. No se exponen servidores locales a través del servicio público.
