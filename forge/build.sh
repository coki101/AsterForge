set -eu
npm ci --prefix forge/web --ignore-scripts --no-audit --no-fund
npm ci --prefix forge/isolate --ignore-scripts --no-audit --no-fund
node --test forge/isolate/runtime.test.mjs
node --test forge/contract.test.ts forge/wallet.test.mjs
# Keep the release check independent of hosted Actions availability.
npm run make-i18n
node_modules/.bin/vitest run --maxWorkers=1 __tests__/scripts/check-sdk-version-sync.test.ts
# MSW intercepts the test backend inside the process. Do not forward its fixture traffic.
(
  unset HTTP_PROXY HTTPS_PROXY ALL_PROXY http_proxy https_proxy all_proxy NODE_USE_ENV_PROXY
  node_modules/.bin/vitest run --maxWorkers=1 __tests__/components/automations/recommended-automations.test.tsx -t 'opens the setup page once the provider'
)
node_modules/.bin/vite build forge/web
cp LICENSE forge/web/dist/LICENSE.txt
for lib in react react-dom scheduler lucide-react; do
  printf '\n%s\n' "$lib" >> forge/web/dist/LICENSE.txt
  cat "node_modules/$lib/LICENSE" >> forge/web/dist/LICENSE.txt
done
for lib in forge/isolate/node_modules/@jitl/* forge/isolate/node_modules/quickjs-emscripten-core; do
  cat "$lib/LICENSE" >> forge/web/dist/LICENSE.txt
done
for lib in forge/web/node_modules/three forge/web/node_modules/@fontsource-variable/*; do cat "$lib/LICENSE" >> forge/web/dist/LICENSE.txt; done
node forge/offline.mjs
