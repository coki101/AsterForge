# AsterForge — depuración profunda y recuperación de base

**Fecha:** 26 de diciembre de 2026  
**Base examinada:** `main` — `507f62dedd116610853e29292ba43bb6a1182573`  
**Referencia upstream conservada:** `eac4f8fd320e716a046b2b8fd8404c81e3239603` (OpenHands Agent Canvas, commit base previo a AsterForge)

## Objetivo

Retirar la capa de prototipo que sustituyó la entrada raíz de OpenHands, restaurar la configuración original y dejar el código de AsterForge que sí contiene servicios y pruebas en `forge/` para recuperarlo de forma selectiva. No es un borrado del proyecto ni un reinicio de su historial.

## Diagnóstico demostrado

Desde el commit upstream `eac4f8fd320e716a046b2b8fd8404c81e3239603` hasta el `main` auditado se acumularon 22 commits y 81 archivos cambiados. La capa de prototipo alteró piezas centrales de la aplicación:

- `package.json` pasó de `@openhands/agent-canvas` con el conjunto de scripts upstream (stack local, React Router, build de aplicación/biblioteca, tests, lint, E2E y desktop) a `sandbox-workspace` con cinco scripts Vite/Vitest.
- El manifiesto redujo drásticamente las dependencias de Canvas: desaparecieron dependencias esenciales como React Router, cliente TypeScript OpenHands, extensions, React Query, i18n, terminal, Monaco, Markdown, telemetría y utilidades de runtime.
- `package-lock.json` pasó de 734.029 bytes a 165.827 bytes: se reemplazó el lock reproducible de Canvas por el de la SPA simplificada.
- `tsconfig.json` dejó de incluir los tipos generados por React Router, los alias de módulos del proyecto y las rutas `.server/.client`; se limitó a `src/`.
- Se añadió `index.html → src/main.tsx → src/App.tsx` y una segunda configuración `vite.config.js`, mientras se mantenía el `vite.config.ts` original de React Router/Canvas. Así coexistían dos entradas y dos estrategias de build.
- Se añadió una SPA propia con cinco páginas de dashboard, conversaciones, automatizaciones, backends y settings, una barra lateral alternativa, gráficos 3D y un conjunto de datos mock. Esa aplicación no era el runtime real de OpenHands.
- El README sustituyó la guía de instalación/operación original por afirmaciones visuales y estadísticas de un bundle compilado.

Este patrón explica por qué una limpieza limitada a `dist/` era insuficiente: la raíz de la aplicación, su manifiesto de dependencias, su configuración de TypeScript y su documentación habían sido reemplazados.

## Limpieza aplicada en esta rama

### Restaurado exactamente desde el commit upstream

- `package.json`
- `package-lock.json`
- `tsconfig.json`
- `src/index.css`

Se restauraron sus blobs originales desde `eac4f8fd320e716a046b2b8fd8404c81e3239603`, no se reescribieron a mano ni se inventó un lockfile nuevo.

### Retirada la SPA mock que había sustituido la entrada raíz

- `index.html`
- `vite.config.js`
- `src/main.tsx`
- `src/App.tsx`
- `src/pages/`
- `src/data/`
- `src/test/`
- `src/types/index.ts` (solo el archivo agregado; se conserva el resto de `src/types/`)
- componentes raíz añadidos exclusivamente por el prototipo: `AuroraBackground.tsx`, `GlassCard.tsx`, `Layout.tsx`, `ParticleField.tsx`, `Scene3D.tsx`, `Sidebar.tsx`

Los componentes originales de Canvas dentro de subdirectorios de `src/components/`, los tipos del Agent Server, rutas, stores, APIs y pruebas upstream se conservan.

### Retirados artefactos y bootstrap obsoleto

- `dist/`: artefacto compilado; se volverá a generar desde el código fuente.
- `INSTALL-ASTERFORGE-COMPLETO.sh`: el script escribía encima de archivos de la aplicación con bloques `cat >`, creaba datos mock y terminaba como instalador incompleto.

