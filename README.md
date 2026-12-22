<p align="center"><img src="docs/images/burn.gif" width="420" alt="A hot nozzle burns a portrait into a wooden plate, row by row"></p>

# HeatBrush

**Turn an empty head on your Snapmaker U1 into a wood-burning pen.**

You have one spool of wood filament and want your dog on a coaster. Four colours would mean four spools and a head change on every layer. HeatBrush uses the spool you have: the U1 prints a plain wood plate, swaps once to an empty hot head, and burns the picture into the top. Slow strokes come out dark, fast strokes light.

No wood filament? **Shine mode** uses the same empty head at normal print heat to polish shapes into any PLA, glossy against a matt plate.

> **Not printed yet.** The picture above is a preview, drawn from a finished print file. The brush step runs through Snapmaker's own firmware code in a simulator, but no real U1 has burned one. Two test plates are ready for the first person who tries: [one for any PLA](docs/TESTERS.md#any-pla-the-shine-test) and [one for wood](docs/TESTERS.md#wood-pla-the-burn-test).

| | |
|---|---|
| Try it now | [heatbrush.prashantthakur.dev](https://heatbrush.prashantthakur.dev) |
| Use it | [Guide](docs/GUIDE.md) |
| Check the numbers | [What was measured](docs/EVAL.md), [every number and its source](docs/CLAIMS.md) |
| Own a U1? | [Print a test plate and share a photo](docs/TESTERS.md). The one for any PLA takes about 12 minutes |
| Just want files? | [Nine ready print files](samples/ready), from a shine test to a QR code |
| Firmware run | [How the simulator check works](docs/firmware-check.md) |

## Try it in three steps

No printer, account or install needed. Open [the site](https://heatbrush.prashantthakur.dev).

1. The home page has a plate you can burn: change the speed, write a name, or pick a picture. The Play page has a shade game, and stamps and a camera mirror whose pictures can become a print file.
2. Open **Burn a picture**. A sample starts burning. Pick another one, use your own photo, or burn the wood by hand.
3. Press **Download the print file**, and search it for `HEATBRUSH BLOCK START`. The brush step sits between the last printed layer and the end of the print.

Everything runs in the browser. Your photos never leave your device.

To run it from the source you need Node 22 or newer:

```bash
npm ci
npm run dev      # then open the address it prints
```

## What you can make

| | Burn | Shine | A set |
|---|---|---|---|
| What you get | A picture in shades of brown | Glossy shapes on a matt plate | Several plates, each with its own picture |
| Filament | PLA with real wood in it | Any PLA | Either one |
| Brush heat | 300 °C | 220 °C, or your print's own heat | As above |
| Head swaps | One | One | Still one, for the whole set |
| Brush time | 26.6 to 90.2 minutes | 4 minutes for six gift tags | 24 minutes for six wooden tags |

Shine works like ironing, with two differences: it polishes only the shapes you choose, and the head that does it is empty. How strong the contrast looks depends on your filament. The shine test shows it on fifteen small squares.

**Two pictures in one plate.** <img src="docs/images/two.gif" width="250" align="right" alt="Preview: a lamp goes around a red plate. From the front it shows a heart, from the side a star"> Shine can put two shapes on the same plate. The rows of the first run left to right, the rows of the second front to back. Brushed metal lights up when the light comes from across its rows, and this plate should do the same: a heart when the lamp is in front, a star when it is at the side. It takes 8 minutes of brushing, in any PLA.

**QR codes in wood.** Type a link, a menu address or your Wi-Fi details, and HeatBrush burns the code. A scanner program read 20 of 20 codes back from the planned shades. Real wood still has to prove it.

**A link to share.** The tool makes a link that opens the same plate on a friend's screen. The names and texts in it stay out of the server's sight.

## How it works

1. **Find the top.** HeatBrush reads a file sliced in Snapmaker Orca and maps the highest flat face from the printed lines.
2. **Pick the shades.** Your photo is turned into shades of burned wood.
3. **Plan the heat.** Wood darkens with the heat it has had. The brush is hotter than the print and moves at a set speed, so speed decides the shade. The hot tip is wider than the space between rows, so each stroke should also warm its neighbours. HeatBrush solves for all speeds together to allow for that.
4. **Add one step.** The brush step goes in just before the end of the print. Every line from your slicer stays as it was.
5. **Check it.** A separate reader goes through the finished file and refuses it if the brush step breaks one of 15 rules.

## Why the U1

| What the U1 has | What HeatBrush does with it |
|---|---|
| Four heads that park themselves | One spare head becomes the brush: cleaned, empty and never used for printing |
| Fast, exact head changes | One swap out and one back for the whole picture, or for a whole bed of plates |
| Heads that reach 300 °C | Hot enough, on paper, to match lab shades made at 340 °C, if the heat of neighbouring rows adds up |
| Snapmaker's wipe station | The brush heats up and is wiped there, away from your print |
| Published firmware source | Every file can be tested on the real firmware code first |
| Wood PLA profiles in Snapmaker Orca | The plate slices with stock settings |

## What was measured

All of this comes from computer checks, not prints.

| Question | Result |
|---|---|
| Is the planning better than a simple speed table? | Closer to the wanted shades on 8 of 8 pictures. 22% less error on average, 11% to 33%. This is scored with the planner's own heat model, so it tests the maths and not the wood |
| Does the U1 firmware accept the file? | Yes. The portrait on versions 2.1.0 and 2.2.0, the ready files on 2.2.0. The start of the file and the unloading at the end are replaced with a stand-in, because they need real sensors |
| Does it move where it should, when it should? | 16728 moves in the written order, at most 0.011 mm from the plan. The brush touches the plate for 3775.2 seconds, and the file asks for 3759.7 |
| Does the brush head push filament? | 0 motor steps |
| What if someone halves the print speed on the screen? | The file puts it back to 100% within a minute. Without that, the brush would stay on the plate twice as long |
| What if someone cancels one of three parts? | Before brushing starts, that part is left alone. If all are cancelled, the brush never comes down |
| Does it handle other people's parts and settings? | 50 of 50 went as expected in Snapmaker Orca 2.4.2, and 50 of 50 in 2.4.3. It brushed 42 and turned down 8 with a reason |
| Does the safety check work? | Passes 8 of 8 good burn files and 9 of 9 ready files. Refuses 42 of 42 broken burn files and 42 of 42 broken shine files |
| How long does a picture take? | 26.6 to 90.2 minutes of brushing at full size and darkness. Quick mode: 6.6 to 23 minutes, smaller and lighter |

`npm run evidence -- --firmware` and `npm run slices -- --firmware` work all of these out again on your computer. They need Docker. Without it, `npm run evidence` does the pictures and the safety check.

## Where the heat data comes from

The shades are predicted from two published studies of wood-filled PLA. No code from either is used.

- **How reheating darkens wood, by speed:** [Speed-Modulated Ironing: High-Resolution Shade and Texture Gradients in Single-Material 3D Printing](https://doi.org/10.1145/3654777.3676456), Ozdemir, AlAlawi, Dogan, Martinez Castro, Mueller and Doubrovski, UIST 2024. It prints with one nozzle and reheats each layer of the outer walls with a second, empty one, at 340 °C.
- **The colour of wood PLA from 195 to 300 °C:** [3D printed pyrography: Using wood filament and dynamic control of nozzle temperature for embedding shades of color in objects](https://doi.org/10.1016/j.addma.2024.104064), Moon, Yi, Savage and Bianchi, Additive Manufacturing, 2024. It uses one nozzle and changes its heat while printing.

HeatBrush burns the flat top of a finished plate instead, after one head swap, at the 300 °C a U1 can reach. Neither study did that, so the [test plate](docs/TESTERS.md#wood-pla-the-burn-test) has the last word. [How the data is used](docs/EVAL.md#2-is-300-c-hot-enough).

## What it will not do

- It will not burn a picture into filament without real wood in it. Shine is the mode for that.
- Shine has no shades. A spot is glossy or it is not.
- It cannot show fine detail. The hot tip is about 1.3 mm wide in the lab study, and nobody has measured it on a U1.
- It cannot promise a clean surface. A slow, very hot nozzle can roughen a top face or leave small holes. The test plate is there to show how much.
- It burns flat tops only, not walls or curves.
- It does not slice, and it does not send anything to your printer.
- It does not promise the exact shade. The first real print will show how far off the prediction is.

## Inside

```
picture ──► shades ──┐
                     ├─► heat planner ─► brush step ─► finished file ─► safety check ─► download
sliced file ► top face ┘                                    │
                                                            ├─► preview (drawn from the file)
                                                            └─► firmware check (Docker)
```

| Folder | What is in it |
|---|---|
| `src/core` | File reader, heat model, both planners, writer, safety check, photo reader. Plain TypeScript, no browser needed |
| `src/site` | The pages, and the 3D plate on the home page |
| `src/app` | The tool that makes a print file |
| `src/cli` | The same tools for the command line |
| `firmware-check` | Runs a file through Snapmaker's firmware source and reads the motor steps |
| `slice-check` | Slices 50 parts in Snapmaker Orca, without a screen, and tries each one |
| `science` | The lab data, its two sources and the fit |
| `samples/ready` | Nine finished print files: two tests, a two-in-one plate, a QR code, a portrait, a snowflake, tags and coasters |
| `docs/evidence` | Saved runs behind every number |

## Work on it

```bash
npm test                          # unit tests, broken files, and every number in these pages
npm run build                     # the site and the command line tool
npm run check:app                 # opens every built page in Chrome and uses the tool
npm run evidence -- --firmware    # all evidence, needs Docker
npm run slices -- --firmware      # 50 parts through Snapmaker Orca, needs Docker
```

Ideas that need a printer: shades on different wood filaments, a smaller nozzle for finer detail, and a faster brush for large plates.

## Licence

[MIT](LICENSE). Use it, change it and share it.
