# ASTERFORGE · Motor gráfico
**One mission. Multiple minds.** — Entrega visual independiente sobre `asterforge-functional-final`.

## Uso
1. Instalar y arrancar en el equipo autorizado según [ASTERFORGE-CONNECT.md](ASTERFORGE-CONNECT.md).
2. Abrir la dirección loopback indicada por CONNECT; iniciar sesión o crear cuenta.
3. En **Configuration → Graphics & motion**, elegir Low, Balanced, High o Ultra. Se guarda localmente. El ajuste inicial considera tamaño de pantalla, CPU, memoria disponible para la API de navegador y si el renderizador WebGL reporta software. No equivale a una prueba de GPU.
4. Si el dispositivo no admite WebGL, desactivar 3D o si se pierde el contexto, se muestra la ilustración original estática. Se conserva el estado real y toda la navegación.
5. Arrastrar ASTER CORE para orbitar. En ASTER GRID seleccionar perfiles registrados para ver modelo, instrucciones, estado, misiones y descargas. En AI Flows seleccionar agentes, arrastrar/reordenar, o usar flechas para configurar el orden real persistido; se puede ampliar y desplazar la lista de nodos.

## Perfiles
| Perfil | DPR máximo (antes de ajuste) | Segmentos | Placas/anillo | Partículas máximas activas | Solicitudes de frame/s |
|---|---:|---:|---:|---:|---:|
| Low | 0.75 | 24 | 12 | 24 | 24 |
| Balanced | 1 | 40 | 20 | 48 | 30 |
| High | 1.5 | 64 | 28 | 96 | 60 |
| Ultra | 2 | 80 | 36 | 160 | 60 |

Los límites no son una garantía de FPS. Three.js/R3F usa renderizado bajo demanda, instancias para placas y pernos, malla GLB local de armadura PBR y mapa de entorno procedural PMREM. Low omite el tercer anillo; se ajusta DPR si un muestreo sostenido es lento. La escena no mantiene un canvas activo cuando sale de pantalla; se detienen las solicitudes de frame con pestaña oculta y se liberan el mapa de entorno y contexto al desmontar. Se conserva en caché local de la aplicación un único GLB sin texturas externas. Reduce movimiento respeta tanto la configuración del navegador como el control del usuario. La alternativa estática no representa transmisiones activas.

## Evidencia operativa
`forge/private/core/007.sql` añade metadatos de agente, fase y estado a eventos reales existentes (sin cambiar su texto). Los eventos se leen con control de propietario, del mismo registro que el SSE del chat, en el resumen de trabajos activos; Command Center se actualiza cada dos segundos. El estado planning solo aparece al evento de inicio de planificación, y multi-agent cuando hay más de un agente con ejecución iniciada y no finalizada. No se asigna actividad a un perfil solo por pertenecer a la plantilla: asignado no significa ejecutando. Los registros antiguos sin metadatos conservan su historial, pero no se reconstruyen fases no registradas. El estado invitado es **Not connected**. Las partículas de transferencia aparecen exclusivamente durante fases activas; movimientos de anillos con motor parado son ambientales.

## Recursos
- `public/aster/mark.svg`: marca vectorial transparente y favicon, dibujo original.
- `public/aster/reactor-fallback.svg`: ilustración de reactor original.
- `public/aster/armor.glb`: malla original de titanio con materiales PBR, 42 160 bytes; reproducible con `node scripts/aster/build-armor.mjs`.
- `src/aster/visual/ReactorScene.tsx`: anillos, reactor, esfera, placas, pernos, energía, iluminación y partículas 3D en tiempo real.
- `src/aster/visual/AgentGlyph.tsx`: iconografía vectorial original de diez especialidades y módulo personalizado. ASTER GRID usa módulos estilizados CSS, no diez escenas WebGL independientes.
- `src/index.css`: sistema global esmeralda/titanio, contraste, focus, layout adaptable, transiciones.
- No se importó el banner de referencia al repositorio, no se recortaron imágenes ni se descargaron modelos comerciales. No hay CDN requerido. React, Three.js, React Three Fiber, Drei, Framer Motion y Recharts ya estaban instalados. No se añadió infraestructura ni nueva licencia de pago.

## Reproducir
Desde la raíz, con Node compatible con el núcleo:

```sh
npm ci --ignore-scripts
npm run typecheck
npm run build
npm run test:run
npm run test:core
npm audit
# Terminal 1: datos desechables (no usar una cuenta ni base de producción).
ASTER_STATE_DIR="$(mktemp -d)" npm start
# Terminal 2: Playwright Python con Chromium local.
CHROME=/ruta/a/chromium ASTER_VISUAL_DIR=/tmp/aster-visual/after python forge/visual-browser.py
CHROME=/ruta/a/chromium python forge/core-browser.py
# La auditoría usa axe-core instalado localmente, sin CDN.
AXE_JS=/ruta/a/axe.min.js CHROME=/ruta/a/chromium python forge/visual-a11y.py
```

El informe de navegador distingue FPS de la página (requestAnimationFrame) de muestras de frames de la escena, draw calls, triángulos, objetos de geometría/textura (no bytes de memoria GPU) y desmontaje del canvas. Las capturas son de cuentas desechables, no de clientes. El archivo de resultados de la rama está en `docs/visual-validation/`.

## Límites deliberados
La escena 3D es una implementación hard-surface procedural original, no un render fotorrealista fuera de línea ni una certificación AAA; faltan un set detallado de modelos 3D individuales, fondos/atlas PBR 4K de estudio y mediciones de calidad/rendimiento sobre GPU física. La red de agentes representa asignaciones y eventos, no rastrea tokens o tráfico entre tareas que el backend no publique. AI Flows edita secuencias programadas que el servicio existente soporta; no se presenta como un editor DAG arbitrario. La validación no certifica que un modelo Ollama o Agent Server esté conectado si el host no lo ofrece, ni permite herramientas no autorizadas. No se añadió simulación del motor. El despliegue y la parte final de seguridad quedan en PROMPT 3/3.
