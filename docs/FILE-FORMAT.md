# The brush step inside a print file

A finished file is your sliced file with one block of lines added. This page describes that block, for anyone who wants to read it, check it or write a tool for it.

## Where it goes

The block sits after the last printed layer and before the slicer's end sequence. Every line before and after it is the slicer's own, in the same order. Only Windows line endings become plain ones.

```
...the slicer's layers...
; HEATBRUSH BLOCK START
...the brush step...
; HEATBRUSH BLOCK END
...the slicer's end sequence...
```

There is exactly one block. To get your own file back, delete everything from the first marker to the second.

## The header

Comment lines for people. No program should need them.

```
; HeatBrush 0.13.0. Head 4 must be EMPTY and CLEAN. Stay with the printer and ventilate the room.
; shine 220 C, rows 0.2 mm, 20 mm/s, about 4 min of brushing
; brush height 0 mm from the top face
; polishes ordinary PLA: shiny shapes on a matt top
```

A burn says `brush` instead of `shine` and gives a range of speeds. Its last line says whether the shades come from published data or from a measured test plate.

## The parts, in order

| Part | Lines | Why |
|---|---|---|
| Rise | `G90`, `G1 Z...` | 5 mm above the print before anything else |
| Cool the print heads | `M104 S0 T0` | One line for each head that is hot. No plastic drips while the brush works |
| Take the brush | `M104 S300 T3 A0`, `T3 A0` | Heats head 4, which the firmware calls `T3`, and picks it up. `A0` switches off the printer's own mapping of filaments to heads, so it really is head 4 |
| Heat and wipe | `M106 S0`, `MOVE_TO_DISCARD_FILAMENT_POSITION`, `M109 S300 T3 A0`, `G4 P20000`, `ROUGHLY_CLEAN_NOZZLE`, `MOVE_TO_XY_IDLE_POSITION_EXTRUDER` | The U1's own macros. The nozzle gets hot at the wipe station, away from the print, waits there for 20 seconds so that leftovers drip, and is wiped |
| Gentle turns | `SET_VELOCITY_LIMIT ACCEL=1000` | |
| The strokes | Between `; brushing` and `; brushing done` | See below |
| Give the brush back | `M104 S0 T3 A0` | Head 4 off |
| Take the print head | `M104`, `T0`, the wipe macros again | Hot again, because the end sequence pulls filament back |
| Put things back | `G90`, `M83` or `M82`, `SET_VELOCITY_LIMIT`, `G1 F...` | The same modes, acceleration and speed as before the block |

## A stroke

```
EXCLUDE_OBJECT_START NAME=part.stl_id_0_copy_0
M220 S100
G1 X100.6 Y184 F12000
G1 X101.4 Y184 Z3.05 F1200
G1 X101.8 Y184 F1200
M73 P99 R4
M220 S100
G1 X101.8 Y183.8
...
G1 X102.6 Y180 Z3.85 F1200
EXCLUDE_OBJECT_END NAME=part.stl_id_0_copy_0
```

- The first move goes above the starting point. The second comes down on a slope while moving, so the nozzle never stands still on the plate. The last one leaves the same way.
- `F` is the speed in mm per minute. In a burn it carries the picture: slow is dark.
- There is no `E` anywhere. The brush head never pushes filament.
- `M220 S100` puts the print speed back to 100% before each run and once a minute, in case someone changed it on the screen.
- `M73 P99 R4` keeps the progress at 99% and counts the minutes down.
- The object lines name the part under the brush, as the slicer named it. A part cancelled before the block starts is skipped.

## What a checker should accept

HeatBrush's own check allows these lines in the block and no others: comments, `G90`, `G1` with `X`, `Y`, `Z` and `F`, `M82`, `M83`, `M106 S0`, `M104` and `M109` for the four heads, `T0` to `T2`, `T3 A0`, `M73`, `M220 S100`, `SET_VELOCITY_LIMIT ACCEL=`, `EXCLUDE_OBJECT_START`, `EXCLUDE_OBJECT_END` and the three macros named above. Odd spellings of the same commands fail as well. The [limits](PARAMETERS.md#what-the-safety-check-allows) for heights, speeds and heats are on the settings page.

## A saved project

**Save the project** in the tool writes one file that ends in `.heatbrush`. It is a normal zip, so you can look inside with any zip program.

| Inside | What it is |
|---|---|
| `project.json` | Burn or shine, every slider and switch, the names, and your own shades if you used them. `kind` is `heatbrush-project`, `format` is `1` |
| `picture-1.png` and so on | The pictures, one for each plate that has its own, without any loss |
| `second.png` | The second picture of a two-in-one plate |
| `plate.gcode` | The sliced file |
| `sums.json` | A checksum of each file above |

The same version of HeatBrush makes the same print file from it, byte for byte. A test compares the two. Another version may plan a little differently, and the tool says so when it opens the project.

A project is refused when a checksum does not fit, a setting is missing or out of range, or a picture is not one that HeatBrush wrote. If you change a file by hand, the checksum has to be changed with it. Nothing on the page changes until the whole project has been read.

## Other files

| File | Described in |
|---|---|
| Shades of one filament, `heatbrush-profile` | [profiles/schema.json](../profiles/schema.json) and [its page](../profiles/README.md) |
| Measured test prints, `data/results.csv` | [PROTOCOL.md](PROTOCOL.md#write-it-down) |
| Saved runs behind every number | `docs/evidence`, listed in [CLAIMS.md](CLAIMS.md) |
