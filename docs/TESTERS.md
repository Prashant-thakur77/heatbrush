# Print a test plate

HeatBrush has never run on a real U1. If you own one, one small plate answers the big question: how close is the prediction?

Read [Before the first burn](GUIDE.md#before-the-first-burn) first. You do this at your own risk.

| | Any PLA: the shine test | Wood PLA: the burn test |
|---|---|---|
| Filament | Any PLA you have loaded | PLA with real wood in it |
| Brush heat | 220 °C | 300 °C |
| Time | About 12 minutes, once head 4 is clean and calibrated | About 10 minutes of brushing, after the print |
| File | [shine-test.gcode](../samples/ready/shine-test.gcode) | [test-plate.gcode](../samples/ready/test-plate.gcode) |

Both files use head 1 to print, head 4 as the brush, 0.4 mm nozzles and Snapmaker's stock settings.

## Before you press print

There is a [card to print and keep next to the printer](../public/test-card.pdf). It has the checklist, both plates at their real size and a code that opens the form.

1. Empty head 4, clean its nozzle, then calibrate the head offsets.
2. To use your own settings, download the plate under **Test plate** in the app, slice it, add it back and print the result.
3. Stay with the printer. Do not pause it while the brush works.

## Any PLA: the shine test

You get 15 small squares: five speeds across, from 10 mm/s on the left to 45 mm/s on the right, and three heights down.

1. Hold the plate under a lamp and tilt it.
2. Find the square that shines most and has no groove around it.
3. Take one photo with the lamp's reflection on the squares.

No square shines? That is a result too, and just as useful.

If one does, try [shine-two.gcode](../samples/ready/shine-two.gcode) next. Put it flat under one lamp, take a photo, turn it a quarter and take another. The first should show a heart, the second a star.

## Wood PLA: the burn test

| On the plate | What it tells us |
|---|---|
| Seven squares | How dark each speed burns, from 1 mm/s on the left to 40 mm/s on the right |
| Seven pairs of lines | How close two lines can be before they run together |
| Five short lines | The right height for head 4. From left to right the brush runs lower |

Take the photo from straight above, in daylight, without flash.

## Tell us what happened

Open an issue with the **Test plate result** form. Bad results are as useful as good ones.

For wood, the app can save what it read from your photo as a small file. Add it to the [profiles](../profiles) folder or attach it to the issue. Then anyone with the same filament can start from your shades.
