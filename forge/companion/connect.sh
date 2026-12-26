#!/bin/sh
set -eu
cd "$(dirname "$0")/../.."
command -v node >/dev/null || { echo "Install Node.js 24 LTS from https://nodejs.org first."; exit 1; }
exec node forge/companion/connect.mjs "$@"
