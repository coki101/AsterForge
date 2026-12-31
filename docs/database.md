# Persistencia de ASTER CORE

Destino identificado en Neon, AsterForge-review, PostgreSQL 17. Se aplicaron 004–009 en una transacción en neondb con las huellas SHA-256 de los archivos. Se conservaron las diez tablas de studio sin modificar ni importar sus cuentas. La API usa aster_web con permisos sobre tablas y secuencias de aster y solo lectura de migrations. Las futuras migraciones requieren una conexión de mantenimiento separada. DATABASE_URL alimenta el pool existente. DATABASE_DIRECT_URL se usa para migración y pg-boss. El servicio conserva 002.sql de Studio y 003-workspace.sql sigue separado.

En forge/private, db:generate desde la raíz con un nombre crea el siguiente archivo SQL para edición. db:migrate aplica desde 004 por orden, bajo transacción y bloqueo, con huellas en aster.migrations. No modificar una migración aplicada. El worker administra aster_queue. Se requiere PostgreSQL 15 o superior.

- 004-core.sql agrupa perfil, roles, wallet y preferencias en users. Las sesiones solo guardan el resumen del token. Los proyectos, conversaciones, mensajes, archivos, runs y tareas tienen propietario. El acceso compartido inicial se limita a lectura de proyectos por miembros.
- runs conserva el plan y la idempotencia. tasks conserva dependencia, estado, lease, resultado e intentos. events es también la bandeja de salida. notifications usa el ID de evento. usage registra reservas y consumo.
- 005-domains.sql acota los tipos de records y registra cambios sensibles sin copiar secretos. core/domain.ts escribe versiones por propietario, proyecto, tipo y clave. Relaciones adicionales por parent y tx. Cantidades en unidades mínimas NUMERIC(78,0) como cadenas en JS. Las firmas monitorizadas no demuestran propiedad ni crean saldos.
- Las cargas específicas de cada dominio requieren sus propias validaciones en los prompts 2–7. Los registros no sustituyen la fuente on-chain.

### Migraciones posteriores a 005

- 006 añade organizaciones, invitaciones de siete días, vínculos a proyectos, publicaciones, interacciones, encargos remotos y texto parcial. El propietario conserva el control de publicación. Admin gestiona miembros sin conceder Admin. Editor puede renombrar proyectos compartidos. Viewer tiene lectura y Moderator puede retirar comentarios. Solo el propietario concede Admin. Los roles globales se gestionan aparte por un Administrator preexistente.
- 007 conserva el resultado del encargo de OpenHands.
- 008 vincula alertas con registros de precio. Hasta diez activas por cuenta. El monitor evalúa lotes y cierra las alertas disparadas.
- 009 separa el prefijo físico del objeto de su visibilidad actual y asigna identificadores de moderación. El bucket debe ser privado en ambos prefijos. La API puede emitir enlaces temporales de dos minutos.
- models.ts define validadores de dominio para todos los tipos de records. domain.append valida el cuerpo antes de generar la revisión. Los validadores no acreditan operaciones on-chain.

010-file-contents.sql añade almacenamiento binario transaccional para STORAGE_PROVIDER=postgres, con borrado en cascada desde los metadatos. Límites iniciales de 5 MiB por archivo, 10 MiB por usuario y 100 MiB en total. S3/R2 sigue disponible para escalar. No cambiar el proveedor de objetos externos sin migrar esos objetos. Las descargas de PostgreSQL siguen disponibles al habilitar S3.

011-forge.sql añade en aster las tablas forge_drafts, forge_history, forge_sources, forge_searches, forge_entries y forge_handoffs. El proyecto y la conversación pertenecen al mismo usuario. Las revisiones rechazan actualizaciones desfasadas con 409. Las fuentes se deduplican por proyecto y URL normalizada. Se conserva la observación anterior. Retirar una publicación también retira sus candidaturas e interacciones.

012-development.sql añade espacios privados, versiones, referencias a trabajos y publicaciones revocables. Se conservan 31 revisiones de código por proyecto, con un máximo de 150 rutas y 600 000 bytes JSON por revisión. Los permisos de aster_web se concedieron en la transacción de Neon.

013-site-data.sql incorpora datos JSON de aplicaciones publicadas. El servicio limita cada aplicación a 256 claves y cada navegador a 32 claves de 15 KB. El identificador de acceso es aleatorio, se guarda por aplicación en el navegador y no se entrega al marco. Los datos se eliminan al retirar la publicación. No utilizar para información sensible ni como sustituto de cuentas autenticadas.

014-studio-services.sql incorpora el manejador de cada publicación y la configuración única de GitHub App con secreto cifrado. El rol aster_web necesita SELECT e INSERT en studio_github_app. El estado del manejador ocupa la clave reservada @state de cada visitante.

015-sentinel.sql en aster. sentinel_reports guarda instantáneas JSONB públicas con fecha y UUID, hasta 1500 por orden de observación. sentinel_watch y sentinel_changes conservan umbral, próxima ejecución, última lectura y 25 cambios por regla. sentinel_proofs registra la revisión vigente de cada proyecto. Propiedad verificada por sesión y consultas acotadas.

016-monitor añade reserva, último intento y doce resultados recientes por regla, con índices por propietario y por creador observado. La cola agrupa por objetivo y tipo, conserva la próxima revisión y libera reservas caducadas. Las escrituras finales comprueban la reserva vigente. No se duplica la base de datos.

017-nexus.sql añade nexus_profiles, nexus_bars, nexus_log y nexus_battle. En Neon se otorgó a aster_web lectura, inserción, actualización y borrado en perfiles, velas y competición, y solo lectura e inserción en el historial. Las claves de vela incluyen mint, pool, segundos y apertura UTC. El intervalo interno −60 conserva marcas indicativas de un minuto fuera de los backtests. Perfiles con reserva temporal y versión optimista para descartar ciclos concurrentes obsoletos.


## GENESIS 6/7

018-genesis.sql aplicada en Neon. genesis_launches separa draft, published y chain. genesis_log, genesis_social, genesis_comments y genesis_receipts conservan historial, comunidad y evidencia.

019-helios.sql en Neon. helios_snapshots por pool y slot, helios_epochs por lanzamiento y recibo, helios_log por tipo y referencia, helios_preferences por usuario. El rol web solo inserta y consulta evidencias. Puede actualizar preferencias.

## Consolidación 8/8

Neon, esquema aster. 020-access.sql amplía roles y crea teams, team_members y team_editors. 021-library.sql incorpora revisiones, carpeta, papelera, account_requests e índices. 022-tape.sql añade caché efímera nexus_tape por mint, pool e ID. El mantenimiento elimina por lotes observaciones de más de una hora o exceso sobre 50 000. No afecta al historial contable.
