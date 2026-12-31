# Integraciones de ASTER CORE

Se amplían el servicio Node y la consola React del fork coki101/AsterForge de OpenHands/OpenHands (MIT). Se reutilizan react-icons/pi, la configuración pública y el pool de node-postgres. El SDK de OpenHands sigue en forge/private/engine.ts para la etapa de Studio.

Dependencias directas de forge/private según el lockfile. Integración en código pendiente de validación.

| Paquete                       | Versión | Licencia   | Origen                                                                                    |
| ----------------------------- | ------- | ---------- | ----------------------------------------------------------------------------------------- |
| @ai-sdk/anthropic             | 2.0.118 | Apache-2.0 | [ vercel/ai ](https://github.com/vercel/ai)                                               |
| @ai-sdk/google                | 2.0.116 | Apache-2.0 | [ vercel/ai ](https://github.com/vercel/ai)                                               |
| @ai-sdk/openai                | 2.0.146 | Apache-2.0 | [ vercel/ai ](https://github.com/vercel/ai)                                               |
| @aws-sdk/client-s3            | 3.922.0 | Apache-2.0 | [ aws/aws-sdk-js-v3 ](https://github.com/aws/aws-sdk-js-v3)                               |
| @aws-sdk/s3-request-presigner | 3.922.0 | Apache-2.0 | [ aws/aws-sdk-js-v3 ](https://github.com/aws/aws-sdk-js-v3)                               |
| @langchain/core               | 0.3.79  | MIT        | [ langchain-ai/langchainjs ](https://github.com/langchain-ai/langchainjs)                 |
| @langchain/langgraph          | 0.4.9   | MIT        | [ langchain-ai/langgraphjs ](https://github.com/langchain-ai/langgraphjs)                 |
| @solana/web3.js               | 1.98.4  | MIT        | [ solana-foundation/solana-web3.js ](https://github.com/solana-foundation/solana-web3.js) |
| @types/pg                     | 8.23.1  | MIT        | [ DefinitelyTyped/DefinitelyTyped ](https://github.com/DefinitelyTyped/DefinitelyTyped)   |
| ai                            | 5.0.303 | Apache-2.0 | [ vercel/ai ](https://github.com/vercel/ai)                                               |
| bs58                          | 6.0.0   | MIT        | [ cryptocoinjs/bs58 ](https://github.com/cryptocoinjs/bs58)                               |
| drizzle-orm                   | 0.44.7  | Apache-2.0 | [ drizzle-team/drizzle-orm ](https://github.com/drizzle-team/drizzle-orm)                 |
| pg                            | 8.23.1  | MIT        | [ brianc/node-postgres ](https://github.com/brianc/node-postgres)                         |
| pg-boss                       | 10.3.3  | MIT        | [ timgit/pg-boss ](https://github.com/timgit/pg-boss)                                     |
| zod                           | 3.25.76 | MIT        | [ colinhacks/zod ](https://github.com/colinhacks/zod)                                     |

providers.ts integra AI SDK con OpenAI, Gemini, Anthropic y chat compatible para Qwen, Ollama y un destino configurado por el operador. storage.ts usa AWS SDK para S3 y R2. solana.ts usa RPC JSON, Helius y web3.js. auth.ts verifica Ed25519 con Node. registry.ts distingue integraciones configuradas de futuras. El estado configurado indica parámetros presentes, sin sondeo externo.

### Ampliación de los cinco agentes

| Paquete                               | Versión         | Licencia         | Uso                                                 |
| ------------------------------------- | --------------- | ---------------- | --------------------------------------------------- |
| @wallet-standard/app                  | 1.1.1           | Apache-2.0       | Descubrimiento y eventos                            |
| @solana/wallet-standard-features      | 1.5.0           | Apache-2.0       | Firma de mensajes y SIWS                            |
| @openhands/typescript-client          | 1.73.1          | MIT              | Agent Server y DockerExecutionWorkspace             |
| @meteora-ag/dynamic-bonding-curve-sdk | 2.0.1           | MIT              | Creación y consulta de pools DBC                    |
| @meteora-ag/cp-amm-sdk                | 1.5.1           | MIT              | Posiciones y liquidez DAMM v2                       |
| @mithraic-labs/token-staking          | 1.1.7           | MIT              | Recibos, depósito, retirada y claim                 |
| @solana/spl-token                     | 0.4.15          | Apache-2.0       | Cuentas token                                       |
| @coral-xyz/anchor                     | 0.31.1 y 0.28.0 | MIT o Apache-2.0 | Meteora y alias stake-anchor para el IDL de staking |

Fuentes públicas de investigación mediante GitHub y Hacker News Algolia. Precios por DexScreener y cotizaciones con Jupiter /swap/v2/order sin firmante. OpenHands requiere instalar las dependencias de la raíz y de forge/private en el worker, URL del Agent Server, clave, ID de perfil y aislamiento remoto Docker. OPENHANDS_ISOLATED solo declara una configuración externa. Exigir modelo local configurado o autorización explícita de proveedores de pago. Si no se conoce el resultado de una creación remota, needs_review evita duplicar el trabajo.

## Inferencia y aislamiento

[SmolLM2-135M-Instruct](https://huggingface.co/HuggingFaceTB/SmolLM2-135M-Instruct) con [pesos GGUF Q4_K_M](https://huggingface.co/bartowski/SmolLM2-135M-Instruct-GGUF), Apache-2.0. Motor [node-llama-cpp](https://github.com/withcatai/node-llama-cpp) 3.14.5 MIT. El modelo pequeño tiene una ventana de 1024 tokens y genera hasta 144 tokens por respuesta. Apto para borradores breves. No verificar datos ni ejecutar decisiones financieras con estas salidas.

Studio local ejecuta JavaScript en QuickJS WASM en un Web Worker descartable, con límites de memoria, tiempo y salida. OpenHands remoto permanece bloqueado hasta configurar un Agent Server con Docker aislado, clave, perfil y modelo en las variables indicadas en .env.example. No usar ejecución de host. El aislamiento del servidor se debe verificar antes de activar OPENHANDS_ISOLATED y FEATURE_BUILD_STUDIO.

## Fuentes de PROMETHEUS

Se integran @octokit/rest 22.0.1, cheerio 1.2.0, rss-parser 3.13.0 y fflate 0.8.2 (MIT). Conservar los avisos de licencia de cada paquete. GitHub público, Hacker News vía Algolia, Hugging Face, Crossref y RSS están sujetos a disponibilidad y cuotas. La inspección de repositorios lee metadatos y archivos como datos externos sin ejecutar código. La vista de dependencias detalla package.json e identifica otros manifiestos. Las diferencias de versiones requieren revisión.

Se consultaron como referencias Plane, AppFlowy y Fider (AGPL), OpenProject y Discourse (GPL) y Outline (BSL). No se incorporó código de esas aplicaciones. Se mantienen los permisos, proyectos, editor, modelo local y cola de ASTER CORE.

Studio reutiliza Monaco 0.58.0 y @monaco-editor/react 4.7.0 (MIT), fflate 0.8.2 (MIT) y el cliente de OpenHands ya instalado. El build copia Monaco y sus avisos. GitHub REST se invoca desde el navegador con autorización transitoria del propietario. Se revisaron las referencias de Bolt.diy, Open Lovable, Dyad, Continue, Cline y Open Interpreter sin importar código de ellas.

Studio usa @babel/parser 7.28.5 (MIT) para JavaScript y TypeScript. El compilador esbuild-wasm 0.25.12 (MIT) empaqueta módulos locales en el navegador. WebLLM 0.2.89 (Apache-2.0) ofrece Qwen2.5-Coder 1.5B y 7B cuantizados, con descarga voluntaria en un equipo WebGPU. El modelo del servidor no cambia.

El flujo de GitHub App acepta GITHUB_CLIENT_ID y GITHUB_CLIENT_SECRET o el registro por manifiesto con retorno OAuth en https://asterforge.onrender.com/app/studio/authorize. La comprobación PKCE se vincula a la sesión firmada. El token temporal permanece en memoria de la pestaña. Desconectar la pestaña no revoca la autorización en GitHub.

BashClient se limita a conversaciones de OpenHands del propietario en Docker remoto, por comando confirmado y con tiempo limitado. No hay ejecución de shell en el proceso web.

El worker utiliza Pi Agent Core para las propuestas de Studio. Solo permite una lectura adicional sobre la revisión autorizada. Mantiene el flujo de revisión antes de aplicar cambios. La máquina Linux v86 usa imágenes verificadas por SHA-256, sin conexión con el servidor de producción ni con su sistema de archivos. El archivo seleccionado se transfiere explícitamente a /mnt/source.

Para publicar lógica de servidor, guardar backend.js con una función síncrona handle({request,state}) que devuelva {response,state}. El cliente publicado invoca await asterAPI.call(request). El código se ejecuta en QuickJS WASM en un proceso desechable con entorno vacío. Límite de 16 KB de código, 13 500 bytes de entrada con estado y 30 llamadas por minuto por aplicación e instancia. Sin módulos externos, red ni acceso directo a PostgreSQL.

SENTINEL reutiliza Solana Web3.js, Octokit, pg y Zod en las versiones ya registradas. Sin dependencias nuevas. Referencias y disponibilidad en sentinel-providers.md.

4.5. El SDK de Meteora DBC 2.0.1 expone poolState y creator.createPool. El flujo conserva la restricción de Devnet y la salida sin firmar. Qwen detecta adaptadores de software, consulta la caché y libera el motor al cancelar. En equipos sin WebGPU queda el proveedor de servidor. Las imágenes de Linux se validan por SHA-256 en descarga o apertura local. No se envían a Render.

NEXUS reutiliza [Lightweight Charts 5.0.9](https://github.com/tradingview/lightweight-charts) Apache-2.0 con atribución, el adaptador Jupiter de ASTER CORE, DEX Screener y [GeckoTerminal](https://api.geckoterminal.com/docs/index.html) público. Trader-Arena, src/providers/dexscreener.ts, sirvió como referencia de selección por liquidez. No se importó código del dashboard. No se encontró una versión V4–V5 identificable en la búsqueda de GitHub. Sin paquetes adicionales.


## GENESIS 6/7

Se reutilizan Meteora DBC, DAMM v2, Solana, SENTINEL y NEXUS. Ver genesis.md y helios-handoff.md.

HELIOS usa los formatos de https://github.com/solana-foundation/rewards (393731e57220a8a4afec8e6275bbef4ebb9ffaaa, MIT, licencia adjunta), @noble/hashes (MIT) y la interfaz pública de https://github.com/Squads-Protocol/v4 (8c41b259aea113d2160f2581498262e32c440dba, AGPL-3.0, sin incorporar su código). Ver staking.md y reward-vault.md.

## Consolidación 8/8

OpenAlex y arXiv se eligen en Research. Solo se envían términos públicos. La normalización de DOI evita duplicar URLs. Las citas no prueban demanda. GitHub App utiliza el manifiesto o GITHUB_CLIENT_ID y GITHUB_CLIENT_SECRET. Se retiraron dos variables de clave privada e ID sin consumidores.
