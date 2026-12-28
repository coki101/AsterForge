# AsterForge · Primera fase de la demo

Base de GitHub `e27adfcd6297a87fc992e04bc7391f4e7d7dd88b` en `feature/asterforge-design-system`. La revisión se conserva localmente para evitar que Render publique una fase intermedia. No se ha modificado la base de datos ni el backend.

## Probar la interfaz

Con Node 24, desde la raíz de la entrega que incluye build, ejecutar `node preview.mjs` y visitar http://127.0.0.1:4610/. Para recompilar desde el código fuente, ejecutar el bloque entero.

```sh
npm ci --include=dev --ignore-scripts
npm run build
node scripts/static-server.mjs --host 127.0.0.1 --port 4610 --dir build --disable-telemetry --reject-prefix /api --reject-prefix /server_info
```

La portada abre /app/home. Las vistas my-agents, trading, mining, launchpad, treasury, activity y settings comparten el mismo diseño. Workspace lleva a /app/workspace y mantiene disponibles el editor anterior, OpenHands y los flujos existentes con sus requisitos originales. Back to Home regresa a la portada.

## Alcance

Los indicadores, las series y las operaciones son ilustrativos. Las pausas afectan al estado de presentación. Create Agent permite configurar y editar borradores en memoria. Al recargar o salir del módulo se pierden los cambios. La vista del launchpad recalcula una previsualización, sin emitir tokens. La minería no consume recursos de cómputo y no se realizan transacciones. El modo de simulación está rotulado.

El CA está vacío y X sin configurar. Para un contrato verificado, usar el mecanismo existente npm run set:ca -- seguido del CA y recompilar. El enlace de compra se deriva de la dirección validada. VITE_ASTERFORGE_X_URL admite un perfil HTTPS de X. El ticker es provisional.

## Verificación reproducible

```sh
npm run typecheck
npm run lint
node --test scripts/tests/asterforge-*.test.mjs
npx vitest run src/asterforge/demo src/asterforge/neural-chat-local.test.ts
```

En la entrega se incluyen pruebas de navegación con Playwright para Python. Se ejecutan con el servidor local de arriba en marcha y la variable CHROMIUM apuntando al binario de Chromium. Las capturas son de la compilación real. Se comprobó Chromium, sin certificación en dispositivos físicos, Safari, Firefox o Edge. El motor y la persistencia se reservan para la segunda fase.

La auditoría npm de producción detectó 5 avisos altos y 2 moderados en dependencias ya presentes en la base. Revisar dompurify, es-toolkit, hast-util-raw, moment, monaco-editor, parse5 y zod antes de publicar. No se aplicaron actualizaciones forzadas. La compilación mantiene avisos del proyecto sobre el futuro cargador de Vite y módulos de Node externalizados.

## Resultado de la revisión
Compilación, TypeScript y lint correctos con siete advertencias de estilo previas. En las pruebas seleccionadas pasaron nueve casos de Vitest y once de Node. Se omitió el caso con PostgreSQL real. El portapapeles se probó con un doble y el token de prueba no queda configurado. No se realizó ninguna compra. La navegación y los borradores se comprobaron en Chromium con el servidor del repositorio y el visor local. La prueba de tamaños cubrió 360, 390, 768, 1024, 1366, 1440, 1920, 2560 y 3840 píxeles de ancho. En móvil se permite desplazamiento vertical. No se lanzó la suite completa de OpenHands.
