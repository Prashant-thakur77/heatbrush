# How the code fits together

HeatBrush turns two files into one: your picture and a sliced print go in, and the same print comes out with one extra step before its end. All of that happens in `src/core`, in plain TypeScript with no browser and no printer in it. The web app and the command line tool are two thin covers over the same code.

<img src="images/inside.webp" width="100%" alt="Your picture becomes shades and the sliced file gives the top face. The heat planner turns both into a brush step, which is added to the sliced file. A safety check reads the result and either lets you download it or refuses it.">

## From picture to print file

| Step | File | What it does |
|---|---|---|
| 1. Read the print | `gcode.ts` | Follows the sliced file line by line. Finds the highest flat face from the lines that were really printed, the head that printed them, and the place just before the end. Refuses files it cannot trust |
| 2. Find the plates | `pieces.ts` | Splits the face into separate plates, for sets |
| 3. Prepare the picture | `image.ts` | Turns the photo into wanted shades from 0 to 1 on a grid of 0.2 mm |
| 4. Plan | `plan.ts`, `shine.ts` | Burning: a speed for every point, so the summed heat of all rows gives the wanted shades. Shine: one speed, rows that follow the shape |
| 5. Write | `block.ts` | Puts the [brush step](FILE-FORMAT.md) between the last printed layer and the end of the file |
| 6. Check | `safety.ts` | Reads the finished text again from the start and tests it against 15 rules |
| 7. Draw the preview | `readback.ts`, `render.ts`, `gloss.ts` | Reads the strokes back out of the finished file, so you see what the printer will do and not what the planner hoped |

Two more parts sit beside that line. `heat.ts` holds the heat model and its lab data. `calibrate.ts` reads a photo of a printed test plate and turns it into your own shades, which the planner uses in place of the model.

## Decisions that shape the rest

**The slicer's lines are never changed.** HeatBrush adds its block and touches nothing else. Take the block out and you have your own file again. That keeps the slicer in charge of printing, and it can be tested exactly.

**The checker does not trust the planner.** `safety.ts` shares the file reader and the machine limits with the rest, but it never sees the plan. It accepts only a short list of exact line forms. Anything else fails, including commands that would be harmless.

**The machine keeps its own macros.** Changing heads, wiping and parking are done by the U1's own commands. HeatBrush does not replace them with moves of its own.

**The preview comes from the file.** If the writer had a mistake, the preview would show it.

**No server.** The planner runs in a worker inside the browser tab. Photos stay on the device. The site can keep a copy of itself in the browser (`src/site/offline.ts` and `public/sw.js`) and then needs no connection.

**A project is the input, not the result.** `project.ts` saves the picture, the sliced file and the settings. The print file is planned and checked again each time.

## The four checks around it

| Check | What runs | Where |
|---|---|---|
| Tests | Reader, planner, writer, 84 broken files, every number in the docs | `tests` |
| Firmware | The finished file through Snapmaker's published motion code | [firmware-check](firmware-check.md) |
| Slicer | 50 parts through Snapmaker Orca, then burned and polished | `slice-check` |
| Sending | The `send` command against Snapmaker's published file service | `upload-check` |

The first runs on every push. The firmware check runs once a week on the ready files, and warns when Snapmaker publishes a newer version. The slicer and sending checks need Docker and are started by hand. Their results are saved in `docs/evidence`.

## Where to change what

| You want to | Look in |
|---|---|
| Accept another kind of sliced file | `gcode.ts`, then add a case in `slice-check/cases.ts` |
| Change what the brush step may contain | `block.ts` and `safety.ts`, then add a broken file in `broken.ts` |
| Try another way to plan speeds | `plan.ts`. `npm run evidence` scores it against a simple speed table |
| Use other heat data | `science/published.json` and `heat.ts` |
| Change a limit | The constant named in [PARAMETERS.md](PARAMETERS.md), and that page |
