# AsterForge — arquitectura observada y diagnóstico

**Revisión estática:** 26 de diciembre de 2026  
**Repositorio:** `coki101/AsterForge`  
**Rama auditada:** `main`  
**SHA auditado:** `507f62dedd116610853e29292ba43bb6a1182573`

Este documento describe lo que existe en el repositorio y distingue código inspeccionado, afirmaciones heredadas de documentación y validaciones que siguen pendientes. No certifica que los servicios externos estén disponibles ni que los comandos de prueba hayan pasado en esta revisión.

## 1. Referencias y recuperación

| Referencia | SHA inspeccionado | Relación con main |
|---|---|---|
| `main` | `507f62dedd116610853e29292ba43bb6a1182573` | Base |
| `design-preview` | `8949786d773f4cc8ba7c611a3699727fbced5f06` | Divergente: 6 commits propios y 13 commits de main no incorporados |
| `asterforge-functional-final` | `15cc5b1533e308934c85c822776f30d6edfa3867` | 3 commits por delante, sin commits exclusivos de main |
| `asterforge-aaa-final` | `12367f5cb5643bfb29a0a2fb2997cc0c886b9bff` | 5 commits por delante, sin commits exclusivos de main |
| `asterforge-production-final` | `74694135e591d4f365339b7a0347a592fc1f9ff6` | 8 commits por delante, sin commits exclusivos de main |
| `recovery/pre-cleanup-2026-12-26` | `507f62dedd116610853e29292ba43bb6a1182573` | Copia verificable del head de main antes de esta auditoría |

La rama de recuperación se creó y se volvió a leer mediante GitHub para comprobar que su SHA coincide con el de `main`. El repositorio no tenía etiquetas Git en el momento de la inspección. La integración disponible permite crear ramas, pero no ofrece una operación de creación de etiquetas; por tanto, el punto de recuperación es una rama, no una etiqueta.

Todas las ramas originales se mantienen. No se ha movido `main`, no se han borrado ramas y no se han modificado datos de Neon.

## 2. Interfaces y frontend

### 2.1 OpenHands / Agent Canvas

El árbol de `main` conserva una parte extensa de la interfaz upstream:

- `src/root.tsx` y `src/routes/`: aplicación basada en React Router.
- `src/api/`: adaptadores de Agent Server, conversaciones, perfiles, automatizaciones y selección de backends.
- `src/components/`, `src/hooks/`, `src/stores/` y `src/contexts/`: componentes y estado de Canvas.
- `vite.config.ts` y `react-router.config.ts`: configuración de la aplicación React Router.

No se debe eliminar ni trasladar este código hasta verificar qué módulos se importan en la aplicación final y qué dependencias necesita. La presencia de estos archivos no demuestra, por sí sola, que el build activo de AsterForge los esté sirviendo.

### 2.2 SPA AsterForge en la raíz

La entrada de la SPA personalizada es:

`index.html → src/main.tsx → src/App.tsx`

En `main`, `src/App.tsx` monta cinco secciones: Command Center, Neural Chat, AI Flows, Infrastructure y Configuration. No incluye todavía Home, Agent Builder ni Library en esa revisión.

Conviven `vite.config.js` y `vite.config.ts`. El primero es una configuración Vite mínima para React/Tailwind; el segundo configura la aplicación upstream con React Router y más plugins. Las órdenes de build de `asterforge-production-final` seleccionan explícitamente `vite.config.js`, mientras la configuración TypeScript permanece en el árbol. Hay que decidir una única estrategia de entrada sin perder las rutas y adaptadores upstream.

### 2.3 Implementación AsterForge más completa encontrada

`asterforge-production-final` contiene una SPA AsterForge más avanzada:

- Home.
- Command Center.
- Neural Chat.
- Agent Builder.
- AI Flows.
- Infrastructure.
- Library.
- Configuration.

Su navegación está en `src/components/Sidebar.tsx`; las páginas nuevas incluyen `src/aster/Home.tsx`, `src/pages/Agents.tsx` y `src/pages/Library.tsx`. La interfaz usa un proveedor de estado propio (`src/aster/core.tsx`) y llama a la API de mismo origen `/core/*`.

Esta rama es el candidato más completo para las funciones AsterForge que se inspeccionaron, pero no es una arquitectura final: el backend sigue usando SQLite y la integración OpenHands implementada en ese núcleo es de texto con herramientas vacías. No se debe promover el branch completo sin resolver esos límites.

