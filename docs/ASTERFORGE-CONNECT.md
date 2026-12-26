# ASTERFORGE — instalación local de ASTER CORE

## Estado de esta rama
La nueva interfaz de `main` se conserva en su estructura, estilo, escena y navegación; sus datos de ejemplo se excluyen de la aplicación y se conservan como fixture de prueba. El backend local es independiente del servicio PostgreSQL de comprobaciones públicas y del Canvas original. No requiere APIs comerciales. **No es una certificación de producción ni un despliegue Render.**

## Requisitos
Node.js 24 LTS (incluye SQLite), npm, Git y [Ollama](https://ollama.com/download) instalados desde sus distribuciones oficiales gratuitas. No hace falta tarjeta ni clave API. El motor y el navegador se ejecutan en el mismo equipo autorizado. No publicarlos en Internet ni abrir los puertos 4190 o 11434. Un equipo de 8 GB de RAM puede empezar probando Qwen 2.5 0.5B–3B según memoria disponible; los modelos mayores requieren más recursos. El tamaño real y licencias dependen del modelo. La descarga puede consumir varios GB.

### Windows (PowerShell)
```powershell
git clone -b asterforge-functional-final https://github.com/coki101/AsterForge.git
cd AsterForge
node forge/companion/connect.mjs check
node forge/companion/connect.mjs install
node forge/companion/connect.mjs start
```
### macOS / Linux (Terminal)
```sh
git clone -b asterforge-functional-final https://github.com/coki101/AsterForge.git
cd AsterForge
sh forge/companion/connect.sh check
sh forge/companion/connect.sh install
sh forge/companion/connect.sh start
```
Abrir http://127.0.0.1:4190. Si Ollama ya está iniciado, CONNECT lo reutiliza y no lo detiene. Si lo inicia, Ctrl+C detiene los procesos que lanzó. La aplicación sigue mostrando el estado offline si Ollama no se encuentra.

En otra consola, con Ollama iniciado:
```sh
node forge/companion/connect.mjs status
node forge/companion/connect.mjs pull qwen2.5:3b --confirm
```
El instalador ofrece comandos de comprobación, instalación del frontend y descarga del modelo; el binario de Ollama se instala desde la distribución oficial. Para actualizar, detener el servicio, hacer `git pull --ff-only` de la rama y repetir `install`; para desinstalar, detenerlo y eliminar el clon (no elimina datos). Exportar primero mediante Configuration; la eliminación de cuenta borra datos de la cuenta en el SQLite activo. La base local se guarda en `~/.asterforge/core.sqlite` o en `ASTER_STATE_DIR`; proteger su acceso y copia. No hay recuperación por correo. Las sesiones duran siete días, revocables. Los datos no están cifrados en reposo; usar cifrado de disco del sistema. El agente no debe recibir credenciales.

## Operación
1. Crear cuenta privada. Hay diez perfiles especializados preconfigurados; son plantillas de instrucciones, no elementos activos inventados.
2. En Infrastructure verificar estado, modelos instalados, CPU y RAM; la VRAM mostrada es la reportada por Ollama para modelos cargados, no capacidad total.
3. En Agent Builder seleccionar un modelo realmente instalado, configurar instrucciones y memoria manual, guardar.
4. En Neural Chat elegir entre uno y cinco agentes en orden. Cada uno recibe el objetivo y la salida previa acotada. Las conversaciones se pueden continuar; se conservan las versiones de los perfiles dentro de la misión. El motor genera texto, no ejecuta herramientas autónomamente. Dos trabajos concurrentes como máximo, 10 en cola por cuenta, contexto 4096, salida 1024 tokens/paso, máximo cinco minutos de ejecución por misión. Eventos SSE y resultados se guardan en SQLite. Stop cancela la petición Ollama y la misión; reintento explícito crea una nueva ejecución. El worker marca ejecuciones interrumpidas como fallidas al reiniciar.
5. AI Flows ejecuta misiones programadas mientras el equipo está encendido. Pausa, ejecución manual y borrado. Library descarga resultados y permite ejecutar código separado y aprobado.
6. Configuration exporta datos, revoca sesión y elimina cuenta. Phantom solo conexión/desconexión hasta tener validación específica.

## Ejecución aislada opcional
Instalar Docker Engine o una implementación gratuita compatible. El operador debe leer y aprobar las imágenes, descargarlas y configurar un digest inmutable localmente. **No se descarga ni ejecuta una imagen por una petición web.** Configurar antes de arrancar CONNECT:
- `ASTER_SANDBOX_PYTHON`: imagen de Python que incluya `/usr/local/bin/python`, referencia con digest SHA-256.
- `ASTER_SANDBOX_NODE`: imagen Node 24 compatible con `/usr/local/bin/node`, referencia con digest SHA-256.

Library → Isolated code execution: elegir Python, JavaScript o TypeScript (sintaxis borrable de Node 24), revisar código, marcar autorización, ejecutar. El worker usa Docker sin red ni montajes del host, sistema de archivos raíz de solo lectura, tmpfs de 16 MiB, usuario no root, sin capacidades, sin privilegios nuevos, 128 MiB RAM, 0.5 CPU, 32 procesos, 15 segundos, salida acotada. Si Docker o la imagen no están disponibles, devuelve error 503; no hay ejecución en el anfitrión como alternativa. No ejecutar código de terceros en un host con credenciales sensibles; el aislamiento de Docker depende de la seguridad del host/daemon. Esta vía no instala dependencias, no clona repositorios y no publica en GitHub.

## Recuperar OpenHands Canvas
El commit de `main` 507f62d sustituye dependencias/configuración originales por las del dashboard importado, mientras conserva el código upstream. Para evitar mezclar React, Vite y dependencias incompatibles, se mantiene una vía reproducible para recuperar el árbol original en una copia de trabajo separada:
```sh
sh forge/companion/recover-canvas.sh
cd ../asterforge-canvas
npm ci --ignore-scripts
npm run make-i18n
npm run build
npm run build:lib
```
En Windows, usar los comandos Git equivalentes `git fetch origin 8949786d773f4cc8ba7c611a3699727fbced5f06` y `git worktree add --detach ../asterforge-canvas 8949786d773f4cc8ba7c611a3699727fbced5f06`. Este commit conserva el árbol compatible y Studio más reciente de design-preview. No se retira ni altera el API de evidencia existente (Neon/PostgreSQL), forge/web ni el companion SDK existente. El nuevo núcleo SQLite habla directamente con Ollama; OpenHands SDK/Agent Server permanecen disponibles por su vía original, todavía no están integrados como herramienta autónoma en las misiones nuevas.

## Pruebas
```sh
npm run typecheck
npm run test:run
npm run test:core
npm run build
npm audit
# Con navegador Chromium instalado y en ejecución un Core desechable sin Ollama:
python forge/core-browser.py
```
Las pruebas del núcleo usan dobles de transporte explícitos para verificar protocolo y cancelación, no prueba de inferencia real. Para validación de inferencia instalar Ollama, descargar un modelo, ejecutar una misión y conservar el reporte. Una auditoría de seguridad y una misión con código real ejecutado en contenedor requieren el host autorizado con Docker/Ollama. No se ha conectado este núcleo a Neon ni a un equipo remoto, no se ha publicado una instancia ni se ha probado Phantom real. La interfaz web publicada anterior permanece sin cambios.
