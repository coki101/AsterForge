# Registro de limpieza conservadora

**Fecha:** 26 de diciembre de 2026  
**Base:** `main` en `507f62dedd116610853e29292ba43bb6a1182573`  
**Rama:** `cleanup/remove-generated-dist-2026-12-26`

## Eliminado

### Salida compilada versionada en `dist/`

Se retiraron estos archivos:

- `dist/index.html`
- `dist/assets/index-Bn5JWOS2.css`
- `dist/assets/index-C2abM_yN.js`

Justificación:

- El manifiesto raíz define `npm run build` como `vite build`.
- El documento fuente de la app es `index.html`, que carga `/src/main.tsx`; los archivos de `dist/` son la salida empaquetada, no fuentes.
- `.gitignore` ya excluye `dist/`, por lo que conservar esos archivos versionados contradecía la política de artefactos generados.
- Los hashes de CSS/JS del README apuntaban a esos bundles antiguos.

La carpeta queda vacía y desaparece del árbol Git. El build debe generar nuevamente `dist/` desde el código fuente antes de servirlo.

### `INSTALL-ASTERFORGE-COMPLETO.sh`

Se retiró el instalador raíz antiguo.

Justificación:

- Es un script de bootstrap que ejecuta `npm install` directamente.
- Sobrescribe archivos de aplicación existentes mediante múltiples bloques `cat > src/...`, incluidos `src/App.tsx`, fixtures de datos y componentes.
- Inserta datos mock y ejemplos estáticos, en vez de instalar la aplicación existente de forma no destructiva.
- Termina con un mensaje de continuación/incompletitud y no forma parte del flujo documentado en los README consultados.

Mantenerlo como instalador oficial permitiría sobrescribir el frontend actual y degradar el proyecto al scaffold incluido en el script.

## Documentación ajustada

En `README.md` se eliminaron estadísticas y hashes históricos del build (2.919 módulos, 16,55 s y nombres hash de los bundles). Se sustituyeron por instrucciones reproducibles:

```bash
npm ci
npm run build
```

El README aclara que `dist/` se genera localmente y no se mantiene versionado.

## Duplicidades revisadas y conservadas

### `vite.config.js` y `vite.config.ts`

No se borraron. El `package.json` raíz ejecuta los comandos de Vite sin pasar `--config`, y `vite.config.js` configura la SPA AsterForge actual. `vite.config.ts` contiene configuración extensa para React Router, Canvas upstream, Vite library build, test suites y dependencias de OpenHands. No se pudo demostrar con ejecución real que todas las rutas de Canvas/lib tengan un flujo alternativo ya cubierto; eliminarlo arriesgaría romper builds y capacidades originales.

### `hero.ts`

Se conservó porque su comentario en el propio archivo indica que es un disparador de build para `resolve-affected-tests`. No es un módulo vacío sin función.

### Pruebas y evidencias

No se borraron `tests/`, `__tests__/`, `test-evidence/`, `.screenshots/` ni documentación de verificación. Son código de prueba o evidencias potencialmente útiles, no artefactos de build sustituibles.

## Estado de validación

- Árbol Git de la rama tras retirar `dist/`: consultado; no contiene entradas `dist/*`.
- Build y regeneración de `dist/`: pendiente de ejecutar en un runner con Node/npm.
- Tests, typecheck y arranque: no ejecutados en esta sesión.
- `main`: sin modificar.
- Ramas funcionales: sin modificar.
- Neon y otros servicios de datos: sin conexión ni escrituras.

No se afirma que el producto compile o arranque tras esta limpieza hasta que esas órdenes se ejecuten.
