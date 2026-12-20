set -eu
node --test forge/contract.test.ts
node_modules/.bin/vite build forge/web
cp LICENSE forge/web/dist/LICENSE.txt
