set -eu
npm ci --prefix forge/isolate --ignore-scripts --no-audit --no-fund
node --test forge/isolate/runtime.test.mjs
node --test forge/contract.test.ts forge/wallet.test.mjs
node_modules/.bin/vite build forge/web
cp LICENSE forge/web/dist/LICENSE.txt
for lib in react react-dom scheduler lucide-react; do
  printf '\n%s\n' "$lib" >> forge/web/dist/LICENSE.txt
  cat "node_modules/$lib/LICENSE" >> forge/web/dist/LICENSE.txt
done
for lib in forge/isolate/node_modules/@jitl/* forge/isolate/node_modules/quickjs-emscripten-core; do
  cat "$lib/LICENSE" >> forge/web/dist/LICENSE.txt
done
node forge/offline.mjs
