set -eu
node --test forge/contract.test.ts
node_modules/.bin/vite build forge/web
cp LICENSE forge/web/dist/LICENSE.txt
for lib in react react-dom scheduler lucide-react; do
  printf '\n%s\n' "$lib" >> forge/web/dist/LICENSE.txt
  cat "node_modules/$lib/LICENSE" >> forge/web/dist/LICENSE.txt
done
node forge/offline.mjs
