# OpenHands local para AsterForge

En Windows instala Python 3.12 y Ollama. Desde la raíz de este repositorio en PowerShell prepara el entorno una sola vez.

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -c config/python-constraints.txt openhands-sdk==1.73.1
ollama pull qwen2.5:3b
```

Para cada sesión ejecuta `.\forge\companion\start.ps1`. Usa un entorno dedicado .local-ai junto al clon si existe o .venv en la raíz. Deja la consola abierta. Ctrl+C detiene el servicio. El lanzador inicia Ollama en 127.0.0.1 puerto 11449 y el asistente en el puerto 4189. No publiques estos puertos.

Abre [Studio](https://asterforge-design-preview.onrender.com/#studio) en el mismo ordenador. Escribe una misión, pulsa **Generate answer** y confirma el envío local. Si Chrome pregunta por la red local, permite el acceso para este sitio. También se admite el origen de desarrollo http://127.0.0.1:4411. Si cambias de dominio revisa los orígenes permitidos en server.py.

El SDK de OpenHands genera texto con Qwen a partir de la misión, el rol, el formato, el tono y la memoria opcional. Evita introducir secretos. La respuesta se muestra en la pestaña. No hay acceso a terminal, wallet ni datos en vivo desde el modelo. Render aloja la interfaz y la API de informes. Cada visitante que quiera generar necesita su propio asistente local.

Para probar código revisa el JavaScript, pégalo en **Source and tests** y pulsa **Run isolated**. QuickJS ejecuta código síncrono sin módulos externos en un worker nuevo y muestra la última expresión. Para señalar un fallo usa throw. También funciona sin instalar el modelo.
