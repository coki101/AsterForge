# Identidad visual de AsterForge

**Versión:** 1.0  
**Estado:** fundamentos visuales y biblioteca inicial implementados  
**Ámbito:** web pública, aplicación de escritorio y ocho áreas de producto

## Dirección de marca

AsterForge combina una base oscura de grafito azulado con violeta e índigo como colores de identidad, azul eléctrico para información y datos, y verde, ámbar y rojo para estados semánticos. La atmósfera es tecnológica y cinematográfica, pero la interfaz prioriza legibilidad, jerarquía y control.

La página de demostración es una vista de referencia independiente de la navegación del workspace: `/design-system`. No crea otra aplicación ni modifica las rutas o funcionalidades existentes de OpenHands.

## Activos vectoriales

| Archivo | Uso |
| --- | --- |
| `public/asterforge-mark.svg` | Símbolo vectorial independiente |
| `public/asterforge-logo-light.svg` | Wordmark para fondos oscuros |
| `public/asterforge-logo-dark.svg` | Wordmark para fondos claros |
| `public/asterforge-app-icon.svg` | Composición cuadrada para icono |
| `public/favicon.svg` | Favicon del producto |

El símbolo es una estrella de cuatro puntas con un núcleo interior. Se usa como identificador, no como decoración repetitiva.

**Estado del icono nativo de escritorio:** `public/asterforge-app-icon.svg` está disponible como máster vectorial. Los ficheros binarios que usa el empaquetado Electron (`electron/build-resources/icon.png`, `icon.ico` e `icon.icns`) todavía conservan el icono anterior y deben regenerarse/sustituirse antes de publicar instaladores AsterForge. El nombre del producto y los textos de ventana/errores de Electron sí se han actualizado.

## Paleta y tokens

Los tokens viven bajo el selector raíz `.af-theme` en `src/asterforge/asterforge.css`. Se mantienen namespaced para no alterar por accidente los estilos del frontend anfitrión.

| Token | Valor | Función |
| --- | --- | --- |
| `--af-bg` | `#070914` | Canvas principal |
| `--af-bg-raised` | `#0D1020` | Superficie elevada |
| `--af-bg-panel` | `#111426` | Paneles |
| `--af-bg-elevated` | `#171A2C` | Elementos elevados |
| `--af-violet` | `#8B5CF6` | Acción principal |
| `--af-indigo` | `#635BEE` | Acento secundario |
| `--af-blue` | `#48A0FF` | Datos e información |
| `--af-green` | `#35D49A` | Estado correcto |
| `--af-amber` | `#F5B84B` | Atención |
| `--af-danger` | `#FF6A8B` | Error o acción destructiva |
| `--af-text` | `#F5F4FF` | Texto principal |
| `--af-muted` | `#A4A8C2` | Texto secundario |
| `--af-subtle` | `#737B9B` | Metadatos |
| `--af-border` | rgba(165,170,230,.14) | Divisores y contornos |

### Tipografía

- Display y encabezados: Outfit, con pesos medios y tracking negativo.
- Texto de interfaz: Inter con fallback a la pila del sistema.
- Código, IDs y metadatos técnicos: IBM Plex Mono.

### Superficies y profundidad

Los tokens de radio son `--af-radius-sm`, `--af-radius-md`, `--af-radius-lg` y `--af-radius-xl`. Las superficies usan fondos en capas, bordes de bajo contraste, sombras profundas y transparencias reservadas para overlays y elementos flotantes.

## Componentes reutilizables

El módulo `src/asterforge/components.tsx` exporta:

- `AsterForgeSymbol` y `AsterForgeBrand`: símbolo y wordmark con versiones claras/oscuras y compactas.
- `AFButton`: variantes primary, secondary, ghost y danger; tamaños sm, md y lg; iconos, loading, disabled y atributos nativos.
- `AFCard`: contenedor de superficie reutilizable.
- `AFStatusPill`: estados success, info, warning, danger, neutral y violet, con pulso opcional.
- `AFEmptyState` y `AFFeedback`: estados vacíos y mensajes semánticos de feedback.
- `AFMetricCard`: métrica, cambio, icono y sparkline decorativo opcional.
- `AFSectionHeader`: encabezado de sección con kicker, título, descripción y acción.
- `AFIconTile`: primitiva compacta de icono y etiqueta.
- `AFEmptyState`: estado vacío con icono, explicación y acción opcional.
- `AFFeedback`: mensajes semánticos success, info, warning y danger, con roles accesibles `status` y `alert`.

Ejemplo de uso:

```tsx
import {
  AFButton,
  AFCard,
  AFMetricCard,
  AFStatusPill,
  AsterForgeBrand,
} from "#/asterforge/components";
import "#/asterforge/asterforge.css";
```

Envuelve las superficies que usen estos componentes con `.af-theme` para activar sus tokens.

## Ocho áreas del producto

La navegación y los iconos de referencia quedan definidos en la demostración para:

1. Home
2. Command Center
3. Neural Chat
4. Agent Builder
5. AI Flows
6. Infrastructure
7. Library
8. Configuration

La fase actual establece lenguaje visual y componentes base. No conecta todavía agentes, Ollama, Neural Chat, OpenHands, persistencia ni servicios de backend.

## Interacciones y accesibilidad

La vista permite seleccionar áreas de producto, ejecutar interacciones demostrativas, cambiar el modelo de ejemplo y activar una animación de workflow. Las interacciones no lanzan agentes ni escriben datos persistentes.

Los controles usan elementos HTML nativos, etiquetas asociadas, estados visibles, foco por teclado y `:focus-visible`. Se respeta `prefers-reduced-motion`.

## Ubicación de la implementación

- Componentes: `src/asterforge/components.tsx`
- Tokens y estilos: `src/asterforge/asterforge.css`
- Galería viva: `src/routes/asterforge-design-system.tsx`
- Registro de ruta: `src/routes.ts`
- Marca del documento y favicon: `src/root.tsx`, `public/favicon.svg`, `public/site.webmanifest`
- Activos vectoriales: `public/asterforge-*.svg`

## Próximas fases

Las ocho superficies deberán consumir este mismo módulo y mantener sus responsabilidades de dominio fuera de la capa visual. Amplía componentes sólo cuando exista un caso de uso y una API reutilizable; evita variantes visuales duplicadas por sección.


## Fase 2 — web pública y workspace

- Web pública AsterForge en `/`, con hero, capacidades, vista de producto, pasos, ventajas, CTA y footer.
- Workspace AsterForge en `/app/home`, con navegación lateral responsive y dashboard.
- Rutas preparadas para las ocho áreas bajo `/app/*`.
- Acceso directo al Agent Canvas original mediante `/conversations`, además de accesos contextuales a agentes y automatizaciones OpenHands.
- Los estados sin conexión y los indicadores vacíos son explícitos; no se muestran cifras ficticias como datos reales.
- Las pantallas interiores de las siete áreas no-home quedan como estructuras de preparación para la fase 3.
- La demo de producto de la web es una composición de presentación; no sustituye ni duplica el Agent Canvas.
