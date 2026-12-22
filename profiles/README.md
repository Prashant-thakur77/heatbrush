# Filament profiles

Each file holds the shades one wood filament gave on a real test plate, saved from the **Test plate** page.

There are none yet. The first one will come from the first printed plate. Files made from practice photos or predictions do not belong here.

Set `trim` to 0 before you share a file: the brush height belongs to your printer. The app ignores it in shared files.

Name a file `brand-name.json` and add a photo of the plate next to it as `brand-name.jpg`.

Use one from the command line:

```bash
npm run heatbrush -- burn photo.jpg sliced.gcode -o ready.gcode --profile profiles/brand-name.json
```
