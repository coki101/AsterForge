# AsterForge · 01 · Revisión de arquitectura

20 de diciembre de 2026. Fork coki101/AsterForge de OpenHands/OpenHands, rama design-preview desde eac4f8fd320e716a046b2b8fd8404c81e3239603. Árbol inicial limpio. Se conserva Canvas y su licencia MIT. El cliente TypeScript y extensions tienen sus propios avisos MIT. El paquete visual incorpora los avisos de React, React DOM, Scheduler y Lucide. Cloud, modelos y proveedores externos requieren sus propias cuentas y condiciones.

## Límites

- Canvas conserva sus rutas en src y su cliente en src/api/agent-server-adapter.ts. El registro backend-registry gestiona selección y autenticación, main-app-auth y device-flow-client cubren accesos externos, event-service y conversation-service tratan eventos y conversaciones. Los perfiles de modelo se configuran mediante settings-service y agent-profiles-service. runtime-service y workspaces-service enlazan los entornos. El servidor de agentes y Automation son procesos externos, con versiones en config/defaults.json. El modo local puede acceder al equipo anfitrión.
- La entrada autónoma de React en forge/web reutiliza BackNavButtonContent de Canvas. La marca reside en config.ts. Solo guarda un borrador local por origen y exporta JSON. El filtro de patrones es preventivo, nunca introducir credenciales. La política del navegador bloquea conexiones de la revisión. El paquete excluye el servidor, credenciales y la interfaz operativa de Canvas.
- forge/contract.ts contiene los tipos compartidos y la validación. forge/private/api.ts escucha en loopback, puerto 4180. GET /me, GET y POST /agents y GET /runs requieren un token aleatorio de 32 bytes en hexadecimal como Bearer. La tabla forge_users almacena únicamente su SHA-256 hexadecimal. Para desarrollo, generar el token con randomBytes de Node e insertar el digest mediante una consulta parametrizada. Revocar fijando revoked_at. La migración 001.sql se aplica al arrancar. La clave compuesta impide relacionar ejecuciones con agentes ajenos.
- POST /runs comprueba propiedad y devuelve 503 hasta disponer de aislamiento por usuario y trabajador. El adaptador engine.ts usa el cliente oficial en proceso privado. Se verificó ready con Agent Server 1.73.1 local. Pendientes el inicio de sesión web, el despacho, la pausa y seguimiento de misiones reales, resultados e historial de extremo a extremo. No se conectaron proveedores de pago ni se publicaron servicios privados.

## Reproducción desde la raíz

Con Node 24.22.1 y npm 11.12.1 según Volta, ejecutar

```sh
npm ci
npm ci --prefix forge/private
npm run build
npm run build:lib
node_modules/.bin/tsc -p forge
node_modules/.bin/vitest run src/api/no-direct-agent-server-calls.test.ts
sh forge/build.sh
python -m http.server 4411 -b 127.0.0.1 -d forge/web/dist
```

En otra terminal, con Playwright de Python y Chromium instalado, ejecutar
`python forge/review.py http://127.0.0.1:4411`. CHROME admite la ruta del ejecutable. También se puede abrir forge/web/dist/AsterForge.html directamente. Para Canvas completo usar npm run dev con uvx y acceder por localhost en puerto 8000.

Para las pruebas privadas usar PostgreSQL desechable y una base vacía. Copiar forge/private/.env.example a forge/private/.env y definir DATABASE_URL con el nombre de la base sin parámetros. Fuera de localhost se exige TLS verificado. Reservar AGENT_SERVER_URL y AGENT_SERVER_KEY al proceso del motor.

```sh
node --env-file=forge/private/.env --test forge/private/api.test.ts
node --env-file=forge/private/.env forge/private/api.ts
```

## Verificación y referencias

Node 24.24.0, npm 11.21.3 en instalación raíz y 11.12.1 en API. Primer intento de arranque durante instalación falló por binarios pendientes. Tras npm ci se iniciaron Vite, Agent Server y Automation. Compilaciones de aplicación, biblioteca y revisión completadas con advertencias de bundler. Pasaron TypeScript de forge, dos pruebas de contrato, la protección de llamadas directas y una prueba HTTP con dos usuarios en PostgreSQL 17.12. Chromium validó selección, edición, guardado, recarga, exportación, retorno, FAQ y ancho de página a 320, 390, 768, 1891 y 3840 px. No se ejecutó toda la suite de Canvas ni una auditoría de producción.

Las once vistas de escritorio miden 1873–1905 px de ancho. En 190227 el titular parte de x79 con altura tipográfica aproximada de 76 px y el editor de x895, y139. Fondo #101010 y blanco cercano a #f6f6f6, contraste aproximado 17.6 a 1. Se aplicó la variante menta de AsterForge. En 190253 y 190319 los títulos parten de x76–80. Los paneles de 190307, 190334, 190400 y 190421 dejan unos 18–27 px. En 190345 el selector comienza en x959, en 190411 las columnas en x575, en 190440 las preguntas en x795 y en 190501 el cierre se centra. Las secciones completas quedan para diseño. Móvil es una adaptación propuesta.

## Render

Se buscó el repositorio en los servicios existentes, incluidas las revisiones. El espacio existente rechazó la creación del sitio gratuito por el límite de 25 servicios Hobby. Sin ID asignado ni URL HTTPS verificada. Cuando exista capacidad, volver a comprobar duplicados y conectar design-preview con despliegue automático, Node 24.22.1, comando HUSKY=0 npm ci --no-audit --no-fund && sh forge/build.sh y directorio forge/web/dist. Verificar SHA y repetir review.py contra HTTPS. Solo publicar ese directorio.
