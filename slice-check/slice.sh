#!/bin/bash
# Slices every case in /work/cases, one after the other. A failed slice leaves a log and no G-code.
mkdir -p /work/sliced; chmod a+rwX /work/sliced  # Docker writes as root. Leave files the next run can clear away.
for dir in /work/cases/*/; do
  id=$(basename "$dir"); out=/work/sliced/$id; mkdir -p "$out"
  plastics=$(ls "$dir"plastic-*.json | paste -sd ';')
  xvfb-run -a timeout 120 /opt/squashfs-root/AppRun --slice 0 --arrange 1 \
    --load-settings "${dir}machine.json;${dir}process.json" --load-filaments "$plastics" \
    --curr-bed-type "Textured PEI Plate" --outputdir "$out" "${dir}part.stl" > "$out/log.txt" 2>&1
  chmod -R a+rwX "$out"; echo "$id"
done
