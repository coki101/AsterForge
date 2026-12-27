# AsterForge: identidad visual estática

## Alcance
La portada y los ocho módulos del workspace existente conservan sus rutas, fuentes
de datos, handlers y controles. No se crea un frontend independiente ni se modifica
el motor OpenHands, la persistencia, la autenticación o los permisos. Los estados de
servicio y los gráficos siguen leyendo los datos disponibles, sin inventar actividad.

## Recursos
- `public/asterforge/visuals/`: ASTER CORE 3840 × 2160 y versión móvil 1200 × 675,
  ocho iconos independientes 640 × 640, WebP con transparencia.
- `src/asterforge/artwork.tsx`: mapa tipado, imágenes responsive y accesibilidad.
- `src/asterforge/icons.tsx`: familia vectorial propia para acciones y estados.
- `public/asterforge-mark.svg`, logotipos y favicons: identidad vectorial original.
- `tools/asterforge/render_assets.py`: escenas estáticas originales con geometría,
  iluminación y materiales procedurales Blender; sin imágenes de referencia recortadas.

Para regenerar los renders:
```bash
blender -b -t 8 -P tools/asterforge/render_assets.py -- /tmp/asterforge-render
python - <<'PY'
from PIL import Image
from pathlib import Path
src=Path('/tmp/asterforge-render')
dst=Path('public/asterforge/visuals')
for file in src.glob('*.png'):
    image=Image.open(file).convert('RGBA')
    image.save(dst/(file.stem+'.webp'),quality=85,method=6)
    if file.stem=='aster-core':
        image.resize((1200,675),Image.Resampling.LANCZOS).save(dst/'aster-core-mobile.webp',quality=84,method=6)
PY
```

El fondo está resuelto con iluminación CSS estática y el canal alfa del render.
No requiere un motor 3D en el navegador, vídeo, partículas ni animaciones.

## Configuración pública
La CA y el destino BUY-IN mantienen la configuración existente. No se añade
una CA ni un perfil social de ejemplo. `VITE_ASTERFORGE_X_URL` permite enlazar
la cuenta oficial X cuando esté definida.

## Validación reproducible
```bash
npm run typecheck
npm run build
npm test -- --maxWorkers=2 __tests__/scripts/static-server.test.ts __tests__/scripts/bind-host.test.ts __tests__/utils/automation-flow-diagram.test.ts __tests__/routes/root-layout.test.tsx
AF_URL=http://127.0.0.1:4173 AF_CHROMIUM=/ruta/chromium node tools/asterforge/visual-smoke.mjs
```
Ejecutar el smoke con el frontend compilado servido previamente con fallback SPA.
El script comprueba portada y ocho módulos en 1440 × 900 y 390 × 844,
y portada/Home en 768 × 1024 y 3840 × 2160. Registra errores JavaScript,
carga de imágenes, desbordamientos, animaciones y navegación; guarda capturas
y JSON localmente. Las comprobaciones de UI no simulan servicios ni certifican
ejecución autenticada de agentes, Ollama o persistencia PostgreSQL.

### Resultados locales
- Typecheck y compilación correctos; 121 pruebas de regresión seleccionadas correctas.
- 22 comprobaciones Chromium correctas, navegación escritorio/móvil incluida;
  y revisión visual de la portada y los ocho módulos.
- El hook general de ESLint no pasa: aplica reglas de clases Tailwind y
  literales i18next a la interfaz AsterForge, que ya utiliza CSS propio y UI en
  inglés. No se modifican las reglas ni la configuración de seguridad.
