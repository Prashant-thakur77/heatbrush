# Contributing

A photo of a printed plate helps more than any code right now, because nobody has made one yet. The [test page](docs/TESTERS.md) has the files and the steps, and there is a form for [the shine test](https://github.com/Prashant-thakur77/heatbrush/issues/new?template=shine-test.yml) and for [the wood test](https://github.com/Prashant-thakur77/heatbrush/issues/new?template=test-plate.yml). Bad results count as much as good ones.

## Share the shades of your filament

If you printed the wood test plate, the app can save its shades as a small file. [profiles/README.md](profiles/README.md) explains how to add it, so the next person with that spool starts from your browns.

## Change the code

```bash
npm ci
npm run dev          # the site, reloading as you edit
npm test             # about 15 seconds
npm run build
npm run check:app    # opens the built site in Chrome and uses the tool, about 30 seconds
```

Everything that decides what a printer does is in `src/core`, and it runs without a browser. A few rules keep it safe:

- The lines from the slicer are never changed. HeatBrush only adds its own step.
- `src/core/safety.ts` reads the finished file on its own and does not trust the planner. If you change what the brush step may do, change this check too, and add a broken file to `src/core/broken.ts` that it must refuse.
- Every number in the README, the docs and the site has a row in [docs/CLAIMS.md](docs/CLAIMS.md) that points to a saved run. `npm test` fails if one does not match.
- A prediction is called a prediction. Nothing is described as printed until it has been.

If you have Docker, run your file through the firmware code as well: `npm run firmware -- your-file.gcode`.

Small pull requests are easier to read. Say what changed for the person at the printer, and how you checked it.
