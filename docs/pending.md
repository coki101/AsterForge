# Pendientes

- Configurar las URL de Neon y orígenes, SESSION_SECRET de al menos 32 caracteres y CREDENTIAL_ENCRYPTION_KEY de 32 bytes en base64. Credenciales opcionales de Helius, GitHub y modelos. Configurar proveedor y modelo por defecto o por agente. Ollama requiere un servidor accesible. Los proveedores de pago están desactivados.
- Aplicar 004 y 005 en el entorno autorizado. Preparar API, worker persistente, dominio, política de cookies y bucket privado S3/R2. En Render no se acepta almacenamiento local.
- Definir AFORGE_MIN_RAW y la lista AFORGE_HOLDER_FEATURES si se desea restringir runs. No hay estado STAKER hasta HELIOS.
- Falta el inicio nativo de Wallet Standard. Phantom utiliza signMessage con desafío de dominio. No hay administración completa de organizaciones, roles o permisos delegados, ni panel para todas las operaciones de archivos, perfiles y dispositivos. Los límites HTTP son por proceso.
- Falta conciliación de objetos huérfanos, política de retención, telemetría de salud de proveedores y tarificación exacta. La reserva de tokens es estimada y un fallo puede conservarla. Recuperación por tarea, sin reanudar un flujo parcial del proveedor ni garantía de una única llamada remota.
- Faltan validadores de detalle por dominio, herramientas de los agentes, GitHub App, aislamiento remoto y adaptadores especializados de los prompts 2–7. La ruta GitHub actual lee metadatos del repositorio. La simulación previa permanece separada.
