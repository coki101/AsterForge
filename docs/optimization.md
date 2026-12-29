# Consolidación 4.5 · 29 de diciembre de 2026

Base y recuperación por SHA en main `306772641fa44109c47a1c9253b88c204ec2235d`. La etiqueta recovery-4.5-3067726 es local. Conservar la migración aditiva 016 al recuperar la aplicación.

| Inventario | Antes | Después |
|---|---:|---:|
| Archivos JS, TS, CSS y SQL versionados y variantes | 2915 | 2919 |
| Líneas físicas incluidas las vacías | 616159 | 617334 |
| Dependencias declaradas, incluidos desarrollo y los tres manifiestos | 152 | 152 |
| Repeticiones de bloques exactos de diez líneas alineadas | 135 | 135 |
| Archivos sin consumidores | NO MEDIDO | NO MEDIDO |
| Compilación completa en bytes | 61677970 | 61676510 |
| JavaScript inicial HOME en bytes | 2889759 | 783290 |

La comprobación estática no resuelve consumidores dinámicos, estilos, scripts y entradas alternativas. No se retiraron ficheros ni paquetes sin acreditar su desuso. La métrica de bloques solo detecta coincidencias literales en los límites indicados. Se sustituyeron 709 líneas. La mejora de transferencia viene de aplazar la carga del editor y sus dependencias.

| Indicador | Base | Final | Variación |
|---|---:|---:|---:|
| HOME, ms | 843 | 295 | −65,0 % |
| Dashboard, ms | 1423 | 485 | −65,9 % |
| HOME, bytes transferidos | 3745143 | 1389954 | −62,9 % |
| Dashboard, bytes transferidos | 3623507 | 1268332 | −65,0 % |
| Análisis AFORGE, ms | 19361 | 15360 | −20,7 % |
| Solicitudes RPC | 11 | 15 | +36,4 % |
| Consultas SQL del análisis | 4 | 3 | −25 % |
| RSS del proceso en bytes | 111214592 | 114552832 | +3,0 % |
| Informe JSON en bytes | 19326 | 23699 | +22,6 % |

Medianas de tres cargas locales por ruta y versión con Chromium sin caché, loadEventEnd y tráfico codificado. Alta dispersión. Un análisis por versión con PostgreSQL limpio y proveedores reales, excluido arranque. Se procesaron 3 y 6 transacciones respectivamente con cobertura del 35 % en ambos casos. RSS es una lectura puntual. No extrapolar tiempos a producción.

## Evidencias y límites

- Compilación de aplicación, TypeScript acotado y siete comprobaciones de reglas. Flujos con PostgreSQL temporal y firma de sesión con clave desechable. Se comprobó edición, compilación, publicación, estado y retirada en Studio. Pi generó propuestas con SmolLM2. Linux v86 ejecutó uname y aritmética desde imágenes verificadas y se suspendió y reanudó. Falló la descarga directa en el navegador de comprobación.
- Historial y FIFO en ledger.ts y fifo.ts. Censo en owners.ts. El RPC puede rechazar el censo y activar la muestra de veinte cuentas. No convertir lagunas en saldo cero. Adaptadores en locks.ts, lectura real de curva Pump y bóvedas Orca. Una posición no resuelta mantiene el bloqueo sin verificar. Jito aporta la agrupación y Solana la finalización de firmas.
- attest.ts compara objetos públicos de Git y el artefacto compatible de Studio. La revisión de Render identifica al host. No acredita por sí sola el software de terceros.
- watch.ts y migración 016 con reserva de trabajo, reintentos y recuperación. Dos reglas procesadas en un ciclo local. El proceso embebido depende de la disponibilidad del servicio. No se contrataron servicios ni se activaron tareas externas.
- Sin pares suficientes para calibración a 24–48 h. Mantener metodología 1.2 experimental. Consultar [contrato](nexus-handoff.md) y [requisitos pendientes](pending.md) antes de integrar. No se autorizan operaciones financieras.
