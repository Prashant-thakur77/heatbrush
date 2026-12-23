# How to run and record a test print

This page is for people who want their test plate to count as a measurement. If you only want to print one and tell us what you saw, the [test page](TESTERS.md) is enough.

**No plate has been printed yet**, so [data/results.csv](../data/results.csv) holds its column names and nothing else.

## Keep these the same

| What | How |
|---|---|
| File | The one from `samples/ready`, or your own plate sliced with stock U1 settings and passed through the app |
| Head 4 | Empty, 0.4 mm nozzle, brushed clean while hot, offsets calibrated the same day |
| Print speed | 100% from start to end, no pause |
| Filament | Dry. Write down brand, product and colour |
| Bed place | The middle of the bed, the long side left to right |

Change one thing at a time. If you try another brush height and another filament together, nobody can tell which one made the difference.

## Print it three times

One plate can be luck. Print the same file three times with the same spool and give each plate its own number. Repeats show how much two plates differ when nothing was changed. A difference between two filaments only means something if it is larger than that.

## Measure

**Burn test**

1. Let the plate cool down.
2. Take the photo from straight above, in daylight, without flash. Avoid a warm lamp: [the photo reader misses most there](EVAL.md#7-how-well-does-it-read-a-photo-of-the-test-plate).
3. Open **Test plate** in the app, add the photo and put the pins on the corners.
4. Write down the colour change it shows for each patch. Take a second photo and read it again. If the two readings are far apart, the light was the problem.
5. Run a fingernail over each patch and each short line. If it catches, write `yes` under groove.

**Shine test**

1. Put the plate flat under one lamp and look across it.
2. Give each square a number: `0` looks like the rest of the plate, `1` a slight difference, `2` clearly glossy, `3` reflects the lamp's shape.
3. Ask a second person to do the same without telling them your numbers. If you differ, write down the lower one.
4. Check each square for a groove with your fingernail.

## Write it down

Add one row for each patch to `data/results.csv`.

| Column | What goes in it |
|---|---|
| `printed` | Day of the print, like `2026-12-31` |
| `plate` | A name for this one plate, like `anna-1` |
| `test` | `burn` or `shine` |
| `filament` | Brand and product |
| `colour` | Colour on the spool |
| `firmware` | From the printer's screen, like `2.2.0` |
| `slicer` | Snapmaker Orca version |
| `patch` | Number of the patch. Burn: left to right. Shine: left to right, then the next row down |
| `brush_c` | Brush heat in °C |
| `speed_mm_s` | Brush speed for this patch |
| `height_mm` | Brush height for this patch, `0` at the top face, negative is lower |
| `delta_e` | Burn only: the colour change the app read. Empty for shine |
| `gloss` | Shine only: `0` to `3`. Empty for burn |
| `groove` | `yes` or `no` |
| `seen` | Anything you noticed: smears, holes, curling, smoke. No commas |
| `photo` | Link to the photo, or its file name in `profiles` |

`npm test` reads the file and names the row and column if something does not fit. Write down failed plates too. A list with only good plates in it is misleading.

## What happens with the numbers

1. The heat model is fitted again with the measured burn patches. The predicted and measured shades are published side by side, also when they are far apart.
2. The starting speed and height of shine change to the best square, if repeats agree on it.
3. Texts in the app and the docs that say "predicted" change only for the filament and firmware that were printed.

The [roadmap](ROADMAP.md) says which results would stop the project from going on as planned.
