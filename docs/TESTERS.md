# Print the test plate

HeatBrush has never run on a real U1. If you own one and have wood filament, one small plate answers the big question: how close is the prediction?

It takes one small print and about 10 minutes of brushing. Read [Before the first burn](GUIDE.md#before-the-first-burn) first. You do this at your own risk.

## Steps

1. Empty and clean head 4, then calibrate the head offsets.
2. Best: slice the test plate with your own settings. Open **Test plate** in the app, download the plate, slice it, add it back and print the result.
   Quicker: print [samples/ready/test-plate.gcode](../samples/ready/test-plate.gcode). It uses head 1, a 0.4 mm nozzle and Snapmaker's stock wood PLA settings.
3. Stay with the printer. Do not pause it while the brush works.
4. Take a photo from straight above, in daylight, without flash.
5. Open an issue with the **Test plate result** form. Bad results are as useful as good ones.

## What you will see

| On the plate | What it tells us |
|---|---|
| Seven squares | How dark each speed burns, from 1 mm/s on the left to 40 mm/s on the right |
| Seven pairs of lines | How close two lines can be before they run together |
| Five short lines | The right height for head 4. From left to right the brush runs lower |

## Share your shades

The app can save what it read from your photo as a small file. Add it to the [profiles](../profiles) folder or attach it to the issue. Then anyone with the same filament can start from your shades.
