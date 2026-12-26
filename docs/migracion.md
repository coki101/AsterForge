# AsterForge — estrategia de consolidación y migración

**Fecha de auditoría:** 26 de diciembre de 2026  
**Base examinada:** `main` en `507f62dedd116610853e29292ba43bb6a1182573`  
**Referencia de recuperación:** `recovery/pre-cleanup-2026-12-26`

## 1. Principios no negociables

- Mantener el repositorio y la marca AsterForge.
- Conservar las ramas de trabajo originales hasta que la integración y la recuperación estén verificadas.
- Preservar el código upstream de OpenHands/Agent Canvas, sus licencias y atribuciones.
- No ejecutar migraciones sobre Neon ni escribir en bases reales durante la consolidación.
- No borrar funciones, pruebas, assets ni servicios hasta trazar sus importaciones, rutas y consumidores.
- Una sola SPA operativa, un solo contrato de backend y una sola autoridad de persistencia para los datos de producto.
- Los procesos de inferencia, Agent Server y sandbox pueden seguir siendo servicios separados cuando su aislamiento técnico lo requiera.
- No usar GitHub Actions ni crear/desplegar servicios Render en esta fase.

## 2. Fuente de funcionalidades

| Capacidad | Evidencia actual | Decisión de migración |
|---|---|---|
| OpenHands Canvas | `src/routes`, `src/components`, `src/api`, stores y hooks | Conservar; reusar adaptadores/componentes necesarios desde la SPA unificada |
| Home y Command Center | `src/aster/Home.tsx`, `src/pages/Dashboard.tsx` en la rama de producción | Portar con sus llamadas de servicio reales |
| Neural Chat / conversaciones | `src/pages/Conversations.tsx` y adaptadores OpenHands | Unificar la experiencia y elegir un solo camino de conversación |
| Agent Builder | `src/pages/Agents.tsx` | Conservar perfiles, validación y permisos; vincularlos a los IDs definitivos |
| AI Flows | `src/pages/Automations.tsx` y APIs upstream de Automation | Conservar flujos; definir si el scheduler pertenece al backend o a Automation Server |
| Infrastructure | `src/pages/Backends.tsx` y backend registry upstream | Unificar la pantalla con selección/health de Agent Server y Ollama |
| Library | `src/pages/Library.tsx` y artefactos de Core | Conservar lectura, descarga, autorización y borrado por propietario |
| Configuration | `src/pages/Settings.tsx` y settings-service upstream | Unificar sin duplicar configuraciones de modelo, seguridad y preferencias |
| Phantom Wallet | Core wallet challenge/signature | Mantener solo tras prueba real de Phantom y revisión de propiedad/nonce |
| Ejecución aislada | QuickJS y Docker digest-pinned | Mantener QuickJS; Docker permanece deshabilitado hasta demostrar el daemon y las políticas |

La implementación de `forge/web` en `design-preview` se trata como fuente auxiliar de piezas visuales o de flujo, no como una aplicación que vaya a seguir desplegada junto a la SPA raíz.

## 3. Modelo de backend y persistencia

### 3.1 Elegir un contrato

Se debe definir un contrato canónico para:

- cuentas, identidad, sesiones y revocación;
- agentes y versiones de perfiles;
- conversaciones/misiones, estados, cancelación y reintentos;
- eventos y streaming;
- flujos y programación;
- artefactos, descargas y registros de ejecución;
- conexiones a Agent Server y proveedores de inferencia;
- wallet, desafíos y auditoría.

No se deben mantener en paralelo endpoints funcionalmente equivalentes de `forge/private/api.ts`, `forge/private/service.mjs` y `forge/private/core/server.mjs` como si compartiesen modelo de datos.

### 3.2 PostgreSQL/Neon: migración explícita

La API Postgres mínima actual (`forge_users`, `forge_agents`, `forge_runs`) no cubre todo el modelo de Core. Core utiliza SQLite y tablas adicionales, además de IDs y tiempos con tipos distintos.

Antes de tocar datos reales se requiere:

1. Inventariar el esquema de Neon desde una copia de staging autorizada y determinar qué servicio/usuario lo consume.
2. Diseñar tablas Postgres para el contrato unificado, sin reutilizar a ciegas las tablas existentes.
3. Definir correspondencias y reglas para UUID/text, timestamps, estados, ownership, eventos y artefactos.
4. Crear migraciones idempotentes probadas contra una base Postgres desechable.
5. Implementar export/import verificable con conteos, hashes, restricciones de propietario y reconciliación de errores.
6. Ejecutar una prueba de migración y rollback en staging aislado.
7. Solo después, programar la transición del servicio con backup y ventana de mantenimiento autorizada.

