# AsterForge — asistente local

El companion es opcional: expone generación de texto local con OpenHands SDK + Ollama. Se liga exclusivamente a `127.0.0.1:4189`; no debe publicarse en Internet.

## Preparación en Windows

Instala Python 3.12 y Ollama. Desde la raíz del repositorio:

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -c config/python-constraints.txt openhands-sdk==1.73.1
ollama pull qwen2.5:3b
```

Para cada sesión, configura el origen local del Studio y ejecuta el companion:

```powershell
$env:ASTER_SITE_ORIGIN = "http://127.0.0.1:4411"
.\forge\companion\start.ps1
```

Deja la consola abierta. Ctrl+C detiene el servicio. El lanzador inicia Ollama en `127.0.0.1:11449` y el asistente en `127.0.0.1:4189`. No publiques esos puertos.

## Abrir Studio en local

Compila desde la raíz con las dependencias instaladas:

```bash
sh forge/build.sh
python -m http.server 4411 -b 127.0.0.1 -d forge/web/dist
```

Abre `http://127.0.0.1:4411/#studio`. Si el navegador solicita permiso para la red local, permite el acceso para ese origen.

El backend PostgreSQL del Studio se configura aparte en `forge/private/.env`: copia el ejemplo, apunta `DATABASE_URL` a una base desechable y establece `SITE_ORIGIN=http://127.0.0.1:4411`. No uses una base de producción para pruebas.

## Alcance y seguridad

El SDK local genera texto a partir de misión, rol, formato, tono y memoria opcional. No tiene herramientas, terminal, wallet ni acceso a datos en vivo. La respuesta se muestra en la pestaña; evita introducir secretos.

Para cambiar el origen local autorizado, establece `ASTER_SITE_ORIGIN` y reinicia el companion. El servidor no admite dominios remotos por defecto. Si se despliega una UI más adelante, su origen exacto se deberá configurar explícitamente y revisar con la política de red del navegador; no se habilita un dominio Render antiguo en el repositorio.

QuickJS ejecuta JavaScript aislado sin módulos externos. Revisa el código antes de ejecutar; el worker tiene límite de tiempo y recursos.
