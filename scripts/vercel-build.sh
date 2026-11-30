#!/usr/bin/env bash
# Vercel üçün build: layihə Root Directory-si repo kökü də ola bilər, apps/web də.
# Hər iki halda nəticə cari qovluqdakı ./dist-ə düşür.
set -euo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
npm run build -w @smartroute/web
if [ "$(pwd -P)" != "$HERE/apps/web" ]; then
  rm -rf dist
  cp -r "$HERE/apps/web/dist" dist
fi
