#!/usr/bin/env bash
# Export only from the two approved originals. These outputs are committed for normal npm builds.
set -euo pipefail
cd "$(dirname "$0")/.."
for size in 64 180 192 512; do
  convert brand/app-icon.png -resize "${size}x${size}" -alpha off -strip "PNG24:public/icon-${size}.png"
done
# Inset on a matching navy canvas so launcher masks keep the rays and briefcase visible.
convert brand/app-icon.png -resize 480x480 -alpha off -background '#071e31' -gravity center -extent 512x512 -strip PNG24:public/icon-maskable.png
# Preserve the transparent logo. BrandLogo supplies its required white surface.
convert brand/app-logo.png -resize 256x256 -strip PNG32:public/media/app-logo.png
