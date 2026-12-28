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