**No ejecutar estos pasos sobre la instancia Neon actual durante este prompt.**

## 4. Unificación de frontend

- Mantener una sola entrada de aplicación, navegación y proveedor de sesión.
- Elegir entre el router de Canvas y el router SPA actual después de verificar dependencias, rutas de conversación, terminal, browser, files, settings y automations.
- Integrar las ocho secciones requeridas en la navegación común.
- Reutilizar componentes/adaptadores OpenHands mediante imports explícitos; no mantener una segunda SPA para conservar funciones que pueden ser módulos.
- Resolver `vite.config.js` frente a `vite.config.ts` y los scripts npm de manera reproducible.
- Eliminar `forge/web` del árbol operativo solo cuando se hayan migrado sus capacidades útiles y se confirme que no hay enlaces/consumidores externos.
- Mantener pruebas de navegación y accesibilidad para cada ruta integrada.

## 5. Unificación del backend y límites de ejecución

El backend web debe ser el único punto de entrada para auth, agentes, conversaciones, misiones, flujos, historial, persistencia, streaming y wallet. Las funciones de proveedor se mantienen como adaptadores:

- Ollama como inferencia local, con endpoint no configurable por peticiones de usuario.
- OpenHands Agent Server como motor autorizado; credentials, workspace y herramientas se definen en configuración del operador y no en el payload del navegador.
- Automation Server cuando sea necesario para scheduling; no crear un scheduler competidor sin una decisión explícita.
- QuickJS como sandbox limitado; Docker solo con imagen por digest, sin red ni volúmenes, con límites y prueba real.
- Las fuentes de evidencia, si se conservan, deben pasar por adaptadores de alcance fijo y autorización explícita.

La API no debe aceptar destinos, credenciales, herramientas, rutas de workspace o endpoints arbitrarios suministrados por el navegador.

## 6. Dependencias y configuración

- Unificar la estrategia de package manager y versión de Node compatible con OpenHands y Core.
- Mantener lockfiles separados únicamente para procesos realmente independientes (p. ej., runtime aislado).
- Quitar artefactos generados rastreados (`dist/`) después de demostrar build desde clon limpio.
- Alinear configuración Vite/React Router, Vitest y TypeScript.
- Conservar `.env.sample`/ `.env.example` como documentación de nombres de variables, nunca valores secretos.
- Validar `.env.production` y cualquier variable `VITE_*`: los valores compilados al cliente son públicos.
- No añadir por defecto SDKs comerciales o servicios externos de pago.

## 7. Limpieza condicionada

Candidatos identificados, no autorizaciones de borrado:

- `dist/` rastreado en `main`: generar de nuevo y eliminar solo tras verificar el build.
- SPA `forge/web` de la rama divergente: retirar del runtime tras trasladar las funciones necesarias.
- Configuración Vite duplicada: retirar una solo después de comprobar el build de la aplicación unificada y la ruta upstream.
- Backend SQLite de Core: retirar o convertir a adaptador transitorio solo después de migrar sus capacidades y datos de prueba al contrato Postgres.
- APIs Postgres heredadas: retirar solo tras portar endpoints y consumidores y comprobar la no regresión.
- Tests y fixtures: conservar; no tratar mocks o datos de prueba como datos de producción.

## 8. Puertas de validación antes de main

La integración no está autorizada hasta que se documenten resultados reales de:

- clon limpio y `npm ci` reproducible;
- build del frontend unificado;
- typecheck de todos los módulos incluidos;
- suites existentes y nuevas, sin sustituir resultados por mocks;
- arranque del backend con PostgreSQL desechable;
- health, autenticación, permisos por propietario, rutas, streaming y persistencia;
- integración OpenHands con configuración local autorizada;
- sandbox QuickJS; Docker si se declara habilitado;
- Phantom real si se mantiene la opción;
- auditoría actual de dependencias raíz, procesos privados y runtime aislado;
- escaneo de secretos del árbol y del historial;
- verificación de recursos gráficos y rutas estáticas;
- prueba de restauración desde la rama de recuperación y de conservación de las ramas originales.

Los tests históricos anotados en `docs/avance.md` y los informes guardados en ramas anteriores no sustituyen una ejecución reproducida sobre el commit candidato.

## 9. Estado en esta revisión

Se completó inventario estático y comparación de ramas, y se creó una rama de recuperación verificada. Se creó una rama de auditoría para documentar los hallazgos. No se ejecutó instalación, build, typecheck, test, arranque local, auditoría npm/Python ni conexión a Neon desde este entorno. Por ello, no se autoriza el fast-forward/merge a `main` en esta revisión.
