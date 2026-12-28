# AsterForge · Contabilidad de la simulación

El esquema de estado es la versión 3, dentro del almacén IndexedDB existente. La portada y las vistas de la app comparten el mismo registro. Cada cambio parte de una copia y se comprueba antes de la escritura. Web Locks, BroadcastChannel y el instante de la última escritura coordinan pestañas. Si no hay almacenamiento se utiliza memoria local. La migración conserva agentes, proyectos, posiciones y saldos, liquida créditos pendientes del viejo modelo y retira sus máquinas. Las ofertas heredadas conservan 10.000 lotes públicos y se asimilan a una oferta de 100.000 unidades. Las compras externas históricas, antes anónimas, se agrupan en un participante para conciliar los lotes. Se puede exportar la partida antes de reemplazarla.

## Emisión

GENESIS usa 10.000 lotes para la fracción pública. El resto se clasifica como equipo, tesorería, liquidez y reserva de minería. El calendario de equipo informa de la fecha de desbloqueo, sin gestión de una cartera separada para el equipo. La liquidez queda bloqueada en el agente hasta la liquidación. Una cancelación previa al lanzamiento no emite tokens. Una oferta programada sin presupuesto en la ejecución falla. El reloj de la minería y el del mercado son independientes.

HELIOS reserva exactamente el 10 % en milésimas de token. En cada segundo virtual elegible calcula la diferencia de emisión acumulada mediante división entera. Se usa BigInt en productos que exceden la precisión segura. Cada depósito se reparte entre sus destinos una sola vez. Las diferencias entre prefijos de pesos acumulados conservan las milésimas y el orden rota. Las fracciones se acumulan por participante hasta el siguiente intervalo de liberación, incluido el último parcial. No se recalculan por fotograma. Sin participantes se congela la emisión. El bloqueo de reclamaciones se cuenta desde la apertura. El libro separa devengado, distribuido, reclamado y vendido. No se suman tokens de distintos proyectos. La valoración en USDC se calcula con el precio de cada mercado virtual, sin garantía de liquidez.

El reparto cuesta O(participantes × piscinas activas) por segundo virtual. Se inicializan 180 participantes sintéticos y una cuenta local, cuatro piscinas en curso, dos programadas y una ya distribuida tras 75 segundos de reproducción. El historial conserva 400 acontecimientos y consolida el efecto contable anterior. Se admiten 18 agentes, 20 borradores y 90 proyectos. Por rendimiento se detienen los lanzamientos automáticos al llegar a 60 proyectos (75 en partidas migradas), dejando capacidad para la creación manual. No se borran saldos para abrir espacio.

## Mercados

Las compras externas usan demanda generada con semilla y generan la comisión del creador. Las compras manuales usan el capital del agente. Fixed Price mantiene el precio, Fair Launch sube hasta 1,5 veces, Bonding Curve hasta 3 veces y Presale aplica un descuento del 20 % antes de graduarse. La profundidad de compra de recompensas es un presupuesto virtual externo inicialmente igual a la garantía del creador. Se consume por venta. La liquidación devuelve la garantía al creador. La venta por NEXUS descuenta la comisión del proyecto, el 0,1 % y el impacto según profundidad. La conversión de USDC a staking simula 0,10 USDC por unidad más 1 %. Las fracciones insuficientes para una unidad se conservan en efectivo. Solo los cobros futuros se automatizan tras autorizar una política. La estrategia Hold es predeterminada. BTC y ETH conservan sus series sintéticas. SOL usa velas de mercado y ejecución local, como detalla la guía de la demo.

## Alcance

No hay contratos inteligentes ni custodia. El perfil local no sirve para demostrar titularidad ni rendimiento. Las clasificaciones corresponden a participantes generados, no a usuarios reales. No se debe utilizar este estado modificable por el cliente para operaciones financieras.

## Revisión local y posiciones

screening.ts comprueba liquidez (20), bloqueo (15), equipo y tesorería (15), comisiones (15), concentración (15), actividad (10) y límites de distribución (10). Se exige un informe vigente y se repiten los controles al entrar. La liquidez mínima de 100 dólares virtuales, tres compradores, 25 de volumen, concentración máxima del 45 % y 30 segundos restantes de bloqueo son supuestos de esta demo.

La posición del agente ocupa el índice cero de bids. Las compras y ventas del público usan los demás índices. Los lotes de NEXUS alteran la misma curva y el mismo volumen. Se limita cada compra al 25 % de la profundidad y se aplica la comisión correspondiente más 0,05 %. El cierre por objetivo, pérdida, bloqueo crítico, liquidación o 90 segundos virtuales libera los lotes. La sesión anterior recibe un escritorio vacío al restaurarse. Los controles se prueban en screening.test.ts.
