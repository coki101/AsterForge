#!/usr/bin/env bash
# Run from repository root with the extracted PNG master directory as argument.
set -eu
src=${1:?PNG directory required}
dst=public/asterforge/visuals
mkdir -p "$dst"/{icons,scenes}
export MAGICK_THREAD_LIMIT=2
webp() {
  convert "$1" -colorspace RGB -resize "$2>" -colorspace sRGB -quality "$3" -define webp:method=5 "$4.webp"
}
for module in home command-center neural-chat agent-builder ai-flows infrastructure library configuration aster-core; do
  master="$src/$module.png"
  webp "$master" 1920 92 "$dst/$module"
  for width in 256 512 960; do
    webp "$master" "$width" 88 "$dst/$module-$width"
  done
  if [ "$module" = aster-core ]; then
    webp "$master" 1200 90 "$dst/aster-core-mobile"
    continue
  fi
  for size in 24 32 48 64 96 192; do
    webp "$src/icons/$module.png" "${size}x${size}" 94 "$dst/icons/$module-$size"
  done
done
for scene in lab neural server metal vault; do
  webp "$src/scenes/$scene.png" 1600 81 "$dst/scenes/$scene"
  webp "$src/scenes/$scene.png" 640 78 "$dst/scenes/$scene-small"
done
webp "$src/mark.png" 256 96 "$dst/mark"
convert "$src/mark.png" -background '#0a0c17' -alpha remove -alpha off -resize '180x180>' public/apple-touch-icon.png
node --input-type=module <<'JS'
import { chromium } from "@playwright/test";
import { readFileSync } from "node:fs";
const browser = await chromium.launch({executablePath:process.env.AF_CHROMIUM});
try {
  const page = await browser.newPage();
  const svg = readFileSync("public/favicon.svg", "utf8");
  await page.setContent('<style>body{margin:0}svg{display:block;width:100vw}</style>'+svg);
  for (const size of [16,32]) {
    await page.setViewportSize({width:size,height:size});
    await page.screenshot({path:"public/favicon-"+size+"x"+size+".png",omitBackground:true});
  }
} finally { await browser.close(); }
JS
convert public/favicon-16x16.png public/favicon-32x32.png public/favicon.ico
