# ASTERFORGE — arquitectura, operación y seguridad
**Candidato de validación, no versión certificada ni desplegada.** 26 de diciembre de 2026.

## Modos y arquitectura

| Modo | Componentes | Estado |
|---|---|---|
| Web Mode | Frontend estático, sin núcleo | Render existente permanece en la rama anterior. No hay conversación ni cuentas del núcleo desde el sitio estático. |
| Local Mode | UI Vite compilada + Node 24 HTTP/SQLite + Ollama loopback | Probado con inferencia real CPU, navegador y almacenamiento desechable. |
| Self-hosted Mode | Mismo núcleo en un host autorizado, proxy TLS, HTTPS exacto | Política implementada y probada por integración; no existe host remoto autorizado validado. |

El navegador usa la API de mismo origen `/core/*`, cookies de sesión HTTP-only y SSE. Ollama está limitado a loopback. El adaptador opcional OpenHands usa SDK TypeScript y Agent Server autenticado local (herramientas vacías). Cada misión conserva los perfiles y contexto, y produce eventos derivados de sus trabajos. SQLite (migraciones 001–010) guarda usuarios, sesiones, agentes, ejecuciones, eventos, flujos, permisos de acciones sensibles, borradores y auditoría. El worker limita concurrencia y duración y marca trabajos en curso al reiniciar. Los borradores del modelo nunca son instrucciones de herramientas ni escrituras al sistema de archivos. El ejecutor QuickJS usa un worker desechable con WASM, memoria y tiempo limitados. Docker es opcional, con imagen local fijada por digest y política sin red. No es un orquestador autónomo con acceso general a repositorios o shells.

El Canvas upstream, el servicio de evidencia PostgreSQL Neon, `forge/web` y el companion Python se mantienen separados. No asumir que sus cuentas o sus datos son intercambiables. Unificar identidades y persistencia requiere una migración PostgreSQL específica validada en staging sin afectar el servicio existente.

## Instalación, operación y administración

1. Seguir [ASTERFORGE CONNECT](ASTERFORGE-CONNECT.md), instalar Node 24 y Ollama oficialmente. `node forge/companion/connect.mjs check`, `install`, `start`; abrir http://127.0.0.1:4190. Descargar un modelo de la lista con `pull <modelo> --confirm` después de arrancar Ollama. CONNECT no es un instalador binario firmado ni un servicio del sistema.
2. En Infrastructure verificar modelo y recursos. No usar modelos cloud, claves comerciales ni exponer las interfaces Ollama/Agent Server. Si el operador ya arrancó Ollama, CONNECT no controla sus parámetros: verificar que escucha en loopback y que la nube no esté habilitada.
3. Crear perfiles privados; elegir entre secuencial, paralelo o coordinado (requiere ASTER CORE). Para resultados de código, usar la opción de borrador estructurado y al Developer con Ollama directo. Revisar contenido en Library y autorizar explícitamente la ejecución. El Test Engineer del modelo propone/revisa; no ejecuta herramientas autónomamente. El ejecutor reporta el estado real de la prueba.
4. Sign out revoca la sesión. Exportar antes de eliminar cuenta. El archivo activo no se cifra por la aplicación: utilizar cifrado de disco y permisos del dueño del equipo. No incluir claves, seeds, datos personales ni contenido sensible en prompts o archivos.
5. Para modo opcional OpenHands, instalar la versión y constraints documentadas por el proyecto y habilitar únicamente con `ASTER_ENGINE=openhands`, `ASTER_AGENT_SERVER_URL=http://127.0.0.1:<puerto>`, `ASTER_AGENT_SERVER_KEY` secreta en entorno local y `ASTER_AGENT_SERVER_WORKSPACE` absoluto, dedicado y sin secretos. El contexto de Ollama debe admitir 16384 tokens. No habilitar para producción mientras la auditoría Python tenga avisos.
6. Autohospedado: servidor interno en 127.0.0.1:4190, proxy TLS operado por un administrador con Host exacto, `ASTER_MODE=self-hosted`, `ASTER_PUBLIC_ORIGIN=https://<host>`. Las cookies son Secure y se activa HSTS. Registro denegado salvo habilitación explícita del operador; ejecución de código denegada remotamente. No se confían encabezados X-Forwarded. No existe un despliegue remoto validado. Las políticas no sustituyen un firewall, certificados, actualizaciones ni auditoría de la infraestructura.

