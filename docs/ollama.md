# AsterForge — Ollama local (fase 4)

## Configuración
1. Instala Ollama desde https://ollama.com y arranca la aplicación o `ollama serve`.
2. Ejecuta `ollama --version` y `ollama list` para comprobar la versión y los modelos reales. Si no tienes un modelo, elige uno y ejecuta explícitamente `ollama pull <modelo>`; AsterForge nunca descarga modelos.
3. Copia `.env.sample` a `.env` si todavía no existe. Activa:
   ```dotenv
   ASTERFORGE_OLLAMA_ENABLED=1
   OLLAMA_BASE_URL=http://127.0.0.1:11434
   OLLAMA_TIMEOUT_MS=120000
   OLLAMA_DEFAULT_MODEL=
   ```
   Usa el nombre exacto de un modelo instalado como predeterminado, si lo deseas. Configura Ollama sin nube (`OLLAMA_NO_CLOUD=1`) para mantener la inferencia local. No expongas el puerto de Ollama a Internet.
4. Con Node 24, `npm ci`, después `npm run dev` o `npm run dev:static`. Abre la URL loopback que muestra el lanzador, normalmente http://localhost:8000/app/neural-chat. Se necesita la sesión local autenticada de Agent Canvas. No es compatible con una portada estática en Render ni con una URL pública que no esté en loopback.
5. Pulsa Refresh y selecciona un modelo; si la URL no es válida, el servicio está apagado o el catálogo no responde, se muestra un error. No hay fallback silencioso.

## Contrato
El gateway local `scripts/asterforge-ollama.mjs` está montado en Vite (dev) y en el servidor estático con proxy (incluido el empaquetado Docker; dentro de contenedores, loopback es el propio contenedor). URL de upstream fijada por operador y restringida a HTTP loopback; no acepta hosts desde la interfaz, no usa CORS abierto, requiere la clave de sesión existente, rechaza orígenes no locales, no envía datos a Ollama Cloud y no registra mensajes. Se recomienda no activar el gateway en un servicio público.
- GET `/asterforge-ai/status` consulta `/api/tags` y `/api/version`.
- POST `/asterforge-ai/chat` valida modelo instalado, roles, tamaño y parámetros, llama a `/api/chat` con `stream:true` y transmite NDJSON. Se cancela la petición upstream al cerrar el cliente; timeout configurable con límite de cinco minutos. Una generación concurrente como máximo. No se considera respuesta completa sin un evento `done:true`.
- Neural Chat conserva únicamente turnos completados en el almacenamiento local existente. Errores/cancelación mantienen el compositor para reintentar. No es almacenamiento cifrado, servidor o sincronización entre dispositivos.
- Parámetros opcionales: temperature 0–2, top_p 0–1, top_k 1–100, num_ctx 512–32768; si el modelo rechaza los parámetros, se informa del error. Límite de generación 2048 tokens por defecto, sin descargas automáticas.

## Referencias oficiales
- https://docs.ollama.com/quickstart
- https://docs.ollama.com/capabilities/streaming
- https://docs.ollama.com/api/chat
- https://docs.ollama.com/api/tags

No se ha detectado una instalación Ollama en el ejecutor de desarrollo. Versión/modelos reales del equipo del usuario quedan por verificar; las pruebas con servidor HTTP simulado no constituyen una inferencia real.
