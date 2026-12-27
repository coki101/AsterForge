# AsterForge · Panel operativo

La aplicación servida es React Router en src/routes. Los ocho módulos comparten Phosphor Duotone de React Icons y el símbolo vectorial de la marca. El gráfico de anillo y las tendencias usan d3-shape. La escena original se generó a 1536 × 1024 y el retrato a 1254 × 1254. La portada elige WebP de 560, 960 o 1536 píxeles. El retrato solo aparece al seleccionar una definición en Agent Builder. Son imágenes generadas, sin modelo 3D editable ni certificación de renderizado físico.

## Fuentes y alcance

- El panel lee las colecciones agents, flows y executions mediante el almacén existente. Con una sesión local autorizada y PostgreSQL habilitado se leen registros de studio.af_record mediante state. La puerta de acceso exige clave de sesión, origen válido y conexión local. El esquema actual admite un espacio local. No habilitarlo en Internet como si fuera multiusuario.
- En la web pública el historial se limita al almacenamiento de ese perfil de navegador. Los perfiles compartidos no ofrecen aislamiento de cuentas. La interfaz indica la fuente. La nube no recibe el historial local. No se muestran credenciales.
- Las escrituras de la aplicación notifican al panel. Los cambios en otras pestañas usan storage. Las colecciones de base de datos se vuelven a consultar cada 15 segundos con la pestaña visible. OpenHands consulta las 20 sesiones recientes cada cinco segundos y Ollama su catálogo cada 30 segundos. Si faltan servicios se muestra su indisponibilidad.
- Agentes activos cuenta identificadores distintos de ejecuciones directas vinculadas por sesión y backend a una sesión running confirmada. Es una vista parcial de las 20 sesiones más recientes. No se infiere identidad de nodos de workflow ni actividad histórica de un estado guardado.
- Ejecuciones cuenta IDs únicos con inicio válido en el intervalo. La vista usa el último estado registrado. El historial admite hasta 500 registros. Las barras apilan éxitos, fallos y cancelaciones por inicio. El anillo incluye los otros estados observados. El desplegable muestra resultados y eventos.
- Éxito es 100 × completadas / (completadas + fallidas). Tiempo medio es la media en segundos de fin menos inicio para completadas con duración válida no negativa. Sin denominador se muestra una raya.
- 24H cubre 24 horas móviles. Los demás filtros incluyen el día local en curso y los días naturales anteriores hasta completar el periodo. Comparación relativa contra el bloque anterior completo si su valor es positivo. Las fechas siguen la zona del navegador. La actividad reciente y el inventario son globales al espacio local.
- Modelos disponibles procede de Ollama. Los modelos configurados proceden de las definiciones. No hay contabilidad verificable de tokens ni un nombre autenticado en el servidor público.
- El CA permanece en src/asterforge/token-config.ts y X depende de VITE_ASTERFORGE_X_URL. Copy CA y BUY-IN permanecen desactivados hasta configurar el contrato. X solo aparece con un enlace válido.

## Verificación

Ejecutar npm ci, npm run build, npm run typecheck y node --test scripts/tests/asterforge*.mjs. La prueba de PostgreSQL requiere ASTERFORGE_TEST_DATABASE_URL apuntando a una base local desechable af_workspace_test. Las pruebas del proveedor utilizan un servidor de prueba. Para comprobar un flujo sin proveedor, crear un workflow, añadir Manual Trigger, escribir una entrada, ejecutar y consultar el detalle en Home.
