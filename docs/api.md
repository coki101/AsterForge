# API del workspace

Base: `/asterforge-workspace/` (respeta BASE_URL). Autenticación: cabecera X-Session-API-Key del runtime local; no configurar una clave en el código público. JSON UTF-8 y Cache-Control: no-store. Respuestas de error: `{"error":"mensaje","requestId":"identificador"}`; el modo desactivado devuelve 503 con code DISABLED. Sin CORS cross-origin. 400 inválido, 403 acceso, 404 recurso, 409 revisión en conflicto, 413 tamaño/cuota, 415 formato, 429 límite, 503 dependencia.

| Método | Ruta | Contrato |
|---|---|---|
| GET | status | database, uptimeSeconds, memory, disk, updatedAt |
| GET | state/{collection} | revision y value (null si nunca se guardó) |
| PUT | state/{collection} | {revision,value}; revisión siguiente tras transacción |
| GET | metrics | counts, trend (días UTC de escrituras), executions (último estado), updatedAt |
| GET | files | hasta 500 metadatos |
| POST | files | cuerpo binario, X-File-Name codificado, Content-Type; devuelve 201 y metadatos |
| GET | files/{uuid} | adjunto application/octet-stream |
| DELETE | files/{uuid} | deleted boolean |

Colecciones: agents, conversations, flows, library, executions (listas, máximo 500), graph:{id} ({nodes,edges}), config:{workspace,language,timezone,density,theme,model} (string). La API usa snapshots versionados compatibles con los componentes React, no CRUD independiente por registro ni paginación de snapshots. Búsqueda/ordenación de las listas acotadas: frontend. Conversaciones almacenan mensajes relacionados. Ejemplo sin secretos: PUT state/config%3Aworkspace con {"revision":0,"value":"My workspace"}; respuesta {"revision":1,"value":"My workspace"}. La API no acepta URL de servicios externos.

Ollama: `/asterforge-ai/` (gateway fase 4); OpenHands conversacions/settings/agents/automations y eventos se mantienen en el SDK nativo, no se duplican endpoints. Consulte docs existentes de integración. No hay OpenAPI completo ni eventos SSE propios del workspace.
