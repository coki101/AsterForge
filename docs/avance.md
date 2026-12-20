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


## 02 · Diseño y estudio local

20 de diciembre de 2026. La primera revisión b0bfe998 se publicó y abrió en https://asterforge-design-preview.onrender.com en el sitio estático srv-dck22ueq1p3s738oqi60. Se conserva design-preview, con despliegue automático, sin cambios de DNS ni del servicio de Canvas. No es producción.

La entrada Vite de la revisión carga módulos DOM independientes de Canvas. El contrato de misión y la configuración de marca siguen compartidos. El repositorio conserva su frontend original en src. Local Canvas requiere arrancarlo por separado. Sin nuevas dependencias ni permisos de red. El editor migra el borrador anterior al guardar, permite varias fichas, duplicación, archivo, restauración, memoria opcional y límites. Las pestañas detectan conflictos al guardar. Export JSON conserva el contrato anterior de tres campos sin memoria ni permisos. El filtro preventivo no detecta todos los secretos. Los datos no están cifrados. Usar un perfil personal y datos públicos. La interfaz no concede permisos ni impone límites sobre un motor.

Se contrastó la página completa a 1891 px con las once referencias. Portada con margen de 78 px, panel a 894 y cabecera persistente. Carrusel con pausa, teclado y arrastre. Circuito de seis pasos explicativo. Seis misiones, mosaico reducido a nueve fichas con estado, selector restringido a borrador local, esquema de informe, tres especialidades, volumen isométrico SVG, cinco preguntas y cierre centrado. Sin testimonios, clientes ni marcas ajenas. Comparación visual, sin medición píxel a píxel. Móvil 390 ajustado para mostrar los botones. Los SVG son originales, tipografía del sistema Arial con alternativa sans-serif y Consolas con alternativa monoespaciada. X abre el compositor al faltar una cuenta oficial. CA y compra quedan ocultos sin configuración verificada.

Prueba local con Chrome y Playwright sobre los módulos reales, sirviendo el código desde archivos con transformación de TypeScript y SVG, sin servicios de prueba. Pasaron 320, 390, 768, 1891 y 3840 px, selección, edición, recarga, descarga, duplicación, archivo, restauración, borrado de memoria, rechazo de credenciales, FAQ, circuito y ficha de herramienta. Para reproducir tras compilar como en 01, con Playwright de Node disponible y CHROME apuntando a Chrome, ejecutar desde la raíz:

```sh
node forge/check.cjs http://127.0.0.1:4411
node forge/identity.cjs
```

La segunda orden genera en identity los originales y variantes SVG monocromas transparentes y PNG de 4096 y 512 px. No incluir capturas ni esos derivados en el sitio. No se repitió la suite completa de Canvas. El primer build de Render informó de 29 alertas de dependencias (21 moderadas, 7 altas, 1 crítica). Pendiente separar dependencias de desarrollo y producción y evaluar correcciones antes de producción. No se cambió el lockfile.

Bloque 3 pendiente: autenticación y retorno con borrador, ejecución aislada, aplicación de límites, seguimiento, cancelación, fuentes, resultados, publicación depurada, historial de servidor y automatizaciones. La revisión estática bloquea conexiones con CSP. No hay proveedor, modelo, informe autorizado ni cuenta social verificados. No se publicaron credenciales, referencias ni datos privados.
