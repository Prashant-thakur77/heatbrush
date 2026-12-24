# Print a test plate

HeatBrush has never run on a real U1. If you own one, one small plate answers the big question: how close is the prediction?

Read [Before the first burn](GUIDE.md#before-the-first-burn) first. You do this at your own risk.

| | Any PLA: the shine test | Wood PLA: the burn test |
|---|---|---|
| Filament | Any PLA you have loaded | PLA with real wood in it |
| Brush heat | 220 °C | 300 °C |
| Time | About 12 minutes, after the U1's own heating and levelling | About 10 minutes of brushing, after the print |
| File | [shine-test.gcode](../samples/ready/shine-test.gcode) | [test-plate.gcode](../samples/ready/test-plate.gcode) |

Both files use head 1 to print, head 4 as the brush, 0.4 mm nozzles and Snapmaker's stock settings.

## Not ready to heat head 4? Start with the rehearsal

[rehearsal.gcode](../samples/rehearsal/rehearsal.gcode) prints the small plate in any PLA with head 1. Then the U1 swaps to head 4, draws a heart 5 mm above the plate, and swaps back. Head 4 is never heated and never comes near the print, so there is nothing to empty, clean or calibrate.

It takes about 9 minutes, and the heart itself 23 seconds. Film the end with your phone and send the video. It would show for the first time that a real U1 takes a HeatBrush file, swaps, follows the picture and swaps back. It does not test the heat or the touch.

Snapmaker's firmware code accepts the file in a simulator, in both versions we try. Stay with the printer all the same.

## Before you press print

There is a [card to print and keep next to the printer](../public/test-card.pdf). It has the checklist, both plates at their real size and a code that opens the form.

1. Empty head 4, clean its nozzle, then calibrate the head offsets.
2. To use your own settings, download the plate under **Test plate** in the app, slice it, add it back and print the result.
3. Stay with the printer. Do not pause it while the brush works.

## Any PLA: the shine test

You get 15 small squares: five speeds across, from 10 mm/s on the left to 45 mm/s on the right, and three heights down.

1. Before you lift the plate, mark its front left corner with a pen. Turned around, it looks the same, and the results would be read backwards.
2. Hold the plate under a lamp and tilt it.
3. Find the square that shines most and has no groove around it.
4. Take one photo with the lamp's reflection on the squares and the marked corner in it.

No square shines? That is a result too, and just as useful.

If one does, try [shine-two.gcode](../samples/ready/shine-two.gcode) next. Put it flat under one lamp, take a photo, turn it a quarter and take another. The first should show a heart, the second a star.

## All four heads: the night plate

Try this one after a shine test that worked. [night.gcode](../samples/four-heads/night.gcode) uses three colours of PLA: a dark one in head 1 for the sky, one in head 2 for the hills and a pale one in head 3 for the snow. Head 4 is empty, clean and calibrated, as before.

Printing takes about 17 minutes with 6 head changes, then head 4 polishes a moon and five stars into the sky in 1 minute. Hold the plate under a lamp and tilt it. The moon should light up while the sky stays dark.

## Wood PLA: the burn test

| On the plate | What it tells us |
|---|---|
| Seven squares | How dark each speed burns, from 1 mm/s on the left to 40 mm/s on the right |
| Seven pairs of lines | How close two lines can be before they run together |
| Five short lines | The right height for head 4. From left to right the brush runs lower |

Take the photo from straight above, in daylight, without flash.

## No U1? Use the printer you have

The main idea can be tried on almost any printer: move a hot nozzle over a finished top with no plastic coming out. These two small plates do that. The slicer writes every move, at your printer's normal heat.

| | Any PLA: the lamp test | Wood PLA: the brown test |
|---|---|---|
| File | [lamp-test.3mf](../samples/any-printer/lamp-test.3mf) | [brown-test.3mf](../samples/any-printer/brown-test.3mf) |
| On the plate | Two hearts ironed with no plastic, their rows a quarter turn apart, and a square ironed the normal way | Seven squares ironed with no plastic, each at its own speed: 1 mm/s on the left, 40 mm/s on the right |
| Question | Does an empty pass polish? Do the hearts take turns under a lamp? | Does slow come out darker? |
| Nozzle heat | What you normally use | 240 °C, if your printer and the filament's label allow it |
| Time | About 15 to 21 minutes | About 38 to 44 minutes |

1. Get the file. It holds shapes and ironing settings only: no print file, and nothing chosen for your printer.
2. Open it in Snapmaker Orca, which is free and has settings for most other printers too. Slicers from the same family can read it as well. If it asks, choose **Open as project**.
3. Choose your printer, a 0.4 mm nozzle and your filament, then slice. In the preview, the hearts or squares must show ironing. If they do not, stop there and tell us.
4. Print it, and stay with it. Wood filament can clog a nozzle that stays hot for long, so push some plain PLA through afterwards.
5. Lamp test: put the plate flat under one lamp and take a photo, then turn it a quarter and take another. Brown test: take one photo from straight above, in daylight, without flash.

If the idea works, one heart shines in the first photo and the other in the second, and the brown squares get lighter from left to right. If not, that is worth knowing too.

Neither plate says anything about the head swap or about 300 °C. Those need a U1. We sliced both for five printers from five makers and read back every move: the right speeds, and no plastic in the hearts or the seven squares. Nobody has printed them yet.

## Tell us what happened

Reply in the [forum thread](https://forum.snapmaker.com/t/45504) with your photo and the name of the filament. On GitHub, [open an issue](https://github.com/Prashant-thakur77/heatbrush/issues/new/choose) and pick the form for your plate; it asks for more, which helps us more. Bad results are as useful as good ones. If you made your own file, add its print record: open **What was added to your file** in the tool, and copy it.

For wood, the app can save what it read from your photo as a small file. Add it to the [profiles](../profiles) folder or attach it to the issue. Then anyone with the same filament can start from your shades.
