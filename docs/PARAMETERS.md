# Every setting and limit

The heats, speeds and distances HeatBrush uses, where each one comes from and what happens outside its range. A test compares this page with the code, so a changed value and an old page cannot go out together.

"Our choice" means nobody has measured it for this use yet. Those are the values a first real plate is most likely to change.

## Burning wood

| Setting | Starts at | Allowed | Outside that | Where it comes from | In the code |
|---|---|---|---|---|---|
| Brush heat | 300 °C | 200 to 300 °C | Refused | The U1's own limit, `max_temp` in Snapmaker's `lava/printer.cfg` | `plan.defaultBrush.temp` `plan.LIMITS.temp` |
| Slowest speed, the darkest shade | 1.5 mm/s | 1 to 60 mm/s | Refused | Lab data on reheated wood PLA. Our choice where to start | `plan.defaultBrush.slowest` `plan.LIMITS.speed` |
| Fastest speed, the lightest shade | 40 mm/s | 1 to 60 mm/s | Refused | Same data: hardly any change at this speed | `plan.defaultBrush.fastest` `plan.LIMITS.speed` |
| Space between rows | 0.4 mm | 0.3 to 0.8 mm | Refused | Our choice: the width of the nozzle's hole | `plan.defaultBrush.pitch` `plan.LIMITS.pitch` |
| Brush height, from the top face | 0 mm | 0.1 mm up or down | Refused | Our choice. The five short lines on the test plate find the right one | `plan.defaultBrush.trim` `plan.MOST_TRIM` |
| Bare edge of the plate | 1 mm | 0.5 mm or more | Refused | Our choice | `plan.defaultBrush.inset` `plan.LIMITS.inset` |

## Shine

| Setting | Starts at | Allowed | Outside that | Where it comes from | In the code |
|---|---|---|---|---|---|
| Brush heat | The heat of your print | 200 to 260 °C | The print's heat is moved to the nearest end. A heat you typed is refused | The heat a slicer uses to iron | `shine.SHINE.coolest` `shine.SHINE.hottest` |
| Speed | 20 mm/s | 5 to 60 mm/s | Refused | Our choice. The shine test tries five speeds | `shine.SHINE.speed` `shine.SHINE_LIMITS.speed` |
| Space between rows | 0.2 mm | 0.1 to 0.4 mm | Refused | Our choice, close to what slicers use to iron | `shine.SHINE.pitch` `shine.SHINE_LIMITS.pitch` |

## The heat model

| Value | Used | Where it comes from | In the code |
|---|---|---|---|
| Width of the hot tip | 1.3 mm | Lab study at 340 °C. Not measured on a U1 | `heat.CONTACT` |
| Darkest colour change in published photos | 45.2 Delta E | Second lab study | `heat.DARKEST_PUBLISHED` |

[How the model was built and where it may be wrong](EVAL.md#2-is-300-c-hot-enough).

## Your print

| Value | Limit | Outside that | Where it comes from | In the code |
|---|---|---|---|---|
| Height of the print | 262 mm | Refused | Travel of the U1, less the room to lift the head | `gcode.TALLEST` |
| Smallest flat face | 10 mm each way | Refused | Our choice | `gcode.SMALLEST_FACE` |
| Solid plastic under the face | 0.8 mm | A note. The file is still made | Our choice: the brush could sink into a thin top | `gcode.SKIN` |
| Nozzle in head 4 | 0.4 mm | A note. The file is still made | The nozzle the row spacing is planned for | `gcode.NOZZLE` |
| Bare edge on each plate of a set | 3 mm | The picture is made smaller | Our choice | `job.MARGIN` |

## How the brush moves

| Value | Used | Why | In the code |
|---|---|---|---|
| Lift for a head change | 5 mm | Clears the print | `block.LIFT` |
| Lift between strokes | 0.8 mm | Low enough to be quick, high enough not to drag | `block.HOP` |
| Wait at the wipe station, hot, before the wipe | 20 seconds | Our choice. What is left in an empty nozzle drips there and not on the picture | `block.DRIP` |
| Acceleration | 1000 mm/s² | Gentle turns, so corners do not ring | `block.BRUSH_ACCEL` |
| Blank stretch that is skipped with the nozzle up | 6 mm | Shorter gaps are crossed quickly on the surface | `plan.SKIP` |

## What the safety check allows

The check reads the finished file by itself and does not know what the planner wanted. These are its own limits.

| Value | Limit | Outside that | In the code |
|---|---|---|---|
| Heat of any head | 300 °C | Refused. The firmware itself allows a reading 10 °C higher before it stops the printer | `u1.U1.maxHeadTemp` |
| Bed travel, left to right | 0 to 271 mm | Refused | `u1.U1.travel.x` |
| Bed travel, front to back | 0 to 335 mm | Refused | `u1.U1.travel.y` |
| Slowest stroke | 1 mm/s | Refused | `safety.SLOWEST_ALLOWED` |
| Slowest move off the wood | 10 mm/s | Refused | `safety.SLOWEST_TRAVEL` |
| Deepest the brush may go into the face | 0.1 mm | Refused | `safety.DEEPEST` |
| Highest a stroke may run above the face | 0.15 mm | Refused | `safety.HIGHEST` |
| Closest to the edge of the face | 0.4 mm | Refused | `safety.EDGE` |
| Longest stay on one spot | 8 seconds | Refused | `safety.LONGEST_STAY` |
| Acceleration while brushing | 500 to 5000 mm/s² | Refused | `safety.LEAST_ACCEL` `safety.MOST_ACCEL` |

"Refused" means that no file is saved, sent or offered for download.
