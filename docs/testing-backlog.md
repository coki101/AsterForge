# Etapa 2 · validación pendiente

- Instalación reproducible, tipos, lint y compilación. Migración limpia y repetida, compatibilidad de Studio y Canvas.
- Phantom real, cambio de cuenta, origen, nonce, sesión, cookies entre dominios, revocación y separación entre propietarios.
- Planes concurrentes, idempotencia, aprobación, reanudación, cuotas, caída del worker, proveedor ausente, cancelación y reconexión SSE.
- Firmas y cantidades SPL, lectura Mainnet, preparación sin envío en redes de desarrollo, permisos y caducidad en R2.
- Regresión del panel, rutas, Copy CA, Buy, preferencias y conservación de datos locales.
- Validar 006–009, invitaciones, revocaciones, permisos efectivos, cambio de privacidad y enlaces emitidos. Verificar SIWS y alternativa de firma, pérdida del worker entre fragmentos, salida duplicada, recuperación de conversación y aislamiento entre cuentas.
- Validar las integraciones con versiones fijadas, el perfil Docker aislado y la recuperación de encargos. Verificar la distribución exacta de restos, propiedad de recibos, posiciones y límites de liquidez en Devnet. Confirmar que no existe envío financiero en producción.

Usar una base PostgreSQL local desechable en 127.0.0.1. Tras migrar, con SITE_ORIGIN, SESSION_SECRET, los cinco módulos y las variables de despliegue local configurados, ejecutar ASTER_TEST_DB=1 node forge/private/functional.mjs. TEST_PUBLIC_MARKETS=true añade llamadas a Jupiter y GitHub. Para la prueba del navegador arrancar la compilación local con ASTERFORGE_SERVER=true y SITE_ORIGIN=http://127.0.0.1:8787. Ejecutar CHROMIUM=/ruta/al/binario node forge/private/browser-check.mjs. Verificar además node --test forge/isolate/runtime.test.mjs. No apuntar estas pruebas a una base de producción.

En la etapa de validación comprobar con dos cuentas la privacidad, las revisiones en conflicto, el streaming, las citas, la cancelación, las cuotas, la moderación y los votos semanales. Comprobar la correspondencia entre el ZIP y la revisión recibida en Studio.

SENTINEL · Validar rutas públicas, SSE, datos ausentes, extensiones y curvas, cuotas RPC, caché y antigüedad, relaciones, muestras y calibración de reglas, expiración y revocación, segregación entre usuarios, cola tras suspensión, comparación, PNG e impresión.

Actualización 4.5. Superados en entorno desechable los casos de reglas, autenticación por firma de prueba, propuestas Pi, publicación, revisión de bytes e invalidación, alertas y persistencia de Studio. Se mantiene la validación con dispositivos físicos, carga sostenida, historial multifuente y calibración empírica para la etapa específica.

5/7. Validar con Phantom dos sesiones, rotación de cinco activos bajo cuotas, vigencia de señales, concurrencia de órdenes, suspensión y recuperación, rechazos, cierres parciales, contabilidad y alertas. Contrastar RSI, pivotes y costes. Calibrar con conjuntos separados antes de considerar cualquier automatización financiera.


## GENESIS 6/7

Validar en Devnet firma Phantom, idempotencia, expiración, comisión neta, vesting, migración, autoridad, comprobación del ATA y rechazo de recibos repetidos antes de activar la distribución.

HELIOS · Validar saltos de slot, cambios entre capturas, residuos, idempotencia concurrente, vesting parcial, revocación, expiración, aislamiento entre usuarios, lotes y recuperación. Ver stage-two-handoff.md.

## Consolidación 8/8

Verificar aislamiento de equipos, reversión de permisos, cambio de wallet, revisiones privadas, reanudación con dos workers, huecos del proveedor, doble cierre, slots y vesting. Comprobar Qwen, v86 y GitHub con dispositivos y cuentas reales.
