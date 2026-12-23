# Shared shades

Each file holds the shades one wood filament gave on a real test plate, saved from the **Test plate** page. The tool offers them under **Community shades**, so the next person with that spool can start from your browns.

**The list is empty.** The first file will come from the first printed plate. Files made from practice photos or predictions do not belong here, and the check turns them down.

## Add yours

1. Print the wood test plate and take a photo, as the [test page](../docs/TESTERS.md#wood-pla-the-burn-test) explains.
2. In the app, open **Test plate**, read the photo and press **Save as a file**.
3. Name the file `brand-name.json` and the photo `brand-name.jpg`, in small letters. Put both in this folder.
4. Set `trim` to 0. The brush height belongs to your printer.
5. Add where it comes from:

   ```json
   "about": {
     "brand": "Who makes it",
     "product": "The name on the spool",
     "colour": "The colour on the spool",
     "firmware": "2.2.0",
     "printed": "2026-12-31",
     "photo": "brand-name.jpg"
   }
   ```

   You can add `by` with a name to show, and `notes`.
6. Add a line to [index.json](index.json) with `file`, `name`, `brand`, `product`, `colour` and `temp`.
7. Check it: `npm run heatbrush -- profile check profiles/brand-name.json --shared`

Not comfortable with files? Attach the photo and the saved file to an issue instead.

## What the check looks at

[schema.json](schema.json) describes the format, and most code editors can use it while you type. On top of that the check asks:

- Does each colour fit the colour change written next to it?
- Is there any change at all from the slowest to the fastest patch?
- Does it say which filament, which firmware, which day, and is the photo there?
- Is it a real plate? Shades that match our own prediction on every patch are refused, because no print does that.

## Use one from the command line

```bash
npm run heatbrush -- burn photo.jpg sliced.gcode -o ready.gcode --profile profiles/brand-name.json
```
