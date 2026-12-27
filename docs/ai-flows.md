# AI Flows — editor gráfico y ejecución

Se conserva el catálogo de workflows anterior. Selecciona un borrador, abre el editor visual y agrega nodos. Arrastra la cabecera, conecta Out → In, amplía/reduce el canvas con zoom, desplázate con scroll, selecciona nodos para editar, duplica/elimina, desconecta puertos, deshaz/rehaz. El grafo se guarda en localStorage bajo la identidad del borrador; no se sincroniza ni guarda en servidor. La posición y las conexiones se conservan al recargar el navegador.

## Nodos
- Manual Trigger: texto de entrada.
- AI Prompt: concatena instrucciones con los datos anteriores.
- Ollama Model: una solicitud real al gateway, usando un modelo de catálogo y respuesta completa de streaming.
- AI Agent / OpenHands Task: perfil nativo restringido y modelo Ollama seleccionados, inicio real, polling de estado, espera de FinishAction final. La aprobación se realiza en Agent Canvas. Una interrupción/timeout solicita pausa.
- Condition / Router: comparación literal contains (sensible a mayúsculas) con puertos true/false; enruta el texto original y omite nodos que no reciben la rama elegida.
- Merge: concatena el texto de las entradas activas.
- Tool Execution: herramientas locales `trim` y `length`, sin shell, red, archivo ni credenciales. Cualquier otro identificador está bloqueado.
- Result: muestra texto real devuelto por la ruta ejecutada.
- Schedule Trigger, Event Trigger, Notification: definidos visualmente, no ejecutables; se bloquean al validar. La programación y las notificaciones necesitan contratos posteriores.

Ejemplo: Manual Trigger → AI Prompt → Ollama Model → Result. Para una tarea de agente: Manual Trigger → AI Prompt → OpenHands Task → Result. No se ejecuta un grafo con ciclos, identificadores/conexiones duplicados, nodos sin entradas, modelos no instalados, ramas sin salida o configuraciones incompletas. Cada nodo tiene estado, duración, salida/error y enlace de sesión cuando aplica. No se inventan porcentajes. Los resultados se mantienen durante la vista; no hay motor durable, minimapa, selección múltiple ni recuperación automática del run al recargar. Los datos no deben contener secretos.

## Pruebas
`node --test scripts/tests/asterforge-ai.test.mjs` prueba el orden topológico y validación de dependencias, modelo inexistente, ciclos, tipos pendientes, autenticación del gateway HTTP y serialización NDJSON con un upstream de prueba. No prueba un LLM real. Para verificar E2E local, sigue docs/ollama.md y docs/openhands.md y ejecuta los dos ejemplos con modelos instalados.
