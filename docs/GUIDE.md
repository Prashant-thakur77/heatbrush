# Guide

HeatBrush has not been tested on a real U1 yet. Start with the test plate, stay with the printer and air the room.

## What you need

- A Snapmaker U1 and Snapmaker Orca.
- One spool of wood-filled PLA. Filament sold as "wood colour" with no wood in it will not darken.
- One empty head with a clean 0.4 mm nozzle, in position 4.

## Get head 4 ready

1. Unload the filament from head 4.
2. Heat it to 250 °C and wipe the nozzle until nothing comes off. Old plastic will smear on the wood.
3. Make sure the print itself uses head 1, 2 or 3.

## Burn a picture

1. **Plate.** Download a plate from the app, or use your own model. The picture goes on the highest flat face.
2. **Slice.** Open the plate in Snapmaker Orca with the U1 and a wood PLA profile. Ironing the top face gives a smoother plate. Leave the start and end G-code as they are.
3. **Export** the G-code, or the sliced 3MF.
4. **Picture.** Choose a photo, type a name or draw by hand. Photos with a clear face or shape work best. Fine detail is lost, because the hot tip is 1.3 mm wide.
5. **Add the sliced file.** The preview is drawn from the finished file, so it shows the strokes the printer will make.
6. **Download and print.** The printer makes the plate first. Then it swaps to head 4 once, burns the picture and swaps back.

## Match your own spool

Every wood filament burns differently.

1. Open **Test plate** and download the 80 by 32 mm plate. Slice it with the long side left to right.
2. Add the sliced file. The file you get back burns seven patches at seven speeds, and seven pairs of lines.
3. Print it. The brush part takes about 9 minutes.
4. Take a photo from straight above, in daylight, without flash.
5. Put the four pins on the corners. Choose **Use these shades**. New pictures now use your own wood.

If the patches look the same, that spool hardly changes colour. Use line art, or try another wood filament.

## From the command line

```bash
npm run heatbrush -- plate plaque 70 -o plate.stl
npm run heatbrush -- burn photo.jpg sliced.gcode -o ready.gcode --preview ready.png
npm run heatbrush -- check ready.gcode
npm run heatbrush -- test-plate sliced-test-plate.gcode -o test.gcode
```

`check` ends with an error code when a file is unsafe, so scripts can stop on it.

## When a file is refused

| Message | What to do |
|---|---|
| This is not a Snapmaker U1 file | Choose the U1 in Snapmaker Orca and slice again |
| This file prints objects one by one | Set the print sequence to "By layer" |
| This file already has a HeatBrush block | Use the file straight from the slicer |
| No end sequence found | Put the stock end G-code back in the printer settings |

## If something looks wrong

Press **Stop** on the printer. The print itself is already finished when brushing starts.

- **Smears or shine instead of brown:** the nozzle was not clean, or the filament has little wood.
- **Too dark:** raise the slowest speed, or lower the brush heat.
- **Too light:** set the slowest speed to 1 mm/s.
- **Marks at one side only:** the plate is not flat. Level the bed and iron the top face.
