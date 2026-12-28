# Continuidad · etapa 1

## 1/7 · ASTER CORE

Base 22ef0a6. ba99459 incorpora el esquema inicial y dependencias, 72b7c61 conecta servicios y worker, 3e73562 incorpora navegación, sesiones, versiones y panel. Código escrito sin ejecución, migración remota ni despliegue. Los estados de configuración no acreditan disponibilidad en vivo.

## 2/7 · siguiente intervención

Continuar en forge/private/core/registry.ts y api.ts. Registrar las rutas implementadas de /forge antes del rechazo genérico 501. Asociar ideas a proyectos propios, usar domain.append y revisions con validación por tipo, publicar eventos con emit en la misma transacción y ampliar las acciones de runs.ts y worker.ts para investigación con fuentes verificables. Conectar core-panel.tsx a los proyectos y a la comunidad sin copiar saldos del entorno local. Mantener el resto de herramientas como NOT_IMPLEMENTED.

3/7 Studio y OpenHands, 4/7 Sentinel, 5/7 Nexus, 6/7 Genesis y 7/7 Helios quedan reservados.

## Ampliación solicitada después de 1/7

Se adelantaron motores de 2–7 por solicitud expresa. No reiniciar su implementación. 4f7af22 añade sesiones nativas, roles por organización y recuperación de texto. 1b21d5c integra perfiles, archivos, dispositivos, modelos Zod, conectores y worker remoto.

- PROMETHEUS integra proyectos, ideas, fuentes, planes multiagente, comunidad y tareas de Studio. La investigación es evidencia preliminar.
- SENTINEL inspecciona autoridades SPL, cuentas mayores, balances, delegados y último commit de un repositorio público.
- NEXUS usa precios, cotizaciones, alertas, estrategia condicional, cartera y síntesis con Sentinel.
- GENESIS calcula asignaciones, prepara pools devnet, lee curvas y administra posiciones DAMM v2 existentes mediante instrucciones sin firmar.
- HELIOS lee recibos y pesos, prepara depósito, retirada y claim en Devnet y distribuye cantidades teóricas por restos mayores.

Continuar desde los controladores de core/engines.ts, core/protocols.ts, core/studio.ts, core/monitor.ts y el panel compartido. Consultar docs/pending.md antes de ampliar o validar. Sin publicación ni migraciones remotas.
