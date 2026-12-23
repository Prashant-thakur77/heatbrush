# Firmware check

A print file can look right and still be refused by the printer. This check runs the printed layers and the brush step through the same firmware source the U1 uses, without a printer.

```bash
npm run firmware -- samples/ready/quick-portrait.gcode          # firmware 2.2.0
npm run firmware -- samples/ready/quick-portrait.gcode 2.1.0
```

It needs Docker. The first run builds the image in about 3 minutes. After that it works without a network.

The nine ready files also go through it [once a week](https://github.com/Prashant-thakur77/heatbrush/actions/workflows/firmware.yml). That run warns when Snapmaker has published a newer firmware than the one tested.

Accepted means that the firmware reads the brush step and moves as written. It says nothing about what a hot nozzle does to plastic.

## What happens

1. Docker downloads Snapmaker's `u1-klipper` source at a fixed commit and builds its motion code.
2. The U1's own configuration files are loaded. Sections for parts that need real electronics are switched off. The head pick-up and drop-off macros stay on.
3. The start of the file is replaced with a short stand-in, because homing, levelling and loading need sensors. Unloading filament at the end is skipped for the same reason. Everything between them runs as written.
4. A small stand-in, `check_printing.py`, tells the firmware that a print is running and that every heater is as hot as asked. Without it, the firmware would ignore parts cancelled on the screen, and a file with three filaments would wait forever for heat.
5. The firmware reads the print file in batch mode and writes every motor step.
6. `firmware-check/run.py` turns those steps back into nozzle positions. It follows the motors along each written stroke, one after the other, and times how long the brush touches the plate.

## What the report tells you

| Field | Meaning |
|---|---|
| `accepted` | The firmware read the whole file without an error, the strokes come in the written order, and the brush does not stay on the plate more than 1.3 times as long as written, or more than 9 seconds on one spot |
| `reason` | The firmware's own words when it stops, or what this check found |
| `contactMoves`, `lengthMm` | Brush strokes found in the motor steps |
| `largestPathErrorMm` | Largest distance between a stroke in the file and the motor steps |
| `strokes`, `strokesMade`, `inOrder` | Strokes in the file, strokes the motors made, and whether they came in the same order |
| `secondsInContact`, `secondsWritten` | Time the brush touches the plate, in the motor steps and in the file |
| `longestStaySeconds` | Longest time the nozzle spends inside one circle of 1.3 mm |
| `heightsMm` | Heights the brush works at. The test plate uses five |
| `lowestHeightMm` | Lowest nozzle height while brushing |
| `brushHeadFilamentSteps` | Must be 0: the brush head never pushes filament |

## What it cannot tell you

| Part of the real printer | In this check |
|---|---|
| Heaters | Report the asked temperature at once. No waiting, no overshoot |
| Homing and bed levelling | Replaced with a stand-in. The bed is perfectly flat |
| Loading and unloading filament | Left out |
| Picking up and parking heads | The moves are real, the latch and its sensors are not |
| Filament and camera checks | Off |
| Fans, plastic, colour, smoke | Not there |

A file that passes can still fail on a real machine, so stay with the printer.
