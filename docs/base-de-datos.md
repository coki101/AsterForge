# Persistencia PostgreSQL

El esquema `studio` preexistente en 002.sql conserva cuentas, sesiones, versiones, trabajos, eventos y auditoría de evidencias. La migración 003-workspace.sql crea únicamente tablas af_* con claves, referencias y restricciones. Workspace local único, af_revision por colección, af_record por registro y posición, af_message relacionado por conversación, af_file con UUID y bytea, af_activity con fecha e índice. No se borran tablas anteriores. Los documentos específicos de configuración y grafos son JSONB, no archivos JSON ni SQLite. El historial de ejecuciones conserva identificador de recurso incluso si se elimina la definición.

Aplicación **explícita** sobre una BD de prueba nueva o esquema existente revisado, nunca ejecutar automáticamente en producción:
```sh
psql "$ASTERFORGE_DATABASE_URL" -v ON_ERROR_STOP=1 -f forge/private/003-workspace.sql
```
El SQL es transaccional e idempotente. Verifique antes los catálogos de PostgreSQL, roles y backups. La reversión operacional es desactivar el gateway; no se ofrece DROP automático que destruya datos. Los snapshots utilizan transacción y comparación de revision; una revisión ajena devuelve 409 y exige recargar. Mensajes se guardan y eliminan con su conversación. No se promete historial ilimitado: 500 registros por colección, 500 mensajes por conversación y tamaño máximo 2 MiB por solicitud. Archivo máximo 10 MiB, total 250 MiB y 500 archivos por workspace. Las operaciones que exceden el límite fallan explícitamente. No se importa automáticamente localStorage ni IndexedDB.
