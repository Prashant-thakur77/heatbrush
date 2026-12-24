# When something goes wrong

If the printer is moving and something looks wrong, **cancel the print first** and read later. The plate itself is already finished when brushing starts, so you only lose the picture. If you see smoke or smell burning, cancel the print: the U1 lifts the head away and turns the heaters off. Cutting the power instead can leave the hot nozzle on the plate. Switch it off when the head is clear, or at once if the head does not move or you see a flame.

Everything about real plastic on this page is expected and not seen, because nobody has printed a plate yet.

## The file is refused

| Message | Cause | Fix |
|---|---|---|
| This is not a Snapmaker U1 file | It was sliced for another printer | Choose the U1 in Snapmaker Orca and slice again |
| This file prints objects one by one | The head could hit a finished part | Set the print sequence to "By layer" |
| This file already has a HeatBrush block | It has been through HeatBrush before | Use the file straight from the slicer |
| No end sequence found, or the end does not look like a stock U1 file | The end G-code in the printer settings was changed | Put the stock end G-code back |
| This print already uses head 4 | A filament is set to head 4 | Move it to head 1, 2 or 3 and slice again |
| The highest face is too small or too narrow | A rim, a knob or a slope is the highest point, or the face is under 10 x 10 mm | Lay another side up, or cut the raised part off |
| This print is taller than 262 mm | No room to lift the head | Print it lower or lying down |
| This 3MF is not sliced yet | It is a model or a saved Orca project | Open it in Snapmaker Orca, choose the U1, press **Slice plate**, then **Export plate sliced file**. HeatBrush does not slice |
| This 3MF holds more than one plate | Only one can be brushed at a time | Export one plate |
| The test needs the 80 x 32 mm test plate | Another plate was used, or it was turned | Use the test plate, the long side left to right |
| Nothing to burn, or nothing to polish | The picture is blank or lies beside the plate | Move it onto the plate, or raise the contrast |

A safety check that fails after planning is a fault in HeatBrush, not in your file. Nothing is saved then. Please [report it](https://github.com/Prashant-thakur77/heatbrush/issues/new?template=problem.yml) with the sliced file.

## A note appears, but the file is made

| Note | What it means | What to do |
|---|---|---|
| Only so much solid plastic under the top face | The hot brush could sink in | Set at least 0.8 mm of top shell |
| Set up for other nozzles | Shades and line widths would be off | Put a 0.4 mm nozzle in head 4 |
| Not a wood filament | It will not burn dark | Use wood PLA, or choose shine |
| The top is ironed | Shine will hardly stand out | Turn ironing off |
| A part is lower than the highest face | That part stays plain | Print parts of different heights separately |

## Someone touched the screen, or the power went out

| What happened | What the U1 does | What to do |
|---|---|---|
| **Pause** while the brush works | It stops, and will not continue with a head that has no filament | Cancel. The nozzle may leave a dark spot where it stood |
| **Cancel** the whole print | It lifts and parks | Let head 4 cool down before you touch anything |
| It stops at the swap and says that head 4 could not be picked up | It pauses | Cancel. The plate is finished, and nobody has tried whether it can go on from there without filament |
| Cancel one part before brushing | That part is left alone | Nothing |
| Cancel one part during brushing | The brush still does that part | Cancel the whole print if it matters |
| Print speed changed | The file puts it back to 100% within a minute | Nothing. A stripe may be a little darker |
| Power cut before brushing | It offers to continue | The brush step should still come at the end, but nobody has tried it. Check that head 4 is empty, and stay with it |
| Power cut while brushing | It offers to continue, and would pick up printing with the empty head close to the plate | Say no. Cancel, and start again with a new plate |

The pause, pick-up and power-cut rows were read from the firmware's source. Speed changes and cancelled parts were [run through it](EVAL.md#what-if-someone-touches-the-screen).

## The result looks wrong

| What you see | Likely cause | Fix |
|---|---|---|
| No mark at all | Head 4 is too high | Lower the brush height by 0.05 mm, or calibrate the heads again |
| A groove | Head 4 is too low | Raise the brush height by 0.05 mm |
| Smears, or shine instead of brown | The nozzle was not clean, or the filament has little wood in it | Brush the nozzle clean while hot, then try the test plate |
| A mark on one side only | The plate is not flat | Level the bed. Iron the top face for burning |
| Too dark | Your wood burns faster than the model | Raise the slowest speed, or use [your own shades](GUIDE.md#match-your-own-spool) |
| Too light | Your wood burns slower | Set the slowest speed to 1 mm/s, or use your own shades |
| All patches of the test plate look the same | That spool hardly changes colour | Use line art, or another wood filament |
| Small holes or a rough face | Too much heat for too long | Raise the slowest speed. Tell us, this one matters |
| Shine does not show | The top was ironed, the filament is glossy already, or the speed is wrong | Turn ironing off, then run the shine test |
| Edges curl | The heat bends the plate | Leave it on the bed until it is cold. Use a thicker plate |

## Sending to the printer

| Message | Fix |
|---|---|
| No answer | Check that both are on the same network, and the address on the U1's screen. Some routers keep devices apart |
| It wants a key | Put it in the `HEATBRUSH_KEY` environment variable |
| Something answers, but it is not a printer's file service | The address belongs to another device, or the printer uses another port. Add it, like `192.168.1.20:80` |
| The printer already has a file with this name | Rename yours, or add `--replace` |

You can always copy the file with a USB stick instead.

## A saved project

| Message | Cause | Fix |
|---|---|---|
| This is not a HeatBrush project | Another kind of file was chosen | Choose the one that ends in `.heatbrush` |
| This project file is damaged or was changed | A copy or a download stopped halfway, or someone edited it | Use another copy |
| It was saved by a newer HeatBrush | The page is an old one | Reload the page with internet |
| This project cannot be opened, with a reason | Something in it does not make sense | Set the plate up again, and [tell us](https://github.com/Prashant-thakur77/heatbrush/issues/new?template=problem.yml) if you did not change the file |

Your picture and plate stay as they are when a project is refused.

## The app

| What you see | Fix |
|---|---|
| The picture could not be opened | Save it as PNG, JPEG, WebP or SVG. Photos in HEIC have to be exported first. The command line reads PNG and JPEG only |
| A part of the page did not load | Reload. The tool needs a current browser |
| The page does not open without internet | Keep a copy first, under [Without internet](https://heatbrush.prashantthakur.dev/guide#offline). If you did, the browser may have cleared it |
| The preview takes long | Large plates at full darkness take the most time. Make the picture smaller |
