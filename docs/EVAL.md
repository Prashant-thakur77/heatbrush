# What was measured, and what was not

**Nothing here has been printed.** No U1 was available. These are computer checks: a heat model built from published lab data, and Snapmaker's own firmware code running in a simulator. The first real plate will change the shades. The [test plates](TESTERS.md) exist for that.

## 1. Do overlapping strokes land on the right shade?

**Problem.** The hot tip is wider than the space between rows: 1.3 mm in the lab study, against rows 0.4 mm apart. So every point should be heated by several rows, and a dark stroke darkens its neighbours.

**Baseline.** Plain mapping: give each point the speed that a large flat patch of its shade would need. This is what a simple lookup table does.

**Ours.** Solve for all speeds together, so the summed heat gives the wanted shades.

**Method.** Eight public pictures were turned into print files. Each file was read back, its strokes were replayed through the heat model, and the result was compared with the wanted picture. The score is the average colour difference (RMS Delta E, lower is better).

**Result.** Closer on 8 of 8 pictures. The error fell by 22% on average, from 11% on the woodblock wave to 33% on the dog. The portrait went from 3.38 to 2.62.

**Limit.** The planner and the score use the same heat model. This shows the maths does its job. It does not show that the model matches your wood. [Section 8](#8-what-if-your-wood-does-not-follow-the-model) tries other physics.

## 2. Is 300 °C hot enough?

The heat model is built from two studies of wood-filled PLA:

| Study | What HeatBrush takes from it |
|---|---|
| [Speed-Modulated Ironing: High-Resolution Shade and Texture Gradients in Single-Material 3D Printing](https://doi.org/10.1145/3654777.3676456). Ozdemir, AlAlawi, Dogan, Martinez Castro, Mueller and Doubrovski, UIST 2024 | How fast wood darkens when a second, empty nozzle passes over it at 340 °C, the darkest colour change, and the 1.3 mm contact width |
| [3D printed pyrography: Using wood filament and dynamic control of nozzle temperature for embedding shades of color in objects](https://doi.org/10.1016/j.addma.2024.104064). Moon, Yi, Savage and Bianchi, Additive Manufacturing, 2024 | The colour of wood PLA at each nozzle temperature from 195 to 300 °C, its colour at five speeds, and the colour ranges used to check the fit |

The values are in [published.json](../science/published.json). The second set gives the step from 340 °C down to 300 °C, which neither study tested for reheating wood.

The reheating data was taken at 340 °C. A U1 head stops at 300 °C, where wood darkens at 0.39 of that rate. Overlapping rows give 2.55 times the heat of a single pass. Together that is 0.99, so on paper the U1 reaches the same shades. That holds only if the heat of overlapping rows adds up.

You can follow this for a single spot. Point at the preview in [the tool](https://heatbrush.prashantthakur.dev/burn): it adds up every stroke of the finished file that touches the spot, and names the single pass at 340 °C that carries the same heat. That pass is what the study measured.

| Speed | Predicted colour change (Delta E) |
|---|---|
| 1 mm/s | 63.1 |
| 1.5 mm/s | 41 |
| 5 mm/s | 6.6 |

**What if the assumptions are wrong?** Two of them matter most, so the prediction was run again without each.

| Speed | As planned | Heat of rows does not add up | Hot tip only 1 mm wide |
|---|---|---|---|
| 1 mm/s | 63.1 | 19.1 | 48.5 |
| 1.5 mm/s | 41 | 10 | 28.8 |

In the worst case a picture would still show, but pale: light and mid browns instead of dark ones. **Worst case** under the preview in the tool draws it. The test plate tells these cases apart, because it has single lines next to filled patches.

### Tested against things it was not made from

The two studies above shaped the model, so agreeing with them proves little. `science/outside.py` asks two harder questions.

**Does plain physics give the same curve?** The script calculates heat flowing from a hot disk into PLA, using published constants for the plastic. Only one number is fitted per curve: how much heat makes how much colour. The shape has to come out by itself.

| Curve from the lab, 1 to 10 mm/s | Miss with heat flow (RMS Delta E) | Miss with contact time alone |
|---|---|---|
| Wood PLA, which the planner uses | 1.5 | 4.7 |
| Cork PLA, which nothing here uses | 0.5 | 2.2 |

The same calculation says that rows 0.4 mm apart add 2.31 to 2.5 times the heat of one pass, where the planner uses 2.55. At 1 mm/s the plastic goes over 150 °C down to 0.42 mm, and 0.1 mm past the edge of the tip. That is why a plate needs at least 0.8 mm of solid plastic under the picture.

**Does another lab's wood behave the same?** Partly, and this is the bad news. Two papers measured another wood PLA, with 40% cedar, at [four temperatures](https://doi.org/10.3390/polym10090976) and at [three speeds](https://doi.org/10.3390/polym12061334) (Yang, 2018, and Yang and Yeh, 2020, both CC BY 4.0, [full credit](../README.md#licence)). How strongly its shade depends on temperature comes out at 89.5 kJ/mol, and anything from 65 to 133 would fit its spread. The planner uses 69.3, which is inside that range but near the low end. If 89.5 is right for your wood, pictures come out paler:

| Speed at 300 °C | Planner | With the other lab's wood |
|---|---|---|
| 1 mm/s | 63.1 | 47.7 |
| 1.5 mm/s | 41 | 28.2 |
| 5 mm/s | 6.6 | 4.2 |

A picture would still show, in mid browns. The burn test measures this for your spool, and the tool then slows the brush to match.

**Is slow always darker?** In a third lab's wood, yes: in 24 of 24 comparisons. They printed four mixes of PLA and olive wood at [six temperatures and two speeds](https://doi.org/10.1108/RPJ-01-2026-0065) (Comino, Martínez-Sánchez and Spina, 2026, CC BY 4.0, [full credit](../README.md#licence)). At each temperature, the plate printed at 20 mm/s was darker than the one at 200 mm/s.

The same plates test the step from 340 to 300 °C again. One dependence on temperature should put all 48 of them on one smooth curve per mix. The best fit is 52 kJ/mol, and anything from 33 to 78 is about as good. The planner's 69.3 is inside that range and misses by 0.95 on the lightness scale, against 0.93 for the best fit. The plates themselves spread by 2.08.

It is not a clean win. That range comes from fitting all four mixes together. Taken one at a time they disagree, and only the mix with the most wood allows 69.3. The one with the least wood asks for at least 81, which would mean paler pictures than planned. The two in the middle ask for at most 44 and 68, which would mean darker ones. The values were read off a chart. And these plates were printed slowly, not brushed a second time. So this supports the direction, and the size of the step still needs your own burn test.

**Limits.**
- The width of the hot tip comes from the study. It has not been measured on a U1 nozzle.
- Slow, very hot passes over PLA can roughen the surface or leave small holes. The model predicts colour only.
- The nozzle grows by a few hundredths of a millimetre between print heat and 300 °C. The U1's own offset calibration comes first, and the five test lines show what is left.
- The link between temperature and shade comes from a study of plastic being printed at different temperatures. HeatBrush uses it for wood that is printed first and heated again from above. That step is an assumption.
- The model assumes the nozzle touches the wood. Head 4 a little too high would leave no mark, and a little too low would leave a groove. The test plate has five lines at five heights to find the right one.
- The darkest colour in the published photos is 45.2. Anything darker is an estimate.
- The model misses slow, gentle browning during normal printing: at 195 °C it predicts 0 where the study reports 9.97. It is closer at 250 °C (22 against 24.42) and at 300 °C (42 against 47.72).
- The reheating data comes from upright walls. HeatBrush works on flat top faces.

## 3. Does the firmware accept the file and move as planned?

The printed layers and the brush step run through Snapmaker's published firmware source, versions 2.1.0 and 2.2.0. The motor steps it produces are turned back into nozzle positions and compared with the plan.

| Check | Result |
|---|---|
| Brush moves in the motor steps | 16728 |
| Path length | 7670 mm |
| Largest distance from the plan | 0.011 mm |
| Lowest nozzle height (top face at 3.05 mm) | 3.05 mm |
| Filament steps on the brush head | 0 |
| Order of the strokes | as written |
| Time on the plate, in the motor steps and in the file | 3775.2 and 3759.7 seconds |
| Head changes | one out, one back |

Time matters as much as place, because a nozzle that lingers burns deeper. The check fails a file when the strokes come in another order, when the brush stays on the plate more than 1.3 times as long as written, or when it spends more than 9 seconds on one spot. In the portrait the longest stay on one spot is 2.5 seconds.

Two bad files were sent as a control. The firmware stopped both: one asked for too much heat, one went past the bed.

The start sequence is replaced with a stand-in, and unloading the filament at the end is skipped. Both need real sensors.

The other modes went through the same check on version 2.2.0: the shine test, six shiny tags, six wooden tags and four coasters. All were accepted. The coasters are the longest, with 37288 brush moves at most 0.031 mm from the plan.

### What if someone touches the screen?

| At the printer | What the motor steps show |
|---|---|
| Print speed set to 50% before brushing | 3775.2 seconds on the plate, the same as without it |
| Print speed set to 50% in the middle | 3832.3 seconds. The file puts it back to 100% within a minute |
| Control: the lines that put it back are removed | 7528.8 seconds. The check refuses the file |
| Three tags, none cancelled | 1928 brush moves |
| One of them cancelled before brushing | 1153. The cancelled tag is not touched |
| All three cancelled before brushing | 0. The nozzle stays at 7.05 mm, 5 mm above the tags |

A part cancelled after brushing has started is still brushed. The firmware waits for a few moves that push filament before it skips a part, and the brush never pushes any. So cancel a part before the swap to head 4, or cancel the whole print.

**Not covered:** real temperatures, sensors, the dock catching a head, and anything about plastic. See [firmware-check.md](firmware-check.md).

## 4. Does the safety check catch bad files?

It passes 8 of 8 good files and refuses 42 of 42 broken ones. Each broken file is a good file with one thing wrong.

The first version was too trusting. In a planned attack on it, commands written in an odd way got through: `E+5` pushes filament on the printer, but the check did not see it. The check now accepts only exact line forms, and those attacks are part of the test set.

A second attack found four more gaps. A brush circling one corner or shaking on the spot stayed under the time limit. A file checked without its sliced original could hide a head at 350 °C, or a move after the brush step. All four are refused now. The same review found that a part with an accent in its name was refused for no good reason, and that a plate lying inside a ring was marked as the ring. Both work now.

## 5. Does it work with files it has never seen?

The first tests used a handful of plates made for this project. A U1 owner will bring other parts and other settings. So 50 cases were set up: plates, boxes, rings, steps, slopes, domes, several parts on one bed, thick and thin layers, ironing, brims, supports, other nozzles and other filaments. For each one, the right answer was written down before the first run: brush it, or turn it down.

Snapmaker Orca sliced all of them with its own U1 profiles. Every part HeatBrush took was then both burned and polished.

| | Orca 2.4.2 | Orca 2.4.3 |
|---|---|---|
| Went as expected | 50 of 50 | 50 of 50 |
| Files the firmware accepted | not run | 84 of 84 |

In version 2.4.3 it took 42 parts and turned down 8, each with a reason. The furthest the motors strayed in those files is 0.033 mm.

The set also showed what HeatBrush failed to say. It took files set up for other nozzles, plates with a very thin top and ironed plates for shine without a word about them, and one refusal did not explain itself. With two parts of different heights, it brushed the taller one and said nothing about the other. It now warns about the first four cases and gives a clear reason for the refusal.

**Limit.** The cases and the expected answers were written by the maker of this tool. Files from real U1 owners would be a harder test.

## 6. Shine and the ready files

Shine has no model behind it. Ironing is a known way to make a top face smoother, and shine does it with an empty head on chosen shapes only. It works without filament: a [2025 study](https://doi.org/10.3390/ma18225248) ironed PLA with nothing coming out of the nozzle, at the same 20 mm/s, and measured a roughness of 1.09 µm, where ironing in general made its plates about five times smoother. That was at 198 °C with rows 0.1 mm apart, on another printer, and it measured roughness and not gloss. What a computer can check here is the file.

| Check | Result |
|---|---|
| Ready files that pass the safety check | 9 of 9 |
| Broken shine files refused | 42 of 42 |
| Filament steps on the brush head in the shine test | 0 |
| Head swaps to the brush for six shiny tags | 1 |
| Brush time for six shiny tags | 4 minutes |
| Two in one: strokes in the motor steps, largest distance from the plan | 3921, 0.033 mm |
| QR code: strokes in the motor steps, largest distance from the plan | 4386, 0.011 mm |
| QR codes read back by a scanner program | 20 of 20 |

For the QR check, five texts were planned at four sizes, with squares from 1.2 to 2 mm. A scanner program then looked at the shades the finished file should burn, wide hot tip included. It never saw a real plate, so the tool advises 1.6 mm or more to leave room for wood grain and uneven colour.

**Limits.**
- How glossy a shape gets, and how clearly it stands out, is unknown until someone prints one. The glossy previews show where the nozzle goes, not a measured shine.
- An empty nozzle adds no plastic, so it cannot fill gaps in the top face. A top with gaps will stay rough there.
- Lines thinner than about 1 mm may look uneven.
- Two pictures in one plate depends on polished rows reflecting light mostly sideways, as brushed metal does. Printed lines are known to do this. Whether rows made by an empty nozzle do it strongly enough is not known. The preview assumes they do.

## 7. How well does it read a photo of the test plate?

Your own shades come from a phone photo, so a bad reading would spoil every picture after it. No real plate exists yet. Instead, a computer drew 14 photos of test plates from known shades, for two woods, and the photo reader had to find those shades again.

| Photo | Largest miss, Delta E |
|---|---|
| Straight, even daylight | 2.3 |
| Tilted | 2.3 |
| One side 25% darker | 1.8 |
| Dim room | 3.6 |
| Warm lamp | 7.3 |
| Blue shade | 1.8 |
| Tilted, dim, warm and uneven | 2.5 |

Over 98 patches the average miss is 0.7. The largest one, 7.3, is the darkest patch under a warm lamp. That is why the guide asks for daylight.

**Limit.** Drawn photos have no wood grain, no shine, no blur and no phone that edits its own pictures. Real photos will be read less well than this.

## 8. What if your wood does not follow the model?

It will not, not exactly. So the first day with a U1 was played through on a computer, with 100 made-up woods and nozzles that the planner knows nothing about.

**The made-up woods.** They follow other physics than the planner. Heat has to soak in from the nozzle and spread sideways, and the wood goes on darkening while it cools. The nozzle's mark is 0.9 to 1.5 mm wide, where the planner always believes 1.3. Later rows over the same spot add only 40% to 100% of their heat. One side of the bed presses up to 15% less. The colours are random too.

**Method.** For each wood: burn two pictures with the published shades. Then burn the test plate, draw a phone photo of it with noise, tilt and uneven light, let HeatBrush read the photo, and burn the two pictures again. The score is how far the plate is from the preview the tool showed (RMS Delta E, lower is better).

| | Published shades | After one test plate |
|---|---|---|
| Typical wood | 9.1 | 2.1 |
| Worst wood | 25 | 6.7 |

One test plate helped on 99 of 100. On the other one the published shades happened to fit, and the plate made the picture a little worse, from 4.3 to 4.9.

**What it means.** Without a test plate, expect the first picture to look clearly different from the preview. With one, it should come close even if the heat model is wrong about your wood.

**Limit.** Someone had to make these woods up. A real one can do something none of them does, such as smoke, bubble or stick. [All 100](evidence/woods.json) are saved, and `npm run woods` makes them again.

## 9. What does a picture cost, next to printing it in colours?

The U1 has four heads, so the same picture could be printed in colours. Both ways were sliced in Snapmaker Orca with its stock settings, prime tower included. The colours fill the top three layers, which is about what a pale colour needs to cover a dark one. The numbers are what the picture adds to a plain plate.

| Picture | In colours | With HeatBrush |
|---|---|---|
| A star on a round plate | 2 spools, 4 minutes, 0.93 g | Shine: 1 spool, 2 minutes, 0 g |
| Six tags, a different shape on each | 2 spools, 9 minutes, 0.92 g | Shine: 1 spool, 3 minutes, 0 g |
| A photo, 60 mm tall | 4 spools, 14 minutes, 1.97 g | Burn: 1 spool, 48 minutes, 0 g |
| The same photo in quick mode | 4 spools, 10 minutes, 1.95 g | Burn: 1 spool, 12 minutes, 0 g |

**What it means.** For shapes, polishing is the shorter job and leaves nothing in the tower. For photos, colours are faster, and by a lot at full size. The reason to burn a photo is the look, and that one spool is enough.

**Limit.** This compares minutes and plastic, not looks. A second colour is a sure thing. How strong shine looks is unknown until someone prints it. Minutes are the slicer's estimate and the time of the brush strokes, and heating up is in neither. The slicer's estimate moves a little from run to run, so these are whole minutes. A single coloured layer is quicker, 5 minutes for the six tags, if it covers. [All the numbers](evidence/cost.json), one layer included.

## What went wrong on the way

- The sample plate for all four heads was first sliced without a prime tower. Orca leaves it out when it is started from a command line in the usual way, so the file was not what an owner would get. It has its tower now, and a test keeps head 4 away from it.
- The questions page of this repository said that colours need a head change on most layers. The slicer says 3 to 9 changes in all, so the answer was rewritten.

- The first correction method improved pictures by only a few percent and left ripples. Solving for all speeds at once fixed both.
- Photos of the test plate taken in dim light made every shade look weaker. Bare wood in the photo is now used as the reference.
- The brush needs its own height setting. Without one, a small error in head 4 would ruin the picture. That was missing at first.
- Thin arms on small shiny shapes first came out as rows of dots. The planner now follows thin lines at their full length and finishes one part before it moves on.
- Where two shiny pictures overlap, they first shared the space in small squares. That looked clumsy and lifted the brush too often. Stripes fixed both.
- The print head could cross the finished picture too low on its way home. That is now a rule of its own, and the file no longer sends it back over the picture at all.
- A print speed changed on the U1's screen would have slowed the brush and burned deeper. The first firmware check did not notice, because it compared places and not times. Now it compares both, and the file resets the speed itself.
- The brush step did not say which part it was working on, so a part cancelled on the screen would still have been brushed. Each part is now marked.

## Run it yourself

```bash
npm ci
npm run evidence                  # pictures, model and safety
npm run evidence -- --firmware    # also the firmware runs, needs Docker
npm run slices -- --firmware      # 50 parts through Snapmaker Orca, needs Docker
npm run woods                     # 100 made-up woods, about 3 minutes
npm run cost                      # the same picture in colours and brushed, needs Docker
python3 science/outside.py        # heat flow and another lab's wood, needs numpy
npm test                          # fails if a number on this page is out of date
```
