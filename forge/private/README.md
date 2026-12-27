# Forge Private Service

## Servicio activo

La interfaz Studio en `forge/web/` utiliza la API de PostgreSQL `service.mjs`.

El servicio:

- se conecta mediante `DATABASE_URL`;
- exige `SITE_ORIGIN` exacto antes de abrir PostgreSQL o aplicar la migración;
- aplica `002.sql` en el esquema `studio`;
- gestiona cuentas, miembros, sesiones, versiones de agentes, trabajos, eventos, horarios y auditoría;
- usa `queue.mjs` para procesar misiones y tareas programadas;
- usa `evidence.mjs` para consultas públicas de alcance acotado;
- escucha en loopback en local y usa `PORT` cuando se habilita explícitamente un entorno de plataforma.

## Configuración y arranque local

Desde la raíz:

```bash
cp forge/private/.env.example forge/private/.env
```

Configura `DATABASE_URL` con una base PostgreSQL desechable y conserva `SITE_ORIGIN=http://127.0.0.1:4411`. No conectes pruebas ni desarrollo a la base Neon de producción.

Arranca el servicio:

```bash
node --env-file=forge/private/.env forge/private/service.mjs
```

El health check local es `http://127.0.0.1:4181/health`. La base necesita tener disponible el permiso para crear el esquema `studio` y sus objetos.

## API antigua retirada

La generación anterior `api.ts`, `api.test.ts` y `001.sql` usaba el esquema por defecto (`forge_users`, `forge_agents`, `forge_runs`). El navegador no la consumía y la creación de misiones devolvía 503. Se eliminó para evitar dos APIs y dos esquemas incompatibles en el árbol activo.

## Adaptador OpenHands

`engine.ts` se conserva como adaptador al cliente TypeScript de OpenHands. Valida la configuración del Agent Server, pero **todavía no está conectado a `service.mjs`**. No debe anunciarse como motor del Studio hasta diseñar y probar esa integración.

## Pruebas

Con una base PostgreSQL local/desechable configurada en `forge/private/.env`:

```bash
node --env-file=forge/private/.env --test forge/private/service.test.mjs
```

Las pruebas no se han ejecutado durante la creación de esta rama de limpieza.
