# Reglas 1.2
Máximos respectivos 20 permisos, 20 liquidez, 15 concentración, 15 conexiones, 10 lanzamiento, 10 historial del creador y 10 volumen. Suma de puntos sin extrapolar. Cada categoría incluye el motivo y sus cortes en risk.ts. Sin puntuación si la cobertura ponderada es inferior al 70%, faltan las primeras tres categorías o la muestra cubre menos del 10% de oferta. Clasificación desde 90, 83, 70 y 50. Heurística sin calibrar.

Emisión, congelación, delegado permanente activo, transferencias deshabilitadas, pausa activa, tarifa configurada desde 2000 pb, liquidez inferior a 10.000 USD o caída desde 50% y posición individual no atribuida en curva desde 50% pueden bloquear la política. No demuestran fraude. Las alertas nunca impiden consultar el informe.

La puntuación conserva la suma de puntos conocidos y publica el peso desconocido. Una señal crítica bloquea incluso con buena puntuación. Mayor correlación inicial recibe menos puntos. La confianza describe la disponibilidad de evidencias. No es una probabilidad.

GET /api/v1/security/policies/outcomes agrupa la primera comparación elegible por mint y par entre 24 y 48 horas después. Cuenta descensos de al menos 50 % en liquidez USD. Excluye informes sin seguimiento. La selección y retención limitadas impiden inferir precisión predictiva. No se ajustan umbrales automáticamente.
