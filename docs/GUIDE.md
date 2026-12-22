# Guide

HeatBrush has not been tested on a real U1 yet. Read "Before the first burn", then start with the test plate.

## What you need

- A Snapmaker U1 and Snapmaker Orca.
- One spool of wood-filled PLA. Filament sold as "wood colour" with no wood in it will not darken.
- One empty head with a clean 0.4 mm nozzle, in position 4.

## Before the first burn

**Air.** The brush works at 300 °C, hotter than normal PLA printing, for up to an hour and a half. Hotter plastic gives off more fine particles and fumes. Print in a room nobody sits in, with a window open or an extractor running. Keep children and pets out.

**Heat.** Never touch head 4 while it is hot. Stay near the printer. Turn it off if you see smoke or smell burning.

**Head 4 height.** This decides whether it works. The nozzle must just touch the wood. Too high leaves no mark, too low cuts a groove.

1. Unload the filament from head 4.
2. Heat head 4 to 300 °C, the same as the brush, and brush the nozzle with a brass brush until nothing comes off. Plastic left inside will smear on the wood.
3. Let it cool. Then run **Multi-toolhead Offset Calibration** on the U1's screen, under Settings and Device Calibration. The exact menu depends on your firmware.
4. Make sure the print itself uses head 1, 2 or 3.

**What can go wrong.** PLA softens long before it melts, and the brush is far hotter. It may turn shiny, sink a little or curl at the edges. The nozzle can also pick up soft plastic and drag it. Nobody has printed this yet, so expect surprises on the first plate.

## Burn a picture

1. **Plate.** Download a plate from the app, or use your own model. The picture goes on the highest flat face.
2. **Slice.** Open the plate in Snapmaker Orca with the U1 and a wood PLA profile. Ironing the top face gives a smoother plate. Leave the start and end G-code as they are.
3. **Export** the G-code, or the sliced 3MF.
4. **Picture.** Choose a photo, type a name or draw by hand. Photos with a clear face or shape work best. Fine detail is lost, because the hot tip is 1.3 mm wide.
5. **Add the sliced file.** The preview is drawn from the finished file, so it shows the strokes the printer will make.
6. **Download and print.** The printer makes the plate first. Then it swaps to head 4 once, burns the picture and swaps back.

**Do not press Pause while the brush is working.** The U1 will not continue with a head that has no filament. If you must stop, cancel the print. The plate is already finished by then, so you only lose the rest of the picture.

**Short on time?** Press **Make it quicker**. The picture gets smaller and lighter and takes less than half an hour. Dark areas take the most time, so light pictures are quicker too.

## Match your own spool

Every wood filament burns differently.

1. Open **Test plate** and download the 80 by 32 mm plate. Slice it with the long side left to right.
2. Add the sliced file. The file you get back burns seven patches at seven speeds, seven pairs of lines, and five short lines at five heights.
3. Print it. The brush part takes about 10 minutes.
4. Take a photo from straight above, in daylight, without flash.
5. Put the four pins on the corners.
6. Look at the five short lines on the plate itself. Pick the one that is dark and leaves no groove. That sets the brush height.
7. Choose **Use these shades**. New pictures now use your own wood.

If the patches look the same, that spool hardly changes colour. Use line art, or try another wood filament.

## From the command line

```bash
npm run heatbrush -- plate plaque 70 -o plate.stl
npm run heatbrush -- burn photo.jpg sliced.gcode -o ready.gcode --preview ready.png
npm run heatbrush -- burn photo.jpg sliced.gcode -o quick.gcode --quick
npm run heatbrush -- check ready.gcode sliced.gcode
npm run heatbrush -- test-plate sliced-test-plate.gcode -o test.gcode
```

Give `check` the sliced file too, and it also confirms that no line from the slicer was changed. It ends with an error code when a file is unsafe, so scripts can stop on it.

## When a file is refused

| Message | What to do |
|---|---|
| This is not a Snapmaker U1 file | Choose the U1 in Snapmaker Orca and slice again |
| This file prints objects one by one | Set the print sequence to "By layer" |
| This file already has a HeatBrush block | Use the file straight from the slicer |
| No end sequence found | Put the stock end G-code back in the printer settings |

## If something looks wrong

Cancel the print. The plate itself is already finished when brushing starts.

- **Smears or shine instead of brown:** the nozzle was not clean, or the filament has little wood.
- **No mark at all:** head 4 is too high. Lower the brush height, or calibrate the heads again.
- **A groove:** head 4 is too low. Raise the brush height.
- **Too dark:** raise the slowest speed, or lower the brush heat.
- **Too light:** set the slowest speed to 1 mm/s.
- **A mark on one side only:** the plate is not flat. Level the bed and iron the top face.
