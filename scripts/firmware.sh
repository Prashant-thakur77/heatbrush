#!/bin/bash
# Runs a U1 G-code file through Snapmaker's firmware source, in Docker, without a network.
# usage: scripts/firmware.sh file.gcode [2.2.0|2.1.0]
set -euo pipefail
cd "$(dirname "$0")/.."
file=$(realpath "$1"); version=${2:-2.2.0}
case $version in 2.2.0) commit=ec74215;; 2.1.0) commit=7ac453b;; *) echo "Known versions: 2.2.0, 2.1.0" >&2; exit 2;; esac
docker image inspect "heatbrush-fw:$version" > /dev/null 2>&1 || {
  echo "Building the firmware image (about 3 minutes, once)..." >&2
  docker build -q -t "heatbrush-fw:$version" --build-arg "FIRMWARE_COMMIT=$commit" firmware-check > /dev/null
}
docker run --rm --network none -v "$PWD/firmware-check:/check:ro" -v "$(dirname "$file"):/work:ro" "heatbrush-fw:$version" "/work/$(basename "$file")"
