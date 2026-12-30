# NEXUS · 5/7

/app/trading abre el mercado. Las subrutas discover, scanner, strategies, portfolio, alerts, backtesting y battle comparten una terminal. El asistente carga evidencia en el borrador privado que el usuario puede revisar antes de enviarlo. La IA no cambia límites.

## Precios y scanner

GET /api/v1/trading/markets/:mint admite price, candles, history, indicators, structure, order-flow, accumulation y decision como sufijos. frame acepta 1s, 5s, 15s, 30s, 1m, 5m, 15m, 1h, 4h, 1d y 1w. before usa segundos Unix en el histórico de minuto o superior. 500 barras por consulta, retención objetivo de 2000 por serie. GET discover/new y discover/trending consultan perfiles y promoción de DEX Screener. El listado no acredita demanda.

V6 usa consultas periódicas, 15 s de caché para marcas, 16 s para operaciones y 45 s para históricos. Máximo de dos consultas concurrentes y 26 por minuto a GeckoTerminal por proceso. Tras fallo hay espera. Las operaciones se deduplican por ID, se ordenan y se conservan hasta 3000 por pool en 40 pools en memoria. Una ventana sin observaciones no acredita ausencia de operaciones. El navegador puede completar la vista, nunca el histórico autorizado. DEX Screener proporciona marcas indicativas sin volumen asignado a cada vela.

POST scanner/start acepta mints, pins, watch, auto y windowSeconds. Hasta cinco activos y treinta candidatos totales. pause, resume, stop y rotate son acciones POST. GET scanner devuelve estado. El worker reserva dos perfiles cada 15 s y programa el siguiente turno tras 25 s más procesamiento. Se rotan activos bloqueados, congelados o sin datos con cola si no están fijados ni abiertos. SSE existente para scanner, señales, órdenes, replay y alertas. El acceso privado usa sesión y control de origen.

## Análisis, señales y riesgo

technical.ts calcula sobre cierres SMA, EMA, MACD, RSI, Stoch RSI, ROC, ATR, ADX, Supertrend, Bollinger, volatilidad, volumen relativo, VWAP aproximado por precio típico y OBV en USD. Pivotes con dos vecinos por lado y ruptura del rango previo de veinte barras. sample.ts pondera volumen, delta, compradores, estructura, flujo seguido, liquidez, compresión y persistencia. El máximo baja a 39 con poca muestra o concentración. Direcciones distintas no prueban independencia. FIFO y grafo se consultan desde SENTINEL.

POST strategies versiona reglas ALPHA, MOMENTUM, SHIELD, WHALE, GENESIS, SWING y CUSTOM. GET signals conserva cambios. POST risk/limits y risk/emergency-stop gestionan exposición, pérdidas y bloqueo. Se exige evaluación 1.2 vigente y elegible. POST alerts/save, toggle y delete gestionan cruces por activo, métrica y sentido. GET alerts/history muestra avisos internos.

## Ejecución exclusivamente virtual

POST quotes devuelve información de Jupiter en unidades mínimas. POST paper/accounts, orders, auto, close y reset gestionan una cuenta privada por propietario. GET paper/history muestra las últimas cien anotaciones. Una compra requiere señal y una marca posterior del mismo pool. Impacto aproximado en puntos básicos igual a 20000 por nominal dividido por liquidez USD. Comisiones y deslizamiento se descuentan en ambos sentidos. Los límites de pérdida usan resultados realizados. El scanner debe estar activo para salidas automáticas.

POST backtests evalúa 55 a 500 barras guardadas para MOMENTUM, SWING o SHIELD. Entrada a apertura posterior, costes fijos y huecos informados. El modo estricto exige informe coetáneo. El estudio técnico sin elegibilidad no habilita entradas. GET backtests/history recupera parámetros y operaciones. GET battles muestra la temporada pública de siete días, seis reglas, capital virtual igual, clasificaciones por resultado realizado y eventos paginados con offset. Las interrupciones superiores a 150 s quedan registradas. Ningún resultado acredita rendimiento financiero real.
