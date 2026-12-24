# Limits

What HeatBrush cannot do, what nobody knows yet, and what would settle it.

## Not known until someone prints

| Open question | What we assume today | What settles it |
|---|---|---|
| Does head 4 hold 300 °C without going far over? | It does. The firmware allows 10 °C more, and Klipper stops the whole printer above that | Head 4 heated beside the plate, with the highest reading written down |
| Is one wait and one wipe enough for an empty nozzle? | Yes, if it was cleaned hot before. The file waits 20 seconds at the wipe station first | The first line of the first plate |
| How dark does wood PLA get at 300 °C? | As dark as in the lab at 340 °C, because the heat of neighbouring rows adds up. [Another lab's wood](EVAL.md#tested-against-things-it-was-not-made-from) says paler | The seven patches of the burn test |
| How wide is the mark of a U1 nozzle? | 1.3 mm, from the lab study | The pairs of lines on the burn test |
| Does the empty nozzle land at the right height? | The U1's own offset calibration is good enough | The five short lines at five heights |
| Does a slow, hot pass roughen the face? | It may. The model only knows colour | A look and a fingernail |
| How glossy does shine get, and in which colours? | Visible, on dark plain colours most of all | The shine test |
| Do two pictures in one plate take turns? | Yes, as on brushed metal | `shine-two.gcode` under a lamp |

If the heat of rows does not add up, a picture comes out pale instead of dark. The [evaluation](EVAL.md#2-is-300-c-hot-enough) shows the numbers for that case, and **Worst case** under the preview in [the tool](https://heatbrush.prashantthakur.dev/burn) draws it for your own picture.

## By design

- **Flat top faces only.** No walls, no curves. The brush works on the highest face of the print.
- **Brown on wood, or glossy on plain.** Burning has shades, shine has none. There is no colour.
- **Real wood only for burning.** Filament that is only wood coloured does not darken.
- **No fine detail.** The hot tip is wider than the nozzle's hole. Hair, small text and thin outlines run together.
- **One finished file at a time, for a person to start.** HeatBrush never starts a print.
- **The U1 only.** It needs a printer that can park a hot, empty head.

## Time

Burning is slow because dark is slow. The eight sample pictures take 26.6 to 90.2 minutes of brushing at full size and darkness. Quick mode takes 6.6 to 23 minutes and gives a smaller, lighter picture. Four coasters take 89 minutes.

## What the checks cannot see

- The firmware check has no real heat, no sensors, no head latch and no plastic. [The full list](firmware-check.md#what-it-cannot-tell-you).
- The safety check reads a file. It cannot know that head 4 is loaded, dirty or badly calibrated. `send` asks the U1's own sensor about filament, and nothing can ask about the other two.
- The planning score uses the planner's own heat model. It tests the maths and not the wood. [100 made-up woods](EVAL.md#8-what-if-your-wood-does-not-follow-the-model) with other physics test the rest, still on a computer.
- The photo reader was tried on photos drawn by a computer. [How far off it was](EVAL.md#7-how-well-does-it-read-a-photo-of-the-test-plate).
- The 50 slicing cases were written by the maker of this tool. Your parts are a harder test.

## Wear and air

Nobody has counted how many pictures a nozzle or a build plate lasts for this use. Hotter plastic gives off far more fine particles. A [lab that printed four filaments](https://doi.org/10.1111/ina.12624) from 185 to 290 °C counted 100 to 10,000 times more at the hottest setting. Nobody has measured an empty head passing over a finished print, which may give off less. [Keep the room aired](GUIDE.md#before-the-first-burn).
