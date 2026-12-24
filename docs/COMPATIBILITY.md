# What has been tried

Three words are used on this page. **Simulated** means the files ran through that software on a computer. **Sliced** means Snapmaker Orca made a file with it and HeatBrush handled that file. **Untested** means nobody has tried, and it may or may not work.

There is no fourth word yet: nothing here has been **printed**.

## Printer and firmware

| What | State | Notes |
|---|---|---|
| Snapmaker U1, firmware 2.2.0 | Simulated | The brush step, the ready files and 84 files from other parts were accepted by the published source |
| Snapmaker U1, firmware 2.1.0 | Simulated | One portrait and the rehearsal |
| Any other firmware version | Untested | Print a test plate first |
| Modified firmware | Untested | The brush step uses the U1's own macros for changing heads and wiping. If those were changed, the result is unknown |
| Filament changers and other add-ons | Untested | Head 4 has to stay empty. A device that feeds head 4 by itself would undo that |
| Other printers | Refused | HeatBrush only takes files sliced for the U1 |

## Slicer

| What | State | Notes |
|---|---|---|
| Snapmaker Orca 2.4.3 | Sliced | 50 of 50 cases went as expected, and the firmware accepted all 84 files made from them |
| Snapmaker Orca 2.4.2 | Sliced | 50 of 50 cases went as expected. Not run through the firmware |
| Other versions | Untested | |
| Other slicers | Untested | A file has to carry the U1's start and end lines, or it is refused |
| As a script inside Orca | Untested in Orca's window | The lines in [ORCA.md](ORCA.md) are tested the way Orca's source calls them, on Linux, Windows and macOS |
| Sliced 3MF, one plate | Tested with a file packed the same way | Several plates in one 3MF are refused |

## Slicer settings

| What | State |
|---|---|
| Stock profiles from 0.08 to 0.28 mm layers | Sliced |
| Seven top patterns, three kinds of ironing, Arachne walls, arc moves | Sliced |
| Brim, skirt, raft, supports, smooth timelapse | Sliced |
| Several parts on one bed, up to three filaments in heads 1 to 3 | Sliced |
| Three colours with the stock prime tower | Sliced and simulated, one plate |
| Printing objects one by one | Refused |
| Anything in head 4 | Refused |
| Changed start or end G-code | Untested. Refused if the end cannot be recognised |

## Nozzles

| Head 4 | State | Notes |
|---|---|---|
| 0.4 mm | Sliced and simulated | Everything is planned for this one |
| 0.2, 0.6 and 0.8 mm | Sliced | The file is made, with a warning. Shades and widths would be off |

## Filament

| What | State | Notes |
|---|---|---|
| Snapmaker PLA Wood | Sliced and simulated | Shades are predicted from studies of other wood PLAs |
| Other PLA with real wood | Untested | Print the wood test plate |
| Snapmaker SnapSpeed PLA, generic PLA, silk PLA | Sliced | Shine only |
| PETG, ABS, ASA, TPU and others | Untested | The file is made with a warning. Heats and speeds are for PLA |

## Computers and browsers

| What | State | Notes |
|---|---|---|
| The web app in Chrome, on a computer and at phone size | Tested on every push | |
| The web app in Firefox | Tested on every push | Every page and the whole tool, on a computer, with a stand-in camera. Swiping with a finger is only tried in Chrome |
| The web app in WebKit, the engine inside Safari | Tested on every push | The same checks without the camera. Safari itself, on a Mac or an iPhone, is untested |
| The web app with the network switched off | Tested on every push | In all three, after a copy was kept |
| Command line with Node 22 on Linux, Windows and macOS | Tested on every push | The single file makes a shine test that is byte for byte the same on all three |
| `send` to Snapmaker's file service, 2.2.0 source | Simulated | 9 of 9 files arrived unchanged. Never tried on a real U1 |

If you tried something from this list, tell us with the [problem form](https://github.com/Prashant-thakur77/heatbrush/issues/new?template=problem.yml), also when it went well.
