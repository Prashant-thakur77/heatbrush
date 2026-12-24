# Guide

HeatBrush has not been tested on a real U1 yet. Read "Before the first burn", then start with a test plate.

## What you need

- A Snapmaker U1 and Snapmaker Orca.
- For burning: one spool of wood-filled PLA. Filament sold as "wood colour" with no wood in it will not darken.
- For shine: any PLA. Dark, plain colours should show it best.
- One empty head with a clean 0.4 mm nozzle, in position 4.

## Before the first burn

**Air.** For burning, the brush works at 300 °C, hotter than normal PLA printing, for up to an hour and a half. Shine stays at print heat. Hotter plastic gives off more fine particles and fumes. Open a window or run an extractor. Stay within sight of the printer, but do not sit beside it. Keep children and pets out.

**Heat.** Never touch head 4 while it is hot. Stay near the printer. If you see smoke or smell burning, cancel the print: the U1 lifts the head away and turns the heaters off. Cutting the power instead can leave the hot nozzle on the plate. Switch it off when the head is clear, or at once if the head does not move or you see a flame.

**Head 4 height.** This decides whether it works. The nozzle must just touch the wood. Too high leaves no mark, too low cuts a groove.

1. Unload the filament from head 4.
2. Heat head 4 to 300 °C, the same as the brush, and brush the nozzle with a brass brush until nothing comes off. Leave it hot for two more minutes. If a drop comes out, wipe it and wait again: plastic left inside will smear on the wood. The file also waits 20 seconds and wipes before it draws, but that only catches the last bit.
3. Let it cool. Then run **Multi-toolhead Offset Calibration** on the U1's screen, under Settings and Device Calibration. The exact menu depends on your firmware.
4. Make sure the print itself uses head 1, 2 or 3. If the U1's screen asks which head holds the filament, never pick head 4.

A nozzle grows by a few hundredths of a millimetre when it gets hotter. If the first burn leaves a groove on your calibrated head, raise the brush height a little. The test plate shows by how much.

**What can go wrong.** PLA softens long before it melts, and the brush is far hotter. It may turn shiny, sink a little, get rough, show small holes or curl at the edges. The nozzle can also pick up soft plastic and drag it. Nobody has printed this yet, so expect surprises on the first plate.

## Burn a picture

1. **Plate.** Download a plate from the app, or use your own model. The picture goes on the highest flat face.
2. **Slice.** Open the plate in Snapmaker Orca with the U1 and a wood PLA profile. Ironing the top face gives a smoother plate. Leave the start and end G-code as they are.
3. **Export** the G-code, or the sliced 3MF.
4. **Picture.** Choose a photo or an SVG drawing, type a name or draw by hand. Photos with a clear face or shape work best. Fine detail is lost, because the hot tip is 1.3 mm wide.
5. **Add the sliced file.** The preview is drawn from the finished file, so it shows the strokes the printer will make. Point at a spot or tap it, and you see which line of the file makes its shade, and why.
6. **Download and print.** The printer makes the plate first. Then it swaps to head 4 once, burns the picture and swaps back.

### While the brush is working

- **Do not press Pause.** The U1 will not continue with a head that has no filament. If you must stop, cancel the print. The plate is already finished by then, so you only lose the rest of the picture.
- **Leave the print speed at 100%.** A slower brush burns deeper. If the speed is changed by accident, the file puts it back within a minute.
- **To leave out one part,** cancel it on the screen before the U1 swaps to head 4. This works for parts that Snapmaker Orca lists as separate objects. HeatBrush's own sets of tags and coasters are one object: use "Split to objects" in Orca first if you want to be able to cancel one. Once brushing has started, cancelling a single part no longer stops the brush on it.
- **After a power cut, do not choose to continue.** The U1 would try to pick up printing with the empty head, close to the plate. Cancel, and start again with a new plate.
- **The time left** on the screen counts down the brushing, and the progress stays at 99%.
- **Detection for a wrapped print head** is off by default in firmware 2.2.0. If you turned it on, turn it off for this print. It watches for filament moving, and here none does.

**Short on time?** Press **Make it quicker**. The picture gets smaller and lighter and takes less than half an hour. Dark areas take the most time, so light pictures are quicker too.

### Come back later

Open **Save this for later** under step 3 and press **Save the project**. You get one file with the picture, the plate, every setting and your own shades. **Open a project** in the same place brings it all back, on this computer or another one, and gives the same print file again. Nothing is uploaded. Anyone who gets the file can see the picture in it.

If the project has its own shades, they are used until you go back to yours. They never replace what you saved.

### Without internet

