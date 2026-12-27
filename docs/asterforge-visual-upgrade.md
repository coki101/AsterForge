# AsterForge · Colección de ingeniería óptica

## Recursos

Las nueve composiciones (portada y ocho módulos), ocho iconos, emblema y cinco fondos se generaron individualmente. Son imágenes estáticas de estética tridimensional. Los PNG no contienen geometría 3D, materiales PBR editables ni información de trazado de rayos verificable. Se conservan a resolución nativa en el paquete de arte, sin reescalado ascendente. Los tamaños de pantalla de las pruebas no indican la resolución de los originales.

- `public/asterforge/visuals/` contiene las ilustraciones WebP a resolución nativa y las reducciones de 960, 512 y 256 px. El reactor público y el compacto se cargan por separado.
- `icons/` contiene los iconos transparentes de 24, 32, 48, 64, 96 y 192 px. Los controles pequeños conservan la familia SVG de `src/asterforge/icons.tsx`.
- `scenes/` contiene los fondos en dos tamaños. Las máscaras y los degradados se aplican en CSS.
- Las marcas vectoriales y los favicons se encuentran en `public/`. El emblema 3D de navegación usa `visuals/mark.webp`.
- `src/asterforge/artwork.tsx` asigna la variante a cada uso. Las imágenes decorativas se excluyen del nombre accesible de los controles.

## Exportación y pruebas

Con ImageMagick 6, Chromium de Playwright (o AF_CHROMIUM) y el directorio masters extraído, ejecutar desde la raíz. El antiguo generador de Blender pertenece a la versión anterior y no interviene en esta exportación.

```bash
bash tools/asterforge/export-art.sh /ruta/masters
npm ci
npm run make-i18n
npm run typecheck
npm run build
node --test scripts/tests/asterforge*.mjs
npm test -- --maxWorkers=2 __tests__/scripts/static-server.test.ts __tests__/scripts/bind-host.test.ts __tests__/utils/automation-flow-diagram.test.ts __tests__/routes/root-layout.test.tsx
```

Con el directorio build servido localmente en 4173 con fallback SPA, ejecutar lo siguiente.

```bash
AF_URL=http://127.0.0.1:4173 AF_CHROMIUM=/usr/bin/chromium node tools/asterforge/visual-smoke.mjs
```

Se inspeccionan nueve rutas en 390 × 844, 768 × 1024, 1440 × 900 y 3840 × 2160. Las capturas y resultados quedan fuera del repositorio. La comprobación visual no acredita disponibilidad de servicios de IA, sesiones autenticadas ni bases de datos.