### Copia y restauración
Conservar una copia privada antes de actualizar versiones. La herramienta usa la API online de SQLite y verifica integridad, no copiar el archivo WAL a mano:
```sh
node forge/private/core/backup.mjs ~/.asterforge/core.sqlite /ruta/privada/core-backup-2026-12-26.sqlite
```
El destino debe ser inexistente; permisos 0600 fuera de Windows. Restaurar **con CONNECT detenido** en un directorio de estado nuevo, copiando el respaldo como `core.sqlite`; arrancar con `ASTER_STATE_DIR` apuntando a ese directorio. No sobrescribir original ni dejar archivos WAL de otra base. Comprobar sesión, perfiles, misiones, borradores y exportación. La prueba automatizada ha comprobado una copia con WAL y restauración. Retener y borrar copias conforme a la política del operador.

### Controles y límites
- Origen/Host exactos, no CORS abierto, límites de solicitudes/colas/SSE/almacenamiento, sesión revocable, scrypt, hash de token, permisos por propietario, auditoría y descarga de borradores como octet-stream.
- Validación de nombre de archivo relativo, tamaño, caracteres, colisiones y contenido; nunca se usa el path del modelo como ruta del host.
- QuickJS: sin API del host; 12 MiB de memoria de VM, límites de pila y tiempo, máximo 24 KB de entrada; no ejecuta Node, Python ni TypeScript. Docker: sin red/montajes, no root, sin capacidades, límites de RAM/CPU/PIDs/tiempo; **sin demostración real del daemon en esta ronda**.
- La vinculación de wallet y Ed25519 se prueba criptográficamente; la extensión Phantom real no se ha probado. No transacciones, CA o enlace BUY-IN oficiales inventados.

## Validación reproducible
```sh
npm ci --ignore-scripts
npm ci --prefix forge/isolate --ignore-scripts
npm run typecheck
npm run test:run
npm run test:core
npm run build
npm audit
npm audit --prefix forge/private
npm audit --prefix forge/isolate
```
En un host con Chromium/Playwright y un núcleo local desechable iniciado, ejecutar `python forge/core-browser.py`, `python forge/visual-browser.py` y `python forge/visual-a11y.py` (AXE_JS apunta a una copia instalada de axe-core). Las pruebas de transporte controladas no equivalen a inferencia real. Con Ollama local y modelo instalado, `node forge/live-core.mjs` ejecuta la validación real de perfiles y coordinación; `node forge/live-openhands.mjs` requiere además el servidor configurado. No subir informes brutos de conversaciones privadas. Véase el registro de entregas.

## Release gate y Render

No hacer merge en main, etiqueta definitiva ni despliegue mientras los requisitos obligatorios sigan pendientes. El Render público existente utiliza design-preview y el API de evidencia también. Se comprobó su configuración y el esquema de Neon sin modificar datos; el nuevo núcleo utiliza SQLite y no debe conectarse a esas tablas arbitrariamente. Render Free no proporciona un host permanente de inferencia local. Preservar el servicio actual, no abrir Ollama ni Agent Server y no activar facturación. No usar Actions.

Bloqueos: dependencias históricas Canvas (4 altas y 13 moderadas); audit de OpenHands Python (9 avisos reportados entre orjson y pillow, sin fix_version comunicado); integración Neon del nuevo núcleo; ejecución Docker real; Phantom extensión real; validación física de GPU y dispositivos; instalador gráfico multiplataforma, herramientas autónomas con permisos por agente y DAG arbitrario. La validación no certifica seguridad absoluta ni fotorrealismo AAA.

### Ampliación: parche de recuperación Canvas
Se ejecutó `npm audit fix --ignore-scripts --no-fund` en la copia de trabajo aislada de Canvas, sin `--force`. De 17 avisos (4 altos) pasó a 14 (1 alto, 13 moderados); `npm run build`, `npm run build:lib` y cuatro archivos de regresión (38 pruebas) pasaron. El aviso restante alto se sitúa en tar (dependencia de electron-builder/node-gyp). No forzar una actualización mayor no validada de la cadena de empaquetado. El parche reproducible modifica exclusivamente el lockfile de la revisión histórica; **no** el lockfile de la aplicación actual. Desde el worktree de Canvas recién recuperado y limpio:
```sh
git apply --check --unidiff-zero ../AsterForge/forge/companion/patches/canvas-8949786-security.patch
git apply --unidiff-zero ../AsterForge/forge/companion/patches/canvas-8949786-security.patch
npm ci --ignore-scripts
npm run make-i18n
npm run build
npm run build:lib
npm audit
```
Ajustar el path al clon original. No publicar la aplicación de escritorio hasta completar auditoría y empaquetado; el estado NO GO no cambia.
