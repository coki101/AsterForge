# Continuación de la demo

Conservar la estructura React Router. El archivo src/asterforge/demo/data.ts contiene los tipos y una instantánea central de ejemplo. Sustituir sample por un estado de simulación compartido con escrituras únicas y versionado en IndexedDB. El propietario actual de los borradores y pausas es Demo en console.tsx. Conectar los controles y las métricas a ese estado. Generar los gráficos pequeños a partir de series calculadas y reemplazar candles y los marcadores de ejemplo en chart.tsx. Las cifras de las pantallas no representan un historial económico conciliado.

Para la segunda fase, registrar cada movimiento virtual una sola vez, separar efectivo, activos y reservas, y comprobar consistencia al pausar, recargar y reiniciar. Validar fuentes públicas, unidades y antigüedad de precios. Mantener separación entre el estado de la demo y los datos privados del Workspace. Conservar la etiqueta de simulación. No enviar órdenes a mercados ni registrar activos en cadena.
