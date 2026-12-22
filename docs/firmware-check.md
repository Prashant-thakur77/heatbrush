# Firmware check

A print file can look right and still be refused by the printer. This check runs the whole file through the same firmware source the U1 uses, without a printer.

```bash
npm run firmware -- out/portrait.gcode          # firmware 2.2.0
npm run firmware -- out/portrait.gcode 2.1.0
```

It needs Docker. The first run builds the image in about 3 minutes. After that it works without a network.

## What happens

1. Docker downloads Snapmaker's `u1-klipper` source at a fixed commit and builds its motion code.
2. The U1's own configuration files are loaded. Sections for parts that need real electronics are switched off. The head pick-up and drop-off macros stay on.
3. The firmware reads the print file in batch mode and writes every motor step.
4. `firmware-check/run.py` turns those steps back into nozzle positions and compares each brush stroke with the file.

## What the report tells you

| Field | Meaning |
|---|---|
| `accepted` | The firmware read the whole file without an error |
| `reason` | The firmware's own words when it stops |
| `contactMoves`, `lengthMm` | Brush strokes found in the motor steps |
| `largestPathErrorMm` | Largest distance between a stroke in the file and the motor steps |
| `lowestHeightMm` | Lowest nozzle height while brushing |
| `brushHeadFilamentSteps` | Must be 0: the brush head never pushes filament |

## What it cannot tell you

Heaters report the temperature they were asked for. Sensors, the dock, fans and plastic are not simulated. A file that passes can still fail on a real machine, so stay with the printer.
