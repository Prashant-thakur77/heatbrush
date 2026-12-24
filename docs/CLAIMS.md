# Every published number and where it comes from

`npm run evidence -- --firmware` writes the saved runs in `docs/evidence/`, `npm run slices -- --firmware` writes the one about other people's parts, `npm run uploads` the one about sending files, `npm run woods` the one about made-up woods, and `python3 science/outside.py` the one about physics and another lab. `npm test` fails if a value here differs from the saved run, or if the README, the evaluation or a page of the site uses a number that is not on this page.

| Claim | Value | Saved in |
|---|---|---|
| Pictures that come out closer to the wanted shades than with plain mapping | `8 of 8` | `pictures.betterOn` |
| Average drop in colour error | `22%` | `pictures.averageDrop` |
| Smallest drop | `11%` | `pictures.smallestDrop` |
| Largest drop | `33%` | `pictures.largestDrop` |
| Brush time for the portrait, minutes | `62.7` | `pictures.pictures.5.brushMinutes` |
| Width of the portrait, mm | `50.7` | `pictures.pictures.5.widthMm` |
| Portrait: error with plain mapping, Delta E | `3.38` | `pictures.pictures.5.plainError` |
| Portrait: error after correction, Delta E | `2.62` | `pictures.pictures.5.correctedError` |
| Quickest picture, minutes | `26.6` | `pictures.pictures.7.brushMinutes` |
| Slowest picture, minutes | `90.2` | `pictures.pictures.1.brushMinutes` |
| Quick mode: quickest picture, minutes | `6.6` | `pictures.quickMinutes.shortest` |
| Quick mode: slowest picture, minutes | `23` | `pictures.quickMinutes.longest` |
| Good files the safety check passes | `8 of 8` | `safety.goodFilesPassed` |
| Broken files the safety check refuses | `42 of 42` | `safety.brokenFilesRefused` |
| Brush moves found in the firmware's motor steps | `16728` | `firmware.runs.0.brush.contactMoves` |
| Brush path in the motor steps, mm | `7670` | `firmware.runs.0.brush.lengthMm` |
| Largest distance between the planned path and the motor steps, mm | `0.011` | `firmware.runs.0.brush.largestPathErrorMm` |
| Steps sent to the brush head's filament motor | `0` | `firmware.runs.0.brush.brushHeadFilamentSteps` |
| Lowest nozzle height while brushing, mm | `3.05` | `firmware.runs.0.brush.lowestHeightMm` |
| Strokes made in the order they are written | `true` | `firmware.runs.0.brush.inOrder` |
| Time the brush touches the plate in the motor steps, seconds | `3775.2` | `firmware.runs.0.brush.secondsInContact` |
| The same time as the file asks for, seconds | `3759.7` | `firmware.runs.0.brush.secondsWritten` |
| Longest time the brush spends on one spot, seconds | `2.5` | `firmware.runs.0.brush.longestStaySeconds` |
| Print speed set to half before brushing: seconds on the plate | `3775.2` | `firmware.people.half-speed.brush.secondsInContact` |
| Print speed set to half in the middle of brushing: seconds on the plate | `3832.3` | `firmware.people.half-speed-midway.brush.secondsInContact` |
| Control, speed never put back: seconds on the plate | `7528.8` | `firmware.people.half-speed-not-put-back.brush.secondsInContact` |
| Control, speed never put back: accepted by the check | `false` | `firmware.people.half-speed-not-put-back.accepted` |
| Three tags on one bed: brush moves | `1928` | `firmware.people.three-tags.brush.contactMoves` |
| One of the three cancelled before brushing: brush moves | `1153` | `firmware.people.one-tag-cancelled.brush.contactMoves` |
| All three cancelled before brushing: brush moves | `0` | `firmware.people.all-tags-cancelled.brush.contactMoves` |
| All three cancelled: lowest nozzle height, mm (their top face is at 2.05) | `7.05` | `firmware.people.all-tags-cancelled.brush.lowestHeightMm` |
| Parts and slicer settings handled as expected, Snapmaker Orca 2.4.3 | `50 of 50` | `slices.runs.2~4~3.asExpected` |
| The same, Snapmaker Orca 2.4.2 | `50 of 50` | `slices.runs.2~4~2.asExpected` |
| Parts it brushes, Orca 2.4.3 | `42` | `slices.runs.2~4~3.accepted` |
| Parts it turns down with a reason, Orca 2.4.3 | `8` | `slices.runs.2~4~3.refusedWithAReason` |
| Files from those parts the firmware accepts | `84 of 84` | `slices.runs.2~4~3.firmware.accepted` |
| Largest path distance in those files, mm | `0.033` | `slices.runs.2~4~3.firmware.largestPathErrorMm` |
| Same file on firmware 2.1.0: brush moves | `16728` | `firmware.runs.1.brush.contactMoves` |
| Test plate: largest path distance, mm | `0.027` | `firmware.runs.2.brush.largestPathErrorMm` |
| Quick portrait: brush moves in the motor steps | `5952` | `firmware.runs.3.brush.contactMoves` |
| Ready files that pass the safety check | `9 of 9` | `ready.passed` |
| Broken shine files the safety check refuses | `42 of 42` | `ready.brokenShineFilesRefused` |
| Shine: brush speed, mm/s | `20` | `ready.shine.speed` |
| Shine: space between rows, mm | `0.2` | `ready.shine.rowsMm` |
| Shine test: brush heat, °C | `220` | `ready.files.shine-test.temp` |
| Shine test: print time from the slicer, minutes | `8` | `ready.files.shine-test.printMinutes` |
| Shine test: brush time, minutes | `4` | `ready.files.shine-test.brushMinutes` |
| Six shiny gift tags: brush time, minutes | `4` | `ready.files.shine-tags.brushMinutes` |
| Six shiny gift tags: swaps to the brush head | `1` | `ready.files.shine-tags.headSwapsToTheBrush` |
| Six wooden gift tags: brush time, minutes | `24` | `ready.files.wood-tags.brushMinutes` |
| Four coasters: brush time, minutes | `89` | `ready.files.wood-coasters.brushMinutes` |
| Four coasters: brush moves in the motor steps | `37288` | `firmware.runs.10.brush.contactMoves` |
| Four coasters: largest path distance, mm | `0.031` | `firmware.runs.10.brush.largestPathErrorMm` |
| Shine test accepted by the firmware | `true` | `firmware.runs.6.accepted` |
| Steps sent to the brush head's filament motor in the shine test | `0` | `firmware.runs.6.brush.brushHeadFilamentSteps` |
| Two in one: brush time, minutes | `8` | `ready.files.shine-two.brushMinutes` |
| Two in one: brush moves in the motor steps | `3921` | `firmware.runs.11.brush.contactMoves` |
| Two in one: largest path distance, mm | `0.033` | `firmware.runs.11.brush.largestPathErrorMm` |
| QR code: brush time, minutes | `40` | `ready.files.wood-qr.brushMinutes` |
| QR code: brush moves in the motor steps | `4386` | `firmware.runs.12.brush.contactMoves` |
| QR code: largest path distance, mm | `0.011` | `firmware.runs.12.brush.largestPathErrorMm` |
| QR codes a scanner program read back from the planned shades | `20 of 20` | `ready.qr.readBack` |
| QR code: smallest square tried, mm | `1.2` | `ready.qr.smallestSquareMm` |
| QR code: smallest square advised, mm | `1.6` | `ready.qr.advisedSquareMm` |
| Ready files that arrive unchanged when sent to Snapmaker's file service in Docker | `9 of 9` | `uploads.arrivedUnchanged` |
| Broken files `send` holds back | `42 of 42` | `uploads.brokenFilesRefused` |
| Broken files that reached the service | `0` | `uploads.brokenFilesThatArrived` |
| Prints started by sending | `0` | `uploads.printsStarted` |
| Photo reader: drawn photos tried | `14` | `reader.photos` |
| Photo reader: patches read | `98` | `reader.patches` |
| Photo reader: average error, Delta E | `0.7` | `reader.averageError` |
| Photo reader: largest error, Delta E | `7.3` | `reader.largestError` |
| Photo reader: largest error, straight and even daylight | `2.3` | `reader.byPhoto.straight.largest` |
| Photo reader: largest error, tilted | `2.3` | `reader.byPhoto.tilted.largest` |
| Photo reader: largest error, one side 25% darker | `1.8` | `reader.byPhoto.uneven.largest` |
| Photo reader: largest error, dim room | `3.6` | `reader.byPhoto.dim.largest` |
| Photo reader: largest error, warm lamp | `7.3` | `reader.byPhoto.warm.largest` |
| Photo reader: largest error, blue shade | `1.8` | `reader.byPhoto.blue.largest` |
| Photo reader: largest error, tilted, dim, warm and uneven | `2.5` | `reader.byPhoto.everything.largest` |
| Made-up woods tried, with other physics than the planner uses | `100` | `woods.woods` |
| Made-up woods where one test plate brought the picture closer to the preview | `99 of 100` | `woods.better` |
| Made-up woods: typical miss with the published shades, Delta E | `9.1` | `woods.errorWithPublishedShades` |
| Made-up woods: typical miss after one test plate, Delta E | `2.1` | `woods.errorAfterOneTestPlate` |
| Made-up woods: worst miss with the published shades, Delta E | `25` | `woods.worstWithPublishedShades` |
| Made-up woods: worst miss after one test plate, Delta E | `6.7` | `woods.worstAfterOneTestPlate` |
| The made-up wood that a test plate did not help: miss before, Delta E | `4.3` | `woods.list.93.before.error` |
| The same wood after its test plate, Delta E | `4.9` | `woods.list.93.after.error` |
| Heat rate at 300 °C compared with 340 °C | `0.39` | `model.heatRateAt300ComparedWith340` |
| Heat gain from overlapping rows | `2.55` | `model.overlapGain` |
| Both together | `0.99` | `model.together` |
| Heat flow against the lab's wood curve: miss, Delta E | `1.5` | `outside.wood.miss` |
| The same with contact time alone | `4.7` | `outside.wood.missWithContactTimeOnly` |
| Heat flow against the lab's cork curve, which the tool does not use | `0.5` | `outside.cork.miss` |
| The same with contact time alone | `2.2` | `outside.cork.missWithContactTimeOnly` |
| Heat gain from overlapping rows by heat flow: lowest | `2.31` | `outside.overlapGain.lowest` |
| Heat gain from overlapping rows by heat flow: highest | `2.5` | `outside.overlapGain.highest` |
| How deep the plastic goes over 150 °C at 1 mm/s, mm | `0.42` | `outside.reachAt1mmPerS.downMm` |
| How far past the edge of the tip, mm | `0.1` | `outside.reachAt1mmPerS.sidewaysMm` |
| Another lab's wood PLA: how much shade depends on temperature, kJ/mol | `89.5` | `outside.energyKJPerMol.otherLab` |
| Lowest value that fits its spread | `65` | `outside.energyKJPerMol.lowest` |
| Highest value that fits its spread | `133` | `outside.energyKJPerMol.highest` |
| The value the planner uses | `69.3` | `outside.energyKJPerMol.planner` |
| Third lab, four mixes of olive wood PLA: comparisons of slow against fast | `24` | `outside.thirdLab.pairs` |
| Slow came out darker in | `24` | `outside.thirdLab.slowIsDarker` |
| Dependence on temperature that fits all its points best, kJ/mol | `52` | `outside.thirdLab.energyKJPerMol.best` |
| Lowest value that fits about as well | `33` | `outside.thirdLab.energyKJPerMol.lowest` |
| Highest value that fits about as well | `78` | `outside.thirdLab.energyKJPerMol.highest` |
| Miss of the best fit, lightness | `0.93` | `outside.thirdLab.energyKJPerMol.miss` |
| Miss with the planner's value | `0.95` | `outside.thirdLab.missOfPlanner` |
| Spread of the points themselves | `2.08` | `outside.thirdLab.spread` |
| The mix with the least wood, lowest value on its own | `81` | `outside.thirdLab.eachMix.wood5.lowest` |
| The two middle mixes, highest value on their own | `44` | `outside.thirdLab.eachMix.wood10.highest` |
| | `68` | `outside.thirdLab.eachMix.wood15.highest` |
| The mix with the most wood, lowest value on its own | `24` | `outside.thirdLab.eachMix.wood20.lowest` |
| The mix with the most wood, highest value on its own | `134` | `outside.thirdLab.eachMix.wood20.highest` |
| Colour change at 1 mm/s if your wood behaves like theirs, Delta E | `47.7` | `outside.deltaE.1 mm/s.otherLab` |
| At 1.5 mm/s | `28.2` | `outside.deltaE.1~5 mm/s.otherLab` |
| At 5 mm/s | `4.2` | `outside.deltaE.5 mm/s.otherLab` |
| Predicted colour change at 1 mm/s, Delta E | `63.1` | `model.predictedDeltaE.1 mm/s` |
| Predicted colour change at 1.5 mm/s, Delta E | `41` | `model.predictedDeltaE.1~5 mm/s` |
| Predicted colour change at 5 mm/s, Delta E | `6.6` | `model.predictedDeltaE.5 mm/s` |
| If heat from neighbouring rows does not add up: change at 1 mm/s | `19.1` | `model.ifHeatFromRowsDoesNotAddUp.1 mm/s` |
| If heat from neighbouring rows does not add up: change at 1.5 mm/s | `10` | `model.ifHeatFromRowsDoesNotAddUp.1~5 mm/s` |
| If the hot tip is 1 mm wide: change at 1 mm/s | `48.5` | `model.ifTheHotTipIs1mmWide.1 mm/s` |
| If the hot tip is 1 mm wide: change at 1.5 mm/s | `28.8` | `model.ifTheHotTipIs1mmWide.1~5 mm/s` |
| Darkest colour in the published photos, Delta E | `45.2` | `model.darkestPublishedColourDeltaE` |
| Test plate brush time, minutes | `9.7` | `model.testPlateBrushMinutes` |
| Range check at 195 °C: predicted | `0` | `model.fit.rangeCheck.195.predicted` |
| Range check at 195 °C: reported | `9.97` | `model.fit.rangeCheck.195.reported` |
| Range check at 250 °C: predicted | `22` | `model.fit.rangeCheck.250.predicted` |
| Range check at 250 °C: reported | `24.42` | `model.fit.rangeCheck.250.reported` |
| Range check at 300 °C: predicted | `42` | `model.fit.rangeCheck.300.predicted` |
| Range check at 300 °C: reported | `47.72` | `model.fit.rangeCheck.300.reported` |
| Lamp test for any printer: shortest print, by the slicer | `15m 9s` | `any-printer.printers.0.time` |
| Lamp test: longest print, by the slicer, about 21 minutes | `20m 45s` | `any-printer.printers.3.time` |
| Lamp test: plastic in the first heart on the fifth printer, mm | `0` | `any-printer.printers.4.hearts.0.plasticMm` |
| Brown test for any printer: shortest print, by the slicer, about 38 minutes | `38m 29s` | `any-printer.brown.0.time` |
| Brown test: longest print, by the slicer, about 44 minutes | `43m 45s` | `any-printer.brown.3.time` |
| Brown test: nozzle heat we suggest, °C (a setting, not a result) | `240` | `any-printer.brownTemp` |
| Rehearsal: gap between the cold nozzle and the plate, mm | `5` | `rehearsal.gapMm` |
| Rehearsal: seconds to draw the heart | `23` | `rehearsal.drawingSeconds` |
| Rehearsal: whole file in the firmware simulator, minutes | `9` | `rehearsal.wholeFileMinutes` |
| Rehearsal: filament steps of head 4 | `0` | `rehearsal.firmware.2~2~0.brush.brushHeadFilamentSteps` |
| Night plate, all four heads: printing time by the slicer, about 17 minutes | `17m 19s` | `four-heads.printTime` |
| Night plate: brush time, minutes, rounded up | `1` | `four-heads.polishMinutes` |
| Night plate: head changes while it prints | `6` | `four-heads.headChangesWhilePrinting` |
| Night plate: filament steps of head 4 in the simulator | `0` | `four-heads.firmware.filamentMotorSteps.head 4` |
| Night plate: prime tower, grams | `1.37` | `four-heads.primeTowerGrams` |
| A star, second colour: extra minutes | `4` | `cost.rows.0.inColours.layers.3.moreMinutes` |
| A star, second colour: extra grams | `0.93` | `cost.rows.0.inColours.layers.3.moreGrams` |
| A star, shine: extra minutes | `2` | `cost.rows.0.withHeatBrush.moreMinutes` |
| Six tags, second colour: extra minutes | `9` | `cost.rows.1.inColours.layers.3.moreMinutes` |
| Six tags, second colour in one layer only: extra minutes | `5` | `cost.rows.1.inColours.layers.1.moreMinutes` |
| Six tags, second colour: extra grams | `0.92` | `cost.rows.1.inColours.layers.3.moreGrams` |
| Six tags, second colour: prime tower, grams | `0.9` | `cost.rows.1.inColours.layers.3.towerGrams` |
| Six tags, shine: extra minutes | `3` | `cost.rows.1.withHeatBrush.moreMinutes` |
| Photo in four colours: extra minutes | `14` | `cost.rows.2.inColours.layers.3.moreMinutes` |
| Photo in four colours: extra grams | `1.97` | `cost.rows.2.inColours.layers.3.moreGrams` |
| Photo in four colours: head changes | `9` | `cost.rows.2.inColours.layers.3.headChanges` |
| Photo, burned: extra minutes | `48` | `cost.rows.2.withHeatBrush.moreMinutes` |
| Quick photo in four colours: extra minutes | `10` | `cost.rows.3.inColours.layers.3.moreMinutes` |
| Quick photo in four colours: extra grams | `1.95` | `cost.rows.3.inColours.layers.3.moreGrams` |
| Quick photo, burned: extra minutes | `12` | `cost.rows.3.withHeatBrush.moreMinutes` |
| A star, second colour: head changes | `3` | `cost.rows.0.inColours.layers.3.headChanges` |

