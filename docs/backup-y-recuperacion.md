# Backup y recuperación

La base de datos contiene las filas y archivos binarios del workspace. No se realiza backup externo automático. Usar permisos restrictivos y destino único, explícitamente autorizado. Definir retención conforme a espacio y requisitos del operador (por ejemplo 7 diarios y 4 semanales), sin borrar automáticamente.

```sh
umask 077
backup="asterforge-$(date -u +%Y%m%dT%H%M%SZ).dump"
test ! -e "$backup" || exit 1
pg_dump --format=custom --file="$backup" "$ASTERFORGE_DATABASE_URL"
pg_restore --list "$backup" > "$backup.list"
sha256sum "$backup" > "$backup.sha256"
```
Mantener el dump privado: puede contener conversaciones y archivos. Para restaurar, comprobar checksum y utilizar una BD vacía de prueba distinta, con roles adecuados, nunca el origen:
```sh
sha256sum -c "$backup.sha256"
pg_restore --exit-on-error --no-owner --dbname="$RESTORE_TEST_DATABASE_URL" "$backup"
psql "$RESTORE_TEST_DATABASE_URL" -c 'SELECT count(*) FROM studio.af_record;'
psql "$RESTORE_TEST_DATABASE_URL" -c 'SELECT count(*) FROM studio.af_file;'
```
Comparar recuentos, descargar un archivo de prueba y abrir conversaciones en un workspace local de prueba. Los datos legados en IndexedDB/localStorage se respaldan por separado desde el perfil original. No se ha ejecutado backup/restauración con datos reales ni se ha probado pg_dump en este entorno.
