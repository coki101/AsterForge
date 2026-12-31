# Etapa 2 · pendientes consolidados
| Área | Trabajo necesario y alternativa gratuita | Dependencia |
|---|---|---|
| CORE y Phantom | Validar permisos, sesiones, recuperación, SSE y cuotas con extensión real. Worker embebido reanuda al despertar | Administrador y navegador. Continuidad permanente sin garantía gratuita |
| PROMETHEUS y Forge | Revisar fuentes, adjuntos, contradicciones, traspaso y recuperación de generación con modelos locales | Acceso optativo a Reddit y Product Hunt |
| Studio | Validar Qwen 1.5B y 7B, OAuth, v86 y Pi. Para procesos persistentes falta aislamiento dedicado | GPU compatible y registro GitHub App. Reutilizar equipo propio o presupuestar servidor |
| SENTINEL | Completar archivo, bloqueos LP, atribución y calibración con fuentes independientes | RPC histórico y licencias de datos. Cuotas gratuitas limitadas |
| NEXUS y Portfolio | Recuperación de ticks, indicadores, órdenes virtuales, coste FIFO y valoración por recibo confirmado. Mantener marcas ausentes sin precio | Historial de mercado y cobertura RPC. Jupiter sin clave sujeto a límites |
| GENESIS | Verificar migración DBC, metadatos, remanente exacto, receptor y bloqueo LP | Configuración Meteora y fondos Devnet. Sin gasto contratado |
| HELIOS | Reconstruir bajas entre capturas, cotejar política, completar filtros, ranking histórico, lotes y notificaciones de vencimiento. Verificar instrucciones, fondos y doble cobro | Mint, pool, dos firmantes independientes como mínimo, multisig, SOL Devnet y RPC. Intentar primero con recursos gratuitos |
| Mainnet | Revisión independiente de programas, actualización, permisos, límites, firmas, reconciliación y recuperación antes de autorización expresa | Comisiones y rentas variables por transacción y tamaño de cuenta. Estimar con getFeeForMessage y getMinimumBalanceForRentExemption. Sin presupuesto aprobado |

No se prevé desplegar un programa propio si el recorrido DBC → Squads → Rewards funciona. Si falla, mantener bloqueado y revisar el adaptador o un programa específico antes de comprometer fondos. Detalle por módulo en pending.md.

## Consolidación 8/8

Consultar primero [el estado actualizado](stage-one-completion.md). Validar el replay incremental y las bajas conciliadas. Siguen pendientes las operaciones externas sin evidencia y la gobernanza de custodia.