On the site, open [Guide, Without internet](https://heatbrush.prashantthakur.dev/guide#offline) and press **Keep a copy on this device**. After that every page, the tool and the ready files open in that browser with no connection. The copy renews itself when you visit with internet. A browser may clear it when the device runs out of space.

### A QR code

Choose wood PLA, type a link or a short text under **Or a QR code** and press **Use it**. For Wi-Fi, type `WIFI:T:WPA;S:network name;P:password;;`.

- Keep each small square at least 1.6 mm wide. The tool starts at 1.8 mm and warns you when a code gets too small. A shorter link gives bigger squares.
- Keep the empty border around the code. Scanners need it.
- Point your phone at the preview first. If it opens there, print it.

## Shine: no wood needed

The empty head passes over your shape at print heat and smooths it. The shape should come out glossy, the rest of the top stays matt.

1. In the tool, choose **Any PLA** under "Which filament do you have?".
2. Pick a shape, type a name or use a black and white picture. Shine has no shades, so bold shapes work and photos do not.
3. Slice your plate with a PLA profile. Leave ironing **off**: an ironed top is already smooth, and the shape would not stand out.
4. Add the sliced file, download the result and print it.

Do the shine test once per filament. Open **Test plate**, scroll to the shine test, and print it. It burns nothing: it polishes 15 squares, five speeds across and three heights down. Tilt the plate under a lamp, press the square that shines most without a groove, and new shine files use that speed and height.

### Two pictures in one plate

Pick a first shape, then a second one under **Two pictures in one plate**. In the preview, move the pointer in front of the plate for the first picture and to its side for the second.

- Do the shine test first. If one direction does not shine, two will not either.
- Bold shapes that cover each other a lot work best. Where they overlap, the two share the space in stripes.
- To see it on a real plate, put it flat under one lamp and turn it a quarter.

## Several plates at once

Put several plates on the bed in Snapmaker Orca, slice them together and add the file. HeatBrush finds each plate.

- Type names with commas between them: `Maya, Leo, Zara`. Each plate gets one, from the back left to the front right.
- One picture goes on all of them.
- The U1 still swaps heads once, because the brush does the whole set in one go.

Leave the print sequence on "By layer". Plates in one set should be the same height, since the brush works on the highest flat face.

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
npm run heatbrush -- burn samples/dog.jpg tests/fixtures/plaque-70.gcode -o ready.gcode --preview ready.png   # works as it is
npm run heatbrush -- burn photo.jpg sliced.gcode -o ready.gcode                                             # with your own files
npm run heatbrush -- burn photo.jpg sliced.gcode -o quick.gcode --quick
npm run heatbrush -- check ready.gcode sliced.gcode
npm run heatbrush -- record ready.gcode sliced.gcode
npm run heatbrush -- send ready.gcode sliced.gcode --printer 192.168.1.20
npm run heatbrush -- test-plate sliced-test-plate.gcode -o test.gcode
npm run heatbrush -- shine star.png sliced.gcode -o shiny.gcode
npm run heatbrush -- shine heart.png sliced.gcode --second star.png -o two.gcode
npm run heatbrush -- qr "https://example.com" sliced-wood.gcode -o code.gcode
npm run heatbrush -- shine-test sliced-test-plate.gcode -o shine-test.gcode
npm run heatbrush -- plate tag 60 --count 6 -o tags.stl
npm run heatbrush -- burn maya.png leo.png zara.png sliced-tags.gcode -o tags.gcode
```

Give `check` the sliced file too, and it also confirms that no line from the slicer was changed. It ends with an error code when a file is unsafe, so scripts can stop on it.

`record` prints what was added to the file: the lines, the heat, the speeds, the result of the check and the file's checksum. Paste it next to a photo of the print. The tool has the same text under **What was added to your file**.

### Send a file to the printer

`send` checks the file again, then copies it into the printer's file list over your own network. A file that fails the check is not sent. It also asks the printer whether head 4 still holds filament, and stops if it does. It never starts a print, because someone has to look at head 4 first: the sensor sees filament, not plastic left in the nozzle.

1. Find the printer's address on its screen, in the network settings.
2. Run `npm run heatbrush -- send ready.gcode sliced.gcode --printer 192.168.1.20`, with your own address.
3. At the printer, check that head 4 is empty and clean. Then choose the file and print it.

If a file with that name is already there, it stops. Add `--replace` to overwrite it. If your printer asks for a key, put it in the `HEATBRUSH_KEY` environment variable.

This was tried with Snapmaker's own file service running in Docker, not with a real U1. The address may need to be allowed in the printer's settings. If it does not answer, copy the file with a USB stick.

### Inside Snapmaker Orca

With one line in the settings, Orca can add the picture to every export by itself. [Orca setup](ORCA.md) has the line for each system.

## When something goes wrong

Cancel the print first if the printer is moving. The plate itself is already finished when brushing starts. [Troubleshooting](TROUBLESHOOTING.md) has every message, what to do after a pause or a power cut, and what a bad result usually means.