### Documentación

- Se recuperó la README upstream, se cambió su encabezado a ASTERFORGE y se añadió una nota transparente sobre el alcance real de `forge/`.
- Se conserva el registro de entregas y se enlazan la auditoría y el plan de migración.
- Esta depuración se documenta aquí sin afirmar que se hayan ejecutado tests o builds.

## Conservado deliberadamente

- `src/` upstream, sus rutas React Router, adaptadores, componentes, hooks, stores, tipos y pruebas originales.
- `vite.config.ts`, `react-router.config.ts`, scripts de desarrollo, workflows y configuración original del proyecto.
- `forge/web/`, `forge/private/`, `forge/isolate/`, `forge/companion/` y las pruebas propias de esos componentes: son la implementación AsterForge separada, incluyendo la línea PostgreSQL/evidencia y experimentos de Studio que todavía se deben reconciliar.
- `docs/avance.md`, `LICENSE`, `AGENTS.md`, documentación upstream y recursos existentes.
- Las ramas `design-preview`, `asterforge-functional-final`, `asterforge-aaa-final` y `asterforge-production-final`. Sirven como fuentes de recuperación selectiva y no se borran.

## Qué NO significa este cambio

- No declara que `forge/web` ya esté integrado en la navegación Canvas.
- No convierte SQLite y PostgreSQL/Neon en un único esquema.
- No cambia ni migra datos de Neon.
- No elimina servicios externos ni modifica Render.
- No afirma que la aplicación esté ya compilada o probada.
- No integra nada en `main`.

## Validación pendiente antes de fusionar

En un clon limpio de esta rama, con Node 24 y el package manager fijado por el proyecto:

```bash
npm ci
npm run lint
npm test
npm run build
npm run build:lib
```

Después se debe verificar el flujo de arranque local de Canvas y contrastar el build independiente de Studio en `forge/`. Deben registrarse los resultados reales, sin reemplazarlos por evidencias históricas.

La fase siguiente de recuperación será seleccionar qué capacidades AsterForge de `forge/` y de `asterforge-production-final` se integran en Canvas, manteniendo un solo frontend operativo y definiendo un contrato de persistencia PostgreSQL antes de conectar Neon.


## 5. Segunda capa: depuración del backend Forge

La inspección de la interfaz confirma que `forge/web/config.ts` apunta al endpoint del Studio y `forge/web/remote.js` usa el contrato de `service.mjs`. Este servicio carga `002.sql` en el esquema `studio`, usa `queue.mjs` y `evidence.mjs` y expone cuentas, versiones, misiones, eventos, horarios y auditoría.

Se retiraron `forge/private/api.ts`, `forge/private/api.test.ts` y `forge/private/001.sql`: eran una primera API reducida (puerto local 4180) con tablas distintas en el esquema por defecto (`forge_users`, `forge_agents`, `forge_runs`). El único consumidor de la API era su test; el navegador y el servicio Studio actual no la importan. Además, su propia prueba documentaba que crear runs terminaba en HTTP 503. Mantener ambas APIs daba dos contratos y dos modelos Postgres para el mismo producto.

Se conserva `forge/private/engine.ts`: es un adaptador tipado al OpenHands Agent Server, aunque no está conectado al servicio Postgres actual. No se afirma que la integración de OpenHands esté activa en el Studio hasta diseñar y probar esa conexión.

Se actualizó `forge/private/.env.example` para reflejar las variables del servicio activo y se añadió `forge/private/README.md` con los límites de los componentes. Los valores secretos no se han añadido.


## 6. Eliminación de destinos de despliegue obsoletos

