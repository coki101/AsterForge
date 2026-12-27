# AsterForge — asistente local

El companion es opcional: expone generación de texto local con OpenHands SDK + Ollama. Se liga exclusivamente a `127.0.0.1:4189`; no debe publicarse en Internet.

## Preparación

Requisitos: Node.js 24, npm, Python 3.12 y Ollama.

Desde la raíz del repositorio:

```bash
npm ci
cp forge/web/.env.example .env.local
cp forge/private/.env.example forge/private/.env
```

Edita `forge/private/.env` y configura `DATABASE_URL` con una base PostgreSQL local/desechable. Mantén `SITE_ORIGIN=http://127.0.0.1:4411`. No apuntes las pruebas a Neon de producción.

Instala el runtime local opcional en Windows:

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -c config/python-constraints.txt openhands-sdk==1.73.1
ollama pull qwen2.5:3b
```

## Arranque del Studio

En una terminal, arranca la API PostgreSQL desde la raíz:

```bash
node --env-file=forge/private/.env forge/private/service.mjs
```

En otra terminal, desde la raíz compila y sirve el Studio:

```bash
sh forge/build.sh
python -m http.server 4411 -b 127.0.0.1 -d forge/web/dist
```

Abre `http://127.0.0.1:4411/#studio`. El ejemplo configura `VITE_API_ORIGIN=http://127.0.0.1:4181`. La CSP del Studio solo permite el origen propio y los puertos loopback del servicio/companion. Para otros orígenes habría que revisar explícitamente ambas configuraciones; no se habilita un dominio Render por defecto.

## Companion local opcional

En una terminal PowerShell adicional:

```powershell
$env:ASTER_SITE_ORIGIN = "http://127.0.0.1:4411"
.\forge\companion\start.ps1
```

Deja la consola abierta. El lanzador inicia Ollama en `127.0.0.1:11449` y el asistente en `127.0.0.1:4189`. No publiques esos puertos. Si el navegador solicita permiso para la red local, permite el acceso para `http://127.0.0.1:4411`.

## Alcance y seguridad

El SDK local genera texto a partir de misión, rol, formato, tono y memoria opcional. No tiene herramientas, terminal, wallet ni acceso a datos en vivo. La respuesta se muestra en la pestaña; evita introducir secretos.

Para cambiar el origen local autorizado, establece `ASTER_SITE_ORIGIN` y reinicia el companion. El servidor no admite dominios remotos por defecto. Si se despliega una UI más adelante, su origen exacto se deberá configurar explícitamente y revisar con la política de red del navegador.

QuickJS ejecuta JavaScript aislado sin módulos externos. Revisa el código antes de ejecutar; el worker tiene límite de tiempo y recursos.
