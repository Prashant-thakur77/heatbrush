<p align="center"><a href="https://heatbrush.prashantthakur.dev"><img src="docs/images/banner.webp" width="100%" alt="Preview: a hot nozzle burns a portrait into a wooden plate while a lamp circles a red plate that shows a heart, then a star. Title: Your spare head is a brush"></a></p>

<h1 align="center">HeatBrush</h1>

<p align="center">A new print mode for the Snapmaker U1: a head that adds heat instead of plastic.<br>Burn a photo into a finished wood PLA plate. One spool, one head swap, no extra filament.</p>

<p align="center">
<a href="https://github.com/Prashant-thakur77/heatbrush/actions/workflows/checks.yml"><img src="https://github.com/Prashant-thakur77/heatbrush/actions/workflows/checks.yml/badge.svg" alt="Checks"></a>
<a href="LICENSE"><img src="https://img.shields.io/badge/licence-MIT-2c0c36" alt="Licence: MIT"></a>
<a href="docs/TESTERS.md"><img src="https://img.shields.io/badge/real_prints-looking_for_the_first-ff6236" alt="Real prints: looking for the first"></a>
</p>

<p align="center"><a href="https://heatbrush.prashantthakur.dev"><b>Try it in your browser</b></a> &nbsp;·&nbsp; <a href="https://youtu.be/hQ-eu7Go4tc"><b>Watch the film</b></a> &nbsp;·&nbsp; <a href="docs/README.md">Docs</a> &nbsp;·&nbsp; <a href="samples/ready">Ready print files</a> &nbsp;·&nbsp; <a href="docs/EVAL.md">What was measured</a> &nbsp;·&nbsp; <a href="docs/TESTERS.md">Own a U1?</a></p>

You have one spool of wood filament and want your dog on a coaster. A colour picture needs several spools. HeatBrush uses the one you have. The U1 prints a plain plate, swaps once to an empty hot head, and that head draws the picture into the top. Slow strokes come out dark, fast strokes light.

If you have no wood filament, the same empty head can polish shapes into any PLA at normal print heat, glossy against a matt plate.

<p align="center"><a href="https://youtu.be/hQ-eu7Go4tc"><img src="docs/images/film.webp" width="640" alt="The film on YouTube. A 3D preview of a hot head drawing a dog into a wooden plate. Title: This head prints nothing. It draws."></a><br>The film: three minutes, with sound</p>

