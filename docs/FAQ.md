# Questions

Short answers, with a link to the long ones. The [questions page](https://heatbrush.prashantthakur.dev/questions) of the site has more for first-time visitors.

## Before you try

**Has it been printed?** No. The files run through the U1's published firmware on a computer. [What was tried](COMPATIBILITY.md).

**Can I look at it without a printer?** Yes. Open [the tool](https://heatbrush.prashantthakur.dev/burn), pick a sample and download the file. No account, no install.

**Is it dangerous?** It is a nozzle at 300 °C on plastic that softens far below that. Stay with it and air the room. [What to do first](GUIDE.md#before-the-first-burn).

**Will it void my warranty?** We do not know. It uses the printer's own commands and stays inside the heat its firmware allows, but Snapmaker has not looked at it. Ask them if it matters to you.

**What do I need?** One empty head, a clean 0.4 mm nozzle, and either wood PLA or any PLA.

## How it works

**Why not print the picture in several colours?** You can, and for a photo it is faster. It needs a spool for each colour and leaves a little plastic in the prime tower. A burned photo needs one spool, and the plate stays one piece of wood PLA. For shapes on ordinary PLA, polishing should be the quicker way: 3 minutes for six tags, against 9 for a second colour. [Both ways, measured in the slicer](EVAL.md#9-what-does-a-picture-cost-next-to-printing-it-in-colours).

**Why not a laser?** A laser is finer and faster on wood. This uses a head the printer already has.

**Is shine the same as ironing?** Same idea, other place. A slicer irons a whole top face with a nozzle that still pushes a little filament. Shine passes only over your shape, with an empty one.

**Why head 4?** Any spare head could do it. Always the same one is easier to remember, and it leaves heads 1 to 3 free to print.

**Why does it take so long?** Dark needs heat, and heat needs time. Use a smaller or lighter picture, or [quick mode](GUIDE.md#burn-a-picture).

## Files

**Does it change my slicer's file?** It adds one block and touches no other line. [What is in it](FILE-FORMAT.md).

**Can Snapmaker Orca run it by itself?** With one line in the settings. [How](ORCA.md).

**Can it start the print too?** No, on purpose. Someone has to look at head 4 first. `send` copies the file and stops there.

**Can it send from the web page?** No. The U1 accepts files only from pages it knows, so this is a job for the command line.

**Does my photo go anywhere?** No. The page works inside your browser.

**Can I save my work?** Yes. The tool puts the picture, plate, settings and shades into [one file](GUIDE.md#come-back-later) on your device.

**Does it work without internet?** Yes, after you keep a copy. [How](GUIDE.md#without-internet).

**Can I add a 3MF I have not sliced?** No. HeatBrush needs the sliced file, because it reads the printed lines. Slice it in Snapmaker Orca first.

## Taking part

**I own a U1. What helps most?** One [test plate](TESTERS.md) and a photo, good or bad.

**Can I use someone else's shades?** Yes, under **Community shades** in the tool. The list is empty until the first plate is printed. [How to add yours](../profiles/README.md).

**May I use the code?** Yes, under the MIT licence, in your own projects too.
