# Persistencia de ASTER CORE

Destino identificado en Neon, AsterForge-review, PostgreSQL 17. Sin cambios remotos. DATABASE_URL alimenta el pool existente. DATABASE_DIRECT_URL se usa para migración y pg-boss. El servicio conserva 002.sql de Studio y 003-workspace.sql sigue separado.

En forge/private, db:generate desde la raíz con un nombre crea el siguiente archivo SQL para edición. db:migrate aplica desde 004 por orden, bajo transacción y bloqueo, con huellas en aster.migrations. No modificar una migración aplicada. El worker administra aster_queue. Se requiere PostgreSQL 15 o superior.

- 004-core.sql agrupa perfil, roles, wallet y preferencias en users. Las sesiones solo guardan el resumen del token. Los proyectos, conversaciones, mensajes, archivos, runs y tareas tienen propietario. El acceso compartido inicial se limita a lectura de proyectos por miembros.
- runs conserva el plan y la idempotencia. tasks conserva dependencia, estado, lease, resultado e intentos. events es también la bandeja de salida. notifications usa el ID de evento. usage registra reservas y consumo.
- 005-domains.sql acota los tipos de records y registra cambios sensibles sin copiar secretos. core/domain.ts escribe versiones por propietario, proyecto, tipo y clave. Relaciones adicionales por parent y tx. Cantidades en unidades mínimas NUMERIC(78,0) como cadenas en JS. Las firmas monitorizadas no demuestran propiedad ni crean saldos.
- Las cargas específicas de cada dominio requieren sus propias validaciones en los prompts 2–7. Los registros no sustituyen la fuente on-chain.
