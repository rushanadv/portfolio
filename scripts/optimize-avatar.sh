#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
input="${1:?Usage: npm run optimize:avatar -- path/to/source.glb}"
output="${2:-public/models/me.glb}"
if [[ -e "$output" ]] && [[ "$input" -ef "$output" ]]; then
  printf '%s\n' "Choose a separate output path so the source GLB is preserved." >&2
  exit 1
fi
mkdir -p "$(dirname "$output")"
npx gltf-transform optimize "$input" "$output" --compress meshopt --texture-compress webp --texture-size 2048
