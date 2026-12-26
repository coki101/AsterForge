#!/bin/sh
# Recover the compatible upstream dependency graph without overwriting AsterForge.
set -eu
cd "$(dirname "$0")/../.."
revision=8949786d773f4cc8ba7c611a3699727fbced5f06
target="${1:-../asterforge-canvas}"
if [ -e "$target" ]; then echo "Target already exists; choose an empty path." >&2; exit 1; fi
git fetch origin "$revision"
git worktree add --detach "$target" "$revision"
printf 'Recovered Canvas at %s. Run npm ci --ignore-scripts and npm run make-i18n in that worktree.\n' "$target"