### 2.4 Interfaz autónoma en `forge/web`

`design-preview` añade una aplicación web autónoma en `forge/web`, con su propio `main.tsx`, `index.html`, hojas CSS, módulos de pantalla y manifiesto/lockfile. Su modelo de trabajo no equivale a la SPA raíz ni a la aplicación completa de Canvas. La rama está divergida y atrasada respecto a las otras ramas candidatas; no es seguro hacer merge completo.

El archivo rastreado `forge/web/.env.production` de esa rama contiene dos variables `VITE_*` de origen público. La inspección de ese archivo no encontró cadenas con el patrón habitual de tokens privados, pero no sustituye un escaneo integral de secretos del historial.

### 2.5 Recursos gráficos

Las ramas `asterforge-aaa-final` y `asterforge-production-final` añaden recursos de marca en `public/aster/`, SVG de respaldo, modelos `.glb` y vistas `.webp` para módulos de agentes. Son candidatos a conservar. Antes de borrar o moverlos debe verificarse cada importación, referencia CSS y URL generada.

## 3. Backends, motores y persistencia

No hay un único backend central en el estado inspeccionado. Se identifican, como mínimo, los siguientes límites:

### 3.1 Adaptadores y servicios OpenHands

- `src/api/agent-server-adapter.ts` y otros módulos de `src/api/` forman parte de la integración upstream de Canvas.
- `forge/private/engine.ts` usa el SDK TypeScript de OpenHands en un proceso privado y espera `AGENT_SERVER_URL` y `AGENT_SERVER_KEY`.
- `forge/private/core/openhands.mjs`, añadido en la rama de producción, ofrece otro adaptador. Exige un Agent Server loopback y autenticado; el agente configurado usa `tools: []` y se describe como integración de texto, no como sustituto de todas las herramientas de Canvas.

Son adaptadores distintos y no deben fusionarse por coincidencia de nombre. Se debe elegir uno por límite de ejecución y conservar la compatibilidad del cliente upstream.

### 3.2 API PostgreSQL heredada

`forge/private/api.ts` usa el paquete `pg` y `DATABASE_URL`. Lee/escribe las tablas `forge_users`, `forge_agents` y `forge_runs` declaradas en `forge/private/001.sql`. La autenticación de esta API usa un token Bearer aleatorio cuyo digest se guarda en PostgreSQL. El archivo implementa un conjunto reducido de rutas de usuario, agentes y ejecuciones; la documentación heredada señala que la creación de ejecuciones permanece bloqueada hasta disponer de aislamiento/worker.

Este esquema no representa toda la persistencia que necesita la SPA de AsterForge.

### 3.3 Servicio de evidencia PostgreSQL / Neon

La documentación de entregas del repositorio describe otro servicio de evidencia basado en PostgreSQL/Neon, con un esquema propio y código bajo `forge/private/service.mjs`. Esta revisión no se conectó a Neon ni consultó o cambió sus tablas. La documentación también advierte que ese servicio y el resto de los motores son límites distintos.

No se deben reutilizar sus tablas para cuentas, misiones o eventos sin un mapa de datos, migración y pruebas de staging explícitos.

### 3.4 ASTER CORE en la rama de producción

`forge/private/core/server.mjs` sirve el build estático y la API `/core/*`. En el arranque inspeccionado se liga a `127.0.0.1:4190`, crea el directorio de estado `~/.asterforge` (o `ASTER_STATE_DIR`) y abre `core.sqlite`.

`forge/private/core/core.mjs` utiliza `node:sqlite` (`DatabaseSync`) y aplica migraciones secuenciales hasta `user_version=10`. Incluye cuentas, sesiones, agentes, misiones, eventos, flujos y registros relacionados. Esto es persistencia SQLite, no PostgreSQL/Neon.

El servidor incorpora cookies HTTP-only, controles de origen/host, límites de solicitudes y eventos SSE. El modelo local por defecto usa Ollama en loopback (`127.0.0.1:11434`). La documentación de la propia rama señala que el archivo SQLite no está cifrado por la aplicación.

### 3.5 Ejecución aislada y wallet

