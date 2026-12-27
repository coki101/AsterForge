# Variables de entorno

Copiar .env.example a .env local sin versionar secretos; las variables existentes de Canvas están en .env.sample. El launcher carga el archivo local cuando se usa npm run dev.

| Variable | Ámbito | Uso |
|---|---|---|
| ASTERFORGE_WORKSPACE_ENABLED | servidor | 0 por defecto; 1 habilita PostgreSQL |
| ASTERFORGE_DATABASE_URL | servidor privado | conexión PostgreSQL explícita, no se hereda DATABASE_URL |
| ASTERFORGE_OLLAMA_ENABLED | servidor | 0/1 activa gateway IA local |
| OLLAMA_BASE_URL | servidor | origen loopback HTTP; predeterminado http://127.0.0.1:11434 |
| OLLAMA_TIMEOUT_MS | servidor | tiempo máximo de generación |
| OLLAMA_DEFAULT_MODEL | servidor | modelo por defecto cuando está instalado |
| ASTERFORGE_TEST_DATABASE_URL | test | solo base dedicada local af_workspace_test; no es variable de producción |

No use URLs de BD reales en .env.example. La clave de sesión nativa es gestionada por el launcher; no se configura en GitHub. CA (público) reside en src/asterforge/token-config.ts; actualizar con `npm run set:ca -- DIRECCION_SOLANA`, commit y rebuild. Sin dirección, la portada muestra Not configured y no crea enlaces de compra ficticios; para borrar, ejecutar el script sin argumento.