## Settings and machine facts

These are inputs, not results: 300 °C is the highest temperature a U1 head allows and 271 mm and 335 mm are its travel (Snapmaker's `lava/printer.cfg`). The same file lets a reading go 10 °C over that, so 310 °C stops the printer. The limits in the [roadmap](ROADMAP.md), such as a reading of at most 305 °C or shared shades by day 30, are plans, not results. Rows are 0.4 mm apart, the nozzle is taken to touch a circle 1.3 mm wide, which is the value from the lab study and has not been measured on a U1, and brush speeds run from 1.5 to 40 mm/s. The slowest speed allowed is 1 mm/s. Files are checked at brush temperatures of 200 °C and above, and one of the broken test files heats a head to 350 °C. Firmware versions tested: 2.1.0 and 2.2.0. Slicer versions tested: Snapmaker Orca 2.4.2 and 2.4.3. The firmware check fails a file whose brush stays on the plate more than 1.3 times as long as written, or more than 9 seconds inside one circle of 1.3 mm. The safety check allows 8 seconds. Node 22 or newer runs it. The firmware image takes about 3 minutes and 1 GB of memory. A tested plate is 70 mm wide and the test plate is 80 by 32 mm. The brush height can move by up to 0.1 mm. The file resets the print speed to 100% before each run and every minute. The lab data covers 195 to 340 °C and comes from two studies published in 2024: [Speed-Modulated Ironing](https://doi.org/10.1145/3654777.3676456) for reheating at 340 °C, its darkest colour change and the 1.3 mm contact width, and [3D printed pyrography](https://doi.org/10.1016/j.addma.2024.104064) for the colours from 195 to 300 °C and the range checks. The other wood PLA holds 40% cedar. The third lab printed 48 plates at 20 and 200 mm/s and published them in 2026 (pages 163 to 180 of its journal). Its lightness values come from Yang, Polymers 10 (9), 976, 2018, and Yang and Yeh, Polymers 12 (6), 1334, 2020, both CC BY 4.0. A study of ironing without filament (Materials, 2025, doi 10.3390/ma18225248) measured 1.09 µm of roughness at 198 °C, 20 mm/s and rows 0.1 mm apart. A study of particles (Indoor Air, 2020, doi 10.1111/ina.12624) covers four filaments from 185 to 290 °C and reports 100 to 10,000 times more at the hottest. Shine works between 200 and 260 °C and at 10 to 45 mm/s, with 15 squares on its test plate. A new QR code gets 1.8 mm for each square. Where two shiny pictures overlap, the first gets stripes 2 mm wide and the second 1.2 mm. The shine test takes about 12 minutes in all. More limits, all from the code and compared with it by a test: row spacing from 0.3 to 0.8 mm, a bare edge of at least 0.5 mm, brush speeds up to 60 mm/s, shine from 5 to 60 mm/s with rows from 0.1 to 0.4 mm, prints up to 262 mm tall, at least 0.8 mm of solid plastic under the face, 5 mm of lift for a head change and 0.8 mm between strokes, blank stretches of 6 mm or more skipped with the nozzle up, acceleration of 1000 mm/s² for the brush and 500 to 5000 mm/s² allowed, travel at 10 mm/s or more, strokes no more than 0.15 mm above the face and 0.4 mm from its edge. The screen stays at 99% while brushing. The slicing cases cover layers from 0.08 to 0.28 mm and nozzles of 0.2, 0.4, 0.6 and 0.8 mm. A useful step for the brush height is 0.05 mm. The limits on the [roadmap](ROADMAP.md) are targets for the first real week and not results: 7 days, 40, 10 and 5 Delta E, and 10% of the brush time. The made-up woods have a nozzle mark 0.9 to 1.5 mm wide, later rows that count for 40% to 100% and one side that gets up to 15% less heat. The site rounds the test plate's brush time to about 10 minutes and runs the speed dial on the home page 60 times faster than the printer.
