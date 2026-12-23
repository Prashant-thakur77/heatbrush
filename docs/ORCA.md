# Run it from Snapmaker Orca

Snapmaker Orca can call another program each time it saves G-code. With one line in the print settings, every export comes out with the picture already in it.

**Tried:** the lines below, called the way Orca's published source calls them, on Linux. **Not tried:** inside Orca's own window, and on Windows or macOS. If you do, please [say how it went](https://github.com/Prashant-thakur77/heatbrush/issues/new?template=problem.yml).

## Set it up

1. Install [Node](https://nodejs.org) 22 or newer.
2. Download `heatbrush.js` from the [latest release](https://github.com/Prashant-thakur77/heatbrush/releases/latest) and put it in a folder of its own. It is one file and needs nothing else.
3. In Snapmaker Orca, switch the settings to **Advanced**, open the process settings, then **Others**, and find **Post-processing Scripts**.
4. Paste the line for your computer and change the paths. Use full paths for all three: Orca does not start the script in your folder, and it may not know where Node is.

**Linux**

```bash
/usr/bin/node /home/you/heatbrush/heatbrush.js burn /home/you/dog.png --in-place
```

**macOS**

```bash
/usr/local/bin/node /Users/you/heatbrush/heatbrush.js burn /Users/you/dog.png --in-place
```

**Windows**

```bat
"C:\Program Files\nodejs\node.exe" "C:\heatbrush\heatbrush.js" burn "C:\pictures\dog.png" --in-place
```

`which node` on Linux and macOS, or `where node` on Windows, prints the first path. If a path has a space in it, put it in double quotes on every system.

Orca adds the name of its G-code file to the end of the line by itself. `--in-place` writes the result back into that file, which is what Orca expects.

For shine, write `shine` instead of `burn`. Every other option of the command works too, such as `--quick` or `--size 50`.

## Export, then send

Choose **Export G-code file**, not a direct print. Orca users have reported that scripts are skipped when a print goes straight from Orca to the printer. The picture would be missing and nothing would tell you.

Then check the file and copy it over:

```bash
npm run heatbrush -- check plate.gcode
npm run heatbrush -- send plate.gcode --printer 192.168.1.20
```

With the single file, that is `node heatbrush.js check plate.gcode` and so on.

## When something does not fit

HeatBrush ends with an error if the file is refused or does not pass the safety check. Orca then stops the export and shows the reason. The sliced file is left as it was.

| What Orca shows | What it means |
|---|---|
| A HeatBrush sentence, such as "This print already uses head 4" | The file was refused. [What each message means](TROUBLESHOOTING.md#the-file-is-refused) |
| The program was not found | One of the paths is wrong, or Node is not where the line says |
| Nothing at all, and no picture in the file | The script did not run. Search the file for `HEATBRUSH BLOCK START` to be sure |

Take the line out again when you print something else. It would try to burn the same picture into every plate you slice.