- `forge/web/config.ts` ya no apunta por defecto a `asterforge-evidence-api.onrender.com`; utiliza `VITE_API_ORIGIN` y, si está vacío, el mismo origen.
- `forge/web/index.html` ya no concede conectividad CSP al antiguo endpoint de Render. La política local permite el servicio Studio en loopback (`4181`) y el companion local (`4189`).
- `forge/companion/server.py` ya no autoriza el dominio antiguo de Render. El origen se configura mediante `ASTER_SITE_ORIGIN`; el valor predeterminado es `http://127.0.0.1:4411`.
- `forge/private/service.mjs` ya no asume un frontend de Render. Exige `SITE_ORIGIN` explícito, valida el formato/origen y solo admite HTTP en loopback o HTTPS.
- `forge/companion/README.md` describe el arranque local y ya no enlaza el sitio antiguo.
- Se añade `forge/web/.env.example` con el endpoint API local.

No se ha cambiado ningún servicio Render ni se han borrado datos. Los enlaces históricos en `docs/avance.md` se conservan como registro, no como configuración operativa.


## 7. Arranque local de la base recuperada

### Canvas upstream

Desde la raíz, con Node.js 24 o superior:

```bash
npm ci
npm run dev
```

Para compilar la aplicación y la biblioteca, los comandos vuelven a ser los scripts originales del manifiesto:
`npm run build` y `npm run build:lib`.

### AsterForge Studio separado

El Studio aún no se ha integrado en el router de Canvas. Su frontend, API y companion se ejecutan como procesos locales diferenciados.

1. Copiar `forge/web/.env.example` a `.env.local` en la raíz. Ese archivo está ignorado por Git. Su valor local público es `VITE_API_ORIGIN=http://127.0.0.1:4181`.
2. Copiar `forge/private/.env.example` a `forge/private/.env`; configurar `DATABASE_URL` con una base PostgreSQL local/desechable. Mantener `SITE_ORIGIN=http://127.0.0.1:4411`.
3. Arrancar la API desde la raíz con `node --env-file=forge/private/.env forge/private/service.mjs`.
4. Instalar la dependencia aislada, compilar y probar el frontend con `sh forge/build.sh`, y servirlo en loopback con `python -m http.server 4411 -b 127.0.0.1 -d forge/web/dist`.
5. Si se desea generación local, configurar `ASTER_SITE_ORIGIN=http://127.0.0.1:4411` en la terminal y ejecutar el companion según `forge/companion/README.md`.

Los valores `VITE_*` se compilan en archivos públicos y no pueden contener credenciales. `DATABASE_URL`, `SITE_ORIGIN` y las claves de Agent Server pertenecen únicamente al entorno del servidor. No conectar esta guía de desarrollo a Neon de producción.

El backend valida `SITE_ORIGIN` antes de abrir PostgreSQL y aplicar `002.sql`. En local solo admite HTTP de loopback; fuera de local exige HTTPS exacto. Los puertos de Ollama y companion se mantienen en loopback.

## 8. Estado de validación tras la depuración

Se comprobó por GitHub que:

- el manifiesto y el lockfile raíz conservan el nombre y la versión `@openhands/agent-canvas@1.57.0`, Node `>=24`, lockfile v3 y 58 dependencias directas coincidentes;
- el árbol mantiene `vite.config.ts`, `react-router.config.ts`, `src/root.tsx`, `src/routes`, `src/api`, componentes, tipos de Agent Server, pruebas upstream y workflows;
- no contiene los entrypoints y páginas de la SPA mock retirada, `dist/` ni `INSTALL-ASTERFORGE-COMPLETO.sh`;
- `forge/private/api.ts`, `api.test.ts` y `001.sql` ya no coexisten con el servicio Postgres Studio activo;
- el servicio Studio, la migración `002.sql`, queue, evidence, QuickJS, el adaptador OpenHands y el companion siguen presentes;
- el código operativo de Studio/companion ya no contiene enlaces a Render ni a la rama `design-preview`.

No se ejecutaron instalación, lint, test, build, base PostgreSQL ni navegador desde esta sesión. El resultado es una base depurada estáticamente, no una versión validada en ejecución. Esas pruebas son requisito antes de integrar en `main`.