- `forge/isolate/` contiene un runtime QuickJS/WASM independiente.
- `forge/private/core/sandbox.mjs` restringe la ejecución Docker a imágenes configuradas por digest, sin red ni volúmenes del host, con límites de recursos. La documentación de producción declara que el daemon Docker real no se demostró en esa ronda.
- El backend de Core valida desafíos y firmas Ed25519 Solana; la integración real con la extensión Phantom no se declara probada en la documentación inspeccionada.

No debe presentarse el sandbox Docker o la conexión Phantom como verificados en producción.

## 4. Manifiestos, configuraciones y archivos

Hay varios entornos de dependencias con manifiestos y locks propios:

- Raíz: `package.json` y `package-lock.json`.
- API PostgreSQL heredada: `forge/private/package.json` y `forge/private/package-lock.json`.
- Runtime aislado: `forge/isolate/package.json` y `forge/isolate/package-lock.json`.
- La rama divergente `design-preview` añade otro manifiesto y lockfile para `forge/web`.

Se deben mantener separados solo cuando exista una frontera real de runtime; no se deben mezclar locks por conveniencia.

Otros hallazgos:

- El nombre del paquete raíz continúa siendo `sandbox-workspace`, no `asterforge`.
- `main` rastrea `dist/`; las ramas funcional/AAA/producción lo eliminan. El build generado no debe ser la fuente del producto.
- `main` conserva dos configuraciones Vite y scripts de test/build que deben quedar alineados.
- La raíz de `main` y la rama `asterforge-production-final` no contienen `render.yaml` ni `Dockerfile` en la raíz.
- `.env.sample` y `forge/private/.env.example` son ejemplos; no se han mostrado sus valores como credenciales.

## 5. Lectura comparativa de ramas

- `asterforge-functional-final` es un avance incremental de tres commits respecto a `main`; añade el núcleo funcional, páginas Agentes/Library y pruebas de UI para AsterForge.
- `asterforge-aaa-final` añade dos commits más sobre la funcional, con recursos visuales y escenas 3D.
- `asterforge-production-final` añade tres commits adicionales sobre AAA: más endpoints/controles de seguridad, artefactos, backups, pruebas de seguridad y documentación de bloqueos.
- `design-preview` aporta módulos adicionales de la web autónoma `forge/web`, pero está divergida y no equivale a la rama funcional/AAA/producción.

La selección debe hacerse por capacidad probada y no por nombre “final” ni por fecha del último commit.

## 6. Bloqueos antes de consolidar

1. **Persistencia:** el núcleo más completo usa SQLite, mientras la base desplegada/descrita usa PostgreSQL/Neon. No existe aún una migración comprobada entre ambos modelos.
2. **OpenHands:** se conserva el código upstream, pero la SPA personalizada y la aplicación React Router compiten como entradas; además hay dos adaptadores OpenHands distintos.
3. **Frontend duplicado:** la SPA raíz y `forge/web` son aplicaciones diferentes. La segunda no debe convertirse en una tercera aplicación operativa.
4. **Build:** dos configuraciones Vite y dependencias relacionadas con el build upstream necesitan una prueba limpia de instalación y compilación antes de mover archivos.
5. **Seguridad:** no se ejecutó en esta auditoría un escaneo completo del historial, un `npm audit` actual ni el análisis de dependencias Python.
6. **Pruebas reales:** no se ejecutaron instalación, build, typecheck, suites, arranque de servidor, tests de navegador ni sandbox en un host de trabajo conectado al repositorio.
7. **Despliegue:** no se creó configuración Render ni se desplegó. La raíz no contiene `render.yaml` ni `Dockerfile` en la revisión examinada.

## 7. Decisión técnica provisional

La base de trabajo recomendada es preservar el árbol upstream y usar la SPA AsterForge de `asterforge-production-final` como fuente de funcionalidades a recuperar, no como un reemplazo ciego de `main`. Se deben portar las funciones faltantes de forma selectiva a una sola entrada y conservar adaptadores OpenHands que sigan siendo necesarios.

El backend definitivo deberá tener un único contrato de aplicación y persistencia PostgreSQL compatible con Neon. Antes de adoptar el modelo de Core habrá que mapear usuarios, sesiones, agentes, runs, eventos, flujos, artefactos, auditoría y wallet a tablas Postgres y probar migraciones en staging. No se debe apuntar el código SQLite a la base Neon actual.

Esta decisión es una conclusión de auditoría estática, no una declaración de fase completada.
