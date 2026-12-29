# Integraciones de ASTER CORE

Se amplían el servicio Node y la consola React del fork coki101/AsterForge de OpenHands/OpenHands (MIT). Se reutilizan react-icons/pi, la configuración pública y el pool de node-postgres. El SDK de OpenHands sigue en forge/private/engine.ts para la etapa de Studio.

Dependencias directas de forge/private según el lockfile. Integración en código pendiente de validación.

| Paquete | Versión | Licencia | Origen |
|---|---|---|---|
| @ai-sdk/anthropic | 2.0.118 | Apache-2.0 | [ vercel/ai ](https://github.com/vercel/ai) |
| @ai-sdk/google | 2.0.116 | Apache-2.0 | [ vercel/ai ](https://github.com/vercel/ai) |
| @ai-sdk/openai | 2.0.146 | Apache-2.0 | [ vercel/ai ](https://github.com/vercel/ai) |
| @aws-sdk/client-s3 | 3.922.0 | Apache-2.0 | [ aws/aws-sdk-js-v3 ](https://github.com/aws/aws-sdk-js-v3) |
| @aws-sdk/s3-request-presigner | 3.922.0 | Apache-2.0 | [ aws/aws-sdk-js-v3 ](https://github.com/aws/aws-sdk-js-v3) |
| @langchain/core | 0.3.79 | MIT | [ langchain-ai/langchainjs ](https://github.com/langchain-ai/langchainjs) |
| @langchain/langgraph | 0.4.9 | MIT | [ langchain-ai/langgraphjs ](https://github.com/langchain-ai/langgraphjs) |
| @solana/web3.js | 1.98.4 | MIT | [ solana-foundation/solana-web3.js ](https://github.com/solana-foundation/solana-web3.js) |
| @types/pg | 8.23.1 | MIT | [ DefinitelyTyped/DefinitelyTyped ](https://github.com/DefinitelyTyped/DefinitelyTyped) |
| ai | 5.0.303 | Apache-2.0 | [ vercel/ai ](https://github.com/vercel/ai) |
| bs58 | 6.0.0 | MIT | [ cryptocoinjs/bs58 ](https://github.com/cryptocoinjs/bs58) |
| drizzle-orm | 0.44.7 | Apache-2.0 | [ drizzle-team/drizzle-orm ](https://github.com/drizzle-team/drizzle-orm) |
| pg | 8.23.1 | MIT | [ brianc/node-postgres ](https://github.com/brianc/node-postgres) |
| pg-boss | 10.3.3 | MIT | [ timgit/pg-boss ](https://github.com/timgit/pg-boss) |
| zod | 3.25.76 | MIT | [ colinhacks/zod ](https://github.com/colinhacks/zod) |

providers.ts integra AI SDK con OpenAI, Gemini, Anthropic y chat compatible para Qwen, Ollama y un destino configurado por el operador. storage.ts usa AWS SDK para S3 y R2. solana.ts usa RPC JSON, Helius y web3.js. auth.ts verifica Ed25519 con Node. registry.ts distingue integraciones configuradas de futuras. El estado configurado indica parámetros presentes, sin sondeo externo.

### Ampliación de los cinco agentes

| Paquete | Versión | Licencia | Uso |
|---|---|---|---|
| @wallet-standard/app | 1.1.1 | Apache-2.0 | Descubrimiento y eventos |
| @solana/wallet-standard-features | 1.5.0 | Apache-2.0 | Firma de mensajes y SIWS |
| @openhands/typescript-client | 1.73.1 | MIT | Agent Server y DockerExecutionWorkspace |
| @meteora-ag/dynamic-bonding-curve-sdk | 2.0.1 | MIT | Creación y consulta de pools DBC |
| @meteora-ag/cp-amm-sdk | 1.5.1 | MIT | Posiciones y liquidez DAMM v2 |
| @mithraic-labs/token-staking | 1.1.7 | MIT | Recibos, depósito, retirada y claim |
| @solana/spl-token | 0.4.15 | Apache-2.0 | Cuentas token |
| @coral-xyz/anchor | 0.31.1 y 0.28.0 | MIT o Apache-2.0 | Meteora y alias stake-anchor para el IDL de staking |

Fuentes públicas de investigación mediante GitHub y Hacker News Algolia. Precios por DexScreener y cotizaciones con Jupiter /swap/v2/order sin firmante. OpenHands requiere instalar las dependencias de la raíz y de forge/private en el worker, URL del Agent Server, clave, ID de perfil y aislamiento remoto Docker. OPENHANDS_ISOLATED solo declara una configuración externa. Exigir modelo local configurado o autorización explícita de proveedores de pago. Si no se conoce el resultado de una creación remota, needs_review evita duplicar el trabajo.

## Inferencia y aislamiento

[SmolLM2-135M-Instruct](https://huggingface.co/HuggingFaceTB/SmolLM2-135M-Instruct) con [pesos GGUF Q4_K_M](https://huggingface.co/bartowski/SmolLM2-135M-Instruct-GGUF), Apache-2.0. Motor [node-llama-cpp](https://github.com/withcatai/node-llama-cpp) 3.14.5 MIT. El modelo pequeño tiene una ventana de 1024 tokens y genera hasta 144 tokens por respuesta. Apto para borradores breves. No verificar datos ni ejecutar decisiones financieras con estas salidas.

Studio local ejecuta JavaScript en QuickJS WASM en un Web Worker descartable, con límites de memoria, tiempo y salida. OpenHands remoto permanece bloqueado hasta configurar un Agent Server con Docker aislado, clave, perfil y modelo en las variables indicadas en .env.example. No usar ejecución de host. El aislamiento del servidor se debe verificar antes de activar OPENHANDS_ISOLATED y FEATURE_BUILD_STUDIO.
