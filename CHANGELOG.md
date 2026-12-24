# Changes

No version has been printed on a real U1 yet.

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
