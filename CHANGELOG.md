# Changes

No version has been printed on a real U1 yet.

## Unreleased

- The heat model is tested against a third lab's wood PLA. Slow came out darker than fast in 24 of 24 comparisons. How much colour is lost at 300 °C still depends on the wood: their four mixes disagree.

## 0.15.0

24 December 2026

**New**

- Head 4 waits 20 seconds at the wipe station once it is hot, and is wiped after that. What is left in an empty nozzle drips there and not on the picture.
- `heatbrush send` asks the U1 whether head 4 still holds filament, and sends nothing if it does.
- **Worst case** under the preview shows how pale a picture gets if the heat of overlapping rows does not add up.
- Test results can go into the forum thread: one photo and the name of the filament. The GitHub form is still there for more.
- The plan for the first week with a U1 goes from cold to hot, and says what gets posted by which day.
- What the firmware's source says about head 4 at the start of a print: it is not loaded, it raises no filament alarm, and it is not tried before the plate is done.

**Fixed**

- What to do about smoke. The guide said to switch the printer off, which can leave a hot nozzle on the plate. Cancelling lifts the head and turns the heaters off, so that comes first.
- The shine test looks the same when it is turned around. The steps, the card and the form now ask for a mark on one corner.
- The commands in the README use files that are in the folder, so they work as they are.
- The page for U1 owners showed the wood plate next to the shine test. It shows the right one now.
- The guide asked for an empty room and for someone to stay near the printer. Now it says: within sight, not right beside it.
- On phones the home page is shorter.
- The home and proof pages said strokes where the number counts moves.

## 0.14.0

24 December 2026

**New**

- SVG drawings, the kind that laser and pen programs save. They are cut to the drawing, and lines too thin for the nozzle are widened until it can follow them.
- What a picture costs: the same picture as coloured plastic and as a brush step, both sliced with the stock settings. For shapes, polishing is the shorter job. For photos, colours are faster and need four spools.

**Fixed**

- The plate for all four heads now carries the prime tower of the stock settings, like a file you slice yourself. A test keeps head 4 away from it.
- The questions page said that a picture in colours needs a head change on most layers. It needs 3 to 9 in all.

## 0.13.0

24 December 2026

**New**

- Ask any spot. Point at the preview, tap it or use the arrow keys, and it shows the line of the print file that makes that shade, its speed, how much heat comes from the rows beside it, and where that lies on the lab's curve.
- A print record: what was added to your file, on which lines, how hot and how fast, with the file's checksum. Copy it from the tool, or run `heatbrush record`. Pasted next to a photo, it shows which file made the print.
- The arrow keys move the lamp over a shiny plate.

**Fixed**

- A quick tap with a stamp left a pale mark that the print file button then ignored. A tap now burns dark enough to use.

## 0.12.0

24 December 2026

**New**

- Two small plates for almost any 3D printer, so the main idea can be tried without a U1. The lamp test asks if a pass with no plastic polishes PLA. The brown test asks if a slow pass with no plastic darkens wood PLA.
- A rehearsal for the U1: the whole brush step with head 4 cold and 5 mm above the print. Nothing to empty, clean or calibrate.
- A plate that uses all four heads: three print a night scene, the empty fourth polishes a moon and stars into it.

**Better**

- The welcome picture shows its flat version again when a browser cannot draw in 3D.
- Corrected: a colour picture made of layers does not need a head change on every layer, and particles from hot PLA have been measured in rooms.

**Checked**

- 100 made-up woods, with other physics than the planner uses, went through the whole first day: burn a picture, burn the test plate, read its photo, burn the picture again. The typical miss against the preview fell from 9.1 to 2.1 Delta E, and one plate helped on 99 of 100.
- The heat model was held against things it was not made from: a heat-flow calculation and another lab's wood PLA. That wood came out paler than the preview.
- Every page and the whole tool now run in Firefox and in the engine inside Safari on every push. The command line tool runs on Windows and macOS.

## 0.11.0

24 December 2026

**New**

- Save your work as one file and open it again later: picture, plate, settings and your own shades. The reopened project gives the same print file, byte for byte. Broken or strange files are refused, and nothing is uploaded.
- Keep the whole site in your browser, so every page, the tool and the ready files work without internet.

**Better**

- A 3MF that was not sliced is refused with the steps to slice it in Snapmaker Orca.
- A sample that loads slowly no longer replaces a picture or a plate you chose after it.

**Checked**

- A test takes the server and the network away, opens every page and makes a print file that passes the safety check.

## 0.10.0

23 December 2026

**New**

- `heatbrush send` checks a finished file and copies it to the printer over your own network. It refuses anything that fails and never starts a print. Tried with Snapmaker's published file service in Docker, not with a real U1.
- Setup for Snapmaker Orca, so every export can come out with the picture in it. The lines are tested the way Orca calls them, but not inside its window.
- Shades that other owners measured can be picked in the tool and shared as a file. `heatbrush profile check` says what is missing. The list is empty.
- The command line tool is one file, `heatbrush.js`, that runs with Node and nothing else.
- A card to print and keep next to the printer, with a checklist and both test plates at their real size.
- A protocol and a table for test prints. The table is empty.

**Checked**

- The photo reader was tried on 14 drawn photos of test plates, tilted, dim and in coloured light. The average miss is 0.7 Delta E, the largest 7.3 under a warm lamp.
- A test compares every setting and limit in the docs with the code, and follows every link between the pages.
- The nine ready files go through Snapmaker's firmware source once a week.

**Docs**

- New pages on compatibility, limits, troubleshooting, settings, the file format, how the code fits together, and a plan for the first week with a U1.

## 0.9.0

22 December 2026

- Burn photos, names and QR codes into the top of a wood PLA plate with an empty head, after one head swap.
- Shine: polish shapes into any PLA, including two pictures in one plate.
- Sets of plates, each with its own picture, still with one head swap.
- Test plates for wood and for shine, and a photo reader that turns yours into your own shades.
- A safety check with 15 rules on every file, and a firmware check that runs files through Snapmaker's published source.
- Nine ready print files.
