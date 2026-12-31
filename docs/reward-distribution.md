# Cierre por lanzamiento
El worker lee recibos finalizados cada minuto con bloqueo transaccional. Límite de 3000 posiciones por captura. La política observed-24h-v1 rechaza huecos superiores a 180 segundos y la desaparición o mutación de recibos. No detecta operaciones completas entre capturas. Requiere indexación histórica antes de producción financiera.

Un manifiesto por lanzamiento y recibo, con mint, raíz, pruebas por wallet, slots y calendario. Formato de Solana Foundation Rewards, Keccak mediante @noble/hashes. El cierre solo crea una propuesta. Cada mint se concilia independientemente. Auto muestra el catálogo y las otras estrategias filtran descubrimiento sin alterar derechos.
