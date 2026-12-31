# Arquitectura de AsterForge

React Router sirve la portada y /app/:section desde src/routes/asterforge-public.tsx y asterforge-core.tsx. La identidad pública se genera en src/asterforge/public-config.ts a partir de token-config.ts. El perfil de X solo aparece con URL válida. El laboratorio local requiere VITE_PAPER_TRADING=true y modo de desarrollo. Ni sus balances ni su historial alimentan ASTER CORE.

scripts/static-server.mjs sirve build y deriva /api/v1 al servicio Node de forge/private. Las rutas públicas system, agents y providers informan de configuración. Las rutas privadas requieren PostgreSQL y un secreto válido. Wallet Standard y Phantom firman un desafío. El servidor comprueba la firma y mantiene una sesión revocable por dispositivo.

core/resources.ts aplica permisos y activación de módulos. core/organizations.ts gestiona miembros y roles. core/models.ts y domain.ts validan y versionan registros. core/runs.ts crea planes y core/worker.ts ejecuta LangGraph mediante pg-boss. Los fragmentos se recuperan mediante eventos y runs/partials. La continuación generativa puede variar. El almacenamiento externo requiere un bucket privado.

Canvas y Ollama quedan para desarrollo. Studio reutiliza el cliente de OpenHands en un servidor aislado. No se exponen servidores locales a través del servicio público.

## Incubadora

/app/forge y sus rutas create, discover, improve y open-source usan /api/v1/forge y la sesión de ASTER CORE. El servidor comprueba la propiedad antes de abrir un borrador. PROMETHEUS 2.1 combina la entrevista, la evaluación de evidencias, los conectores y las tareas de conversación del grafo existente. La cobertura mide campos contestados. La demanda requiere que el autor clasifique una fuente y anote la afirmación que respalda. Las estrellas miden popularidad. Los documentos generados requieren revisión.

El worker reserva consultas con SKIP LOCKED. Una cancelación invalida la reserva e impide persistir una respuesta tardía. El límite es de 60 consultas nuevas por usuario y hora. La caché dura 30 minutos y admite actualización explícita. Los votos semanales cuentan desde la inscripción durante la semana UTC iniciada el lunes. El manifiesto de Studio conserva la revisión de origen.

SENTINEL usa forge/private/core/sentinel, el cliente RPC y la ruta central de ASTER CORE. Lecturas públicas sin sesión, comprobaciones de proyecto y alertas privadas con sesión. El nodo inspect de LangGraph entrega la evaluación determinista. No requiere IA.

En producción pública se difiere el arranque de Canvas. Los entornos protegidos y de desarrollo conservan sus proveedores y controles. Las vistas de seguridad, Forge y Studio se importan por ruta. Qwen y v86 se inicializan por acción expresa.

NEXUS añade la ruta diferida /app/trading/* al shell independiente. core/nexus consume fuentes y caché de SENTINEL, el worker de ASTER CORE, la sesión existente y sus eventos. El cálculo puro sample.ts se comparte con el navegador. El servidor conserva la autoridad sobre las decisiones.


## GENESIS 6/7

El módulo privado core/genesis se carga bajo demanda. La interfaz reside en src/asterforge/genesis. Ver genesis.md.

HELIOS en forge/private/core/helios comparte worker, sesiones, eventos y PostgreSQL. Flujo completo en [ecosistema](ecosystem-integration.md).

## Consolidación 8/8

El panel diferido de administración reutiliza la sesión y el rol del servidor. La cola, la entrega de eventos y el mantenimiento se ejecutan con protecciones independientes contra solapamiento local.
