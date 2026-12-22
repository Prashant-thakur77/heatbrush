# What was measured, and what was not

**Nothing here has been printed.** No U1 was available. These are computer checks: a heat model built from published lab data, and Snapmaker's own firmware code running in a simulator. The first real plate will change the shades. The [test plates](TESTERS.md) exist for that.

## 1. Do overlapping strokes land on the right shade?

**Problem.** The hot tip is 1.3 mm wide and rows are 0.4 mm apart, so every point is heated by several rows. A dark stroke darkens its neighbours.

**Baseline.** Plain mapping: give each point the speed that a large flat patch of its shade would need. This is what a simple lookup table does.

**Ours.** Solve for all speeds together, so the summed heat gives the wanted shades.

**Method.** Eight public pictures were turned into print files. Each file was read back, its strokes were replayed through the heat model, and the result was compared with the wanted picture. The score is the average colour difference (RMS Delta E, lower is better).

**Result.** Closer on 8 of 8 pictures. The error fell by 22% on average, from 11% on the woodblock wave to 33% on the dog. The portrait went from 3.38 to 2.62.

**Limit.** The planner and the score use the same heat model. This shows the maths does its job. It does not show that the model matches your wood.

## 2. Is 300 °C hot enough?

The reheating data was taken at 340 °C. A U1 head stops at 300 °C, where wood darkens at 0.39 of that rate. Overlapping rows give 2.55 times the heat of a single pass. Together that is 0.99, so on paper the U1 reaches the same shades.

| Speed | Predicted colour change (Delta E) |
|---|---|
| 1 mm/s | 63.1 |
| 1.5 mm/s | 41 |
| 5 mm/s | 6.6 |

**Limits.**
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
| Head changes | one out, one back |

Two bad files were sent as a control. The firmware stopped both: one asked for too much heat, one went past the bed.

The start sequence is replaced with a stand-in, and unloading the filament at the end is skipped. Both need real sensors.

The other modes went through the same check on version 2.2.0: the shine test, six shiny tags, six wooden tags and four coasters. All were accepted. The coasters are the longest, with 37288 brush moves at most 0.032 mm from the plan.

**Not covered:** real temperatures, sensors, the dock catching a head, and anything about plastic. See [firmware-check.md](firmware-check.md).

## 4. Does the safety check catch bad files?

It passes 8 of 8 good files and refuses 34 of 34 broken ones. Each broken file is a good file with one thing wrong.

The first version was too trusting. In a planned attack on it, commands written in an odd way got through: `E+5` pushes filament on the printer, but the check did not see it. The check now accepts only exact line forms, and those attacks are part of the test set.

## 5. Shine and the ready files

Shine has no model behind it. Ironing is a known way to make a top face smoother, and shine does it with an empty head on chosen shapes only. What a computer can check is the file, not the gloss.

| Check | Result |
|---|---|
| Ready files that pass the safety check | 9 of 9 |
| Broken shine files refused | 34 of 34 |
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

## What went wrong on the way

- The first correction method improved pictures by only a few percent and left ripples. Solving for all speeds at once fixed both.
- Photos of the test plate taken in dim light made every shade look weaker. Bare wood in the photo is now used as the reference.
- The brush needs its own height setting. Without one, a small error in head 4 would ruin the picture. That was missing at first.
- Thin arms on small shiny shapes first came out as rows of dots. The planner now follows thin lines at their full length and finishes one part before it moves on.
- Where two shiny pictures overlap, they first shared the space in small squares. That looked clumsy and lifted the brush too often. Stripes fixed both.
- The print head could cross the finished picture too low on its way home. That is now a rule of its own.

## Run it yourself

```bash
npm ci
npm run evidence                  # pictures, model and safety
npm run evidence -- --firmware    # also the firmware runs, needs Docker
npm test                          # fails if a number on this page is out of date
```