> [!IMPORTANT]
> **Not printed yet.** I do not own a U1, so every picture on this page is a preview drawn from a finished print file. The brush step does run through Snapmaker's own firmware code in a simulator. Three small plates could change that:
>
> | You have | Print this | What it would show |
> |---|---|---|
> | A U1, and no wish to heat head 4 yet | [The rehearsal](docs/TESTERS.md#not-ready-to-heat-head-4-start-with-the-rehearsal), about 9 minutes | A real U1 takes the file, swaps heads and follows the picture |
> | A U1 and any PLA | [The shine test](docs/TESTERS.md#any-pla-the-shine-test), about 12 minutes after start-up | An empty hot head polishes plastic |
> | Almost any other printer | [The lamp test or the brown test](docs/TESTERS.md#no-u1-use-the-printer-you-have) | An empty pass polishes PLA, and slow browns wood PLA |

## What you can make

<img src="docs/images/make.webp" width="100%" alt="Previews on two shelves: a portrait, coasters, a QR code and gift tags in wood; a heart and star plate, a snowflake and shiny tags in coloured PLA">

| | Burn | Shine | A set |
|---|---|---|---|
| What you get | A picture in shades of brown | Glossy shapes on a matt plate | Several plates, each with its own picture |
| Filament | PLA with real wood in it | Any PLA | Either one |
| Brush heat | 300 °C | 220 °C, or your print's own heat | As above |
| Head swaps | One | One | Still one, for the whole set |
| Brush time | 26.6 to 90.2 minutes | 4 minutes for six gift tags | 24 minutes for six wooden tags |

The red plate holds two pictures. The rows of the heart run left to right and the rows of the star front to back. Brushed metal lights up when the light comes from across its rows, and this plate should do the same: a heart with the lamp in front, a star with the lamp at the side.

<img src="docs/images/night.gif" width="260" align="right" alt="Preview: a round plate with a blue sky, green hills and white snow. A lamp passes and a moon and five stars light up in the sky">

All four heads can work on one plate. In [this file](samples/four-heads/night.gcode), heads 1 to 3 print a night in three colours, in about 17 minutes. Then the empty head 4 polishes a moon and five stars into the sky, in 1 minute. They are not a fourth colour. They are the same blue plastic made shiny, and should light up when a lamp passes.

**Why not just print it in colours?** Marking six tags with a second colour adds 9 minutes and 0.92 g of plastic. The shine pass adds 3 minutes and none. A photo is the other way round: four colours are faster, but they take four spools, and burning takes one. [Both ways, sliced with the stock settings](docs/EVAL.md#9-what-does-a-picture-cost-next-to-printing-it-in-colours).

Drawings can be SVG files, the kind that laser and pen programs save. Lines too thin for the nozzle are widened until it can follow them.

QR codes work for a link, a menu or your Wi-Fi. A scanner program read 20 of 20 codes back from the planned shades. Real wood still has to prove it.

## How far each part is

Every feature has to pass three stages. **Computed** means it makes a file, and that file passes the tests and the safety check. **Simulated** means the finished file also ran through Snapmaker's own published code on a computer. **Printed** means a real U1 did it.

| Feature | Computed | Simulated | Printed |
|---|---|---|---|
| Burn a photo, a name or an SVG drawing into wood PLA | yes | yes | |
| Shine: glossy shapes on any PLA | yes | yes | |
| Two pictures in one plate | yes | yes | |
| QR codes | yes, read back by a scanner program | yes | |
| Sets of plates with one head swap | yes | yes | |
| Shine on a plate printed in three colours, with its prime tower | yes | yes | |
| Test plates for wood and for shine | yes | yes | |
| Rehearsal: head 4 cold, 5 mm above the print | yes | yes | |
| Lamp test and brown test for any printer | yes, sliced for five printers | does not apply | |
| Your own shades from a photo of the test plate | yes, on drawn photos | does not apply | |
| Copy a file to the printer with `send` | yes | yes | |
| As a script inside Snapmaker Orca | yes, called the way Orca calls it | not in Orca's window | |
| Shades shared by other owners | yes, the list is empty | does not apply | |
| Ask any spot why it gets its shade | yes, the same sum as the preview | does not apply | |
| Print record: what was added to a file | yes | does not apply | |
| Save a project and open it again | yes, the print file is the same to the byte | does not apply | |
| Use the site without internet | yes, tested with the network off | does not apply | |

The last column is empty because nobody has printed a plate yet. The [roadmap](docs/ROADMAP.md) has the plan for the first week with a real U1, with a limit for each day that decides if it passed.

## Try it in three steps

You need no printer, account or install.

1. Open [heatbrush.prashantthakur.dev/burn](https://heatbrush.prashantthakur.dev/burn). A sample portrait starts burning.
2. Pick another sample, your own photo, a name or a QR code.
3. Press **Download the print file**, open it in a text editor and search for `HEATBRUSH BLOCK START`. That is the brush step, between the last printed layer and the end of the print.

<img src="docs/images/tool.webp" width="100%" alt="The HeatBrush tool on a computer, halfway through a portrait, and on a phone with a shiny snowflake">

Everything runs in the browser, so your photos never leave your device. You can [save your work](docs/GUIDE.md#come-back-later) as one file, and [keep the site](docs/GUIDE.md#without-internet) for a workshop without internet. To put a picture on your own plate, slice it in Snapmaker Orca and add the file in step 2 of the tool. The [guide](docs/GUIDE.md) covers the rest, including what to check on the printer.

## How it works

<img src="docs/images/swap.webp" width="100%" alt="Four steps: head 1 prints a flat plate, parks itself, the empty head 4 gets hot, and draws the picture">

HeatBrush reads the sliced file and finds the highest flat face from the printed lines. It turns your photo into shades of burned wood and plans a speed for every stroke. Then it adds one step just before the end of the print. Every line from your slicer stays as it was. A separate reader goes through the finished file and refuses it if the brush step breaks one of 15 rules.

The hard part is that the hot tip is wider than the space between rows, so each stroke also warms its neighbours. A simple speed table ignores that and the edges smear. HeatBrush solves for all the speeds together.

You can ask it why. Point at any spot of the preview, and it shows the line of the print file that makes that shade, its speed, how much heat comes from the rows beside it, and where that lies on the lab's curve.

<img src="docs/images/planned.webp" width="100%" alt="Predicted plates of a dog: the wanted picture, a blurred one from a simple speed table, and a sharper one from HeatBrush">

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

All of this comes from computer checks. None of it is a print.

| Question | Result |
|---|---|
| Is the planning better than a simple speed table? | Closer to the wanted shades on 8 of 8 pictures. 22% less error on average, 11% to 33%. This is scored with the planner's own heat model, so it tests the maths and not the wood |
| Does the U1 firmware accept the file? | Yes. The portrait on versions 2.1.0 and 2.2.0, the ready files on 2.2.0. The start of the file and the unloading at the end are replaced with a stand-in, because they need real sensors |
| Does it move where it should? | 16728 moves in the written order, at most 0.011 mm from the plan. The brush head pushes 0 steps of filament |
| Does it handle other people's parts and settings? | 50 of 50 went as expected in Snapmaker Orca 2.4.2, and 50 of 50 in 2.4.3. It brushed 42 and turned down 8 with a reason |
| Does the safety check work? | Passes 8 of 8 good burn files and 9 of 9 ready files. Refuses 42 of 42 broken burn files and 42 of 42 broken shine files |
| How long does a picture take? | 26.6 to 90.2 minutes of brushing at full size and darkness. Quick mode: 6.6 to 23 minutes, smaller and lighter |

<details>
<summary>What happens if someone uses the printer's screen in the middle?</summary>

| What they do | Result |
|---|---|
| Halve the print speed | The file puts it back to 100% within a minute. Without that, the brush would stay on the plate twice as long |
| Cancel one of three parts before brushing starts | That part is left alone. If all are cancelled, the brush never comes down |
| Nothing | The brush touches the plate for 3775.2 seconds, and the file asks for 3759.7 |

</details>

The [evaluation](docs/EVAL.md) has the methods and limits, and [every number has its source](docs/CLAIMS.md). A test fails if a number on this page stops matching its saved run. To work them out again you need Docker:

```bash
npm run evidence -- --firmware
npm run slices -- --firmware
npm run uploads
```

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
- It does not slice, and it never starts a print. The command line tool can copy a finished file to the printer, but someone has to press print there.
- It does not promise the exact shade. The first real print will show how far off the prediction is.

[All limits and open questions](docs/LIMITS.md).

## Inside

<img src="docs/images/inside.webp" width="100%" alt="Your picture becomes shades and the sliced file gives the top face. The heat planner turns both into a brush step, which is added to the sliced file. A safety check reads the result and either lets you download it or refuses it.">

<details>
<summary>What is in each folder</summary>

| Folder | What is in it |
|---|---|
| `src/core` | File reader, heat model, both planners, writer, safety check, photo reader. Plain TypeScript, no browser needed |
| `src/site` | The pages, and the 3D plate on the home page |
| `src/app` | The tool that makes a print file |
| `src/cli` | The same tools for the command line |
| `firmware-check` | Runs a file through Snapmaker's firmware source and reads the motor steps |
| `upload-check` | Runs the part of Snapmaker's U1 software that receives print files |
| `slice-check` | Slices 50 parts in Snapmaker Orca, without a screen, and tries each one |
| `science` | The lab data and its sources, the fit, and a test of the heat model against physics and another lab |
| `samples/ready` | Nine finished print files: two tests, a two-in-one plate, a QR code, a portrait, a snowflake, tags and coasters |
| `profiles` | Shades of real filaments, shared by their owners. Empty until the first print |
| `data` | One row for every patch of a printed test plate. Empty until the first print |
| `docs/evidence` | Saved runs behind every number |

</details>

## Run it yourself

You need Node 22 or newer.

```bash
git clone https://github.com/Prashant-thakur77/heatbrush.git
cd heatbrush
npm ci
npm run dev      # then open the address it prints
```

The same planner works from the command line:

```bash
npm run heatbrush -- burn samples/dog.jpg tests/fixtures/plaque-70.gcode -o ready.gcode
npm run heatbrush -- check ready.gcode tests/fixtures/plaque-70.gcode
npm run heatbrush -- send ready.gcode --printer 192.168.1.20
```

These lines work as they are, with a sample photo and a sliced plate from this folder. For the last one, use your own printer's address. `send` runs the safety check, asks the printer if head 4 still holds filament, then copies the file to the printer's list over your own network. It never starts a print. It has been tried on Snapmaker's file service running in Docker, where 9 of 9 ready files arrived unchanged and 42 of 42 broken ones were held back, and never yet on a real U1.

Snapmaker Orca has a setting that runs a tool on every export. [Orca setup](docs/ORCA.md) has the line for each system, tested the way Orca calls it but not in its own window yet. The tool is also a single file, `heatbrush.js`, on the [release page](https://github.com/Prashant-thakur77/heatbrush/releases/latest).

## Documentation

| | |
|---|---|
| Print | [Guide](docs/GUIDE.md), [compatibility](docs/COMPATIBILITY.md), [Orca setup](docs/ORCA.md), [troubleshooting](docs/TROUBLESHOOTING.md), [questions](docs/FAQ.md) |
| Test | [Test page](docs/TESTERS.md), [protocol](docs/PROTOCOL.md), [roadmap](docs/ROADMAP.md) |
| Check the claims | [Evaluation](docs/EVAL.md), [every number](docs/CLAIMS.md), [limits](docs/LIMITS.md), [firmware check](docs/firmware-check.md) |
| Build on it | [Architecture](docs/ARCHITECTURE.md), [parameters](docs/PARAMETERS.md), [file format](docs/FILE-FORMAT.md), [shared shades](profiles/README.md), [changes](CHANGELOG.md) |

## Help out

The most useful thing anyone can add is a photo of a real plate, good or bad. The [test page](docs/TESTERS.md) has the file, the steps and a short form for the result. For code, start with [CONTRIBUTING.md](CONTRIBUTING.md). Open questions that need a printer: shades on different wood filaments, a smaller nozzle for finer detail, and a faster brush for large plates.

## Licence

[MIT](LICENSE). Use it, change it and share it.

Seven measurements of wood PLA in [science/published.json](science/published.json) come from two papers and keep their own licence, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/):

- Teng-Chun Yang, [Effect of Extrusion Temperature on the Physico-Mechanical Properties of Unidirectional Wood Fiber-Reinforced Polylactic Acid Composite (WFRPC) Components Using Fused Deposition Modeling](https://doi.org/10.3390/polym10090976), Polymers 10 (9), 976, 2018.
- Teng-Chun Yang and Chin-Hao Yeh, [Morphology and Mechanical Properties of 3D Printed Wood Fiber/Polylactic Acid Composite Parts Using Fused Deposition Modeling (FDM): The Effects of Printing Speed](https://doi.org/10.3390/polym12061334), Polymers 12 (6), 1334, 2020.

The average lightness and its spread were copied from their tables without changes, for four temperatures and three speeds. They are used only to test the heat model. The authors have not checked or endorsed HeatBrush.

Forty-eight lightness values in the same file come from a third paper, also under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/):

- Francisco Comino, Jose A. Martínez-Sánchez and Roberto Spina, [3D pyrography as a process tunable feature in polylactic acid/olive wood composite material extrusion](https://doi.org/10.1108/RPJ-01-2026-0065), Rapid Prototyping Journal 32 (11), 163-180, 2026.

They were read off its figure 12 and rounded to one decimal, for four mixes, six temperatures and two speeds. They too only test the heat model, and these authors have not checked or endorsed HeatBrush either.
