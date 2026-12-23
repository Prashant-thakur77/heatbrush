# Roadmap

The next step is not a feature. It is a week with a real U1.

Below is the plan for that week, written before any result is known. Each day has a limit that decides if it passed, and says what changes if it did not. The results go into [data/results.csv](../data/results.csv) with photos, whatever they are. [How to measure](PROTOCOL.md).

## The first week

| Day | What is printed | It passes when | If not |
|---|---|---|---|
| 1. Does it run? | Head offsets calibrated. The shine test, then the quick portrait | No error, one swap out and one back, and the brush touches the plate. Brush time within 10% of what the file says | The brush step is changed to what the machine really needs, and the simulator is corrected so it would have caught it |
| 2. Right height | The burn test, three times, with a new calibration each time | The same short line, or the one next to it, is best on all three | HeatBrush gets its own height test before each picture |
| 3. Shades | The same three plates, photographed and read | At least 4 of 7 patches can be told apart, and the darkest changes by 40 Delta E or more | From 10 to 40: burning goes on with light shades and line art, and the site says so. Below 10: burning is withdrawn and shine is what remains |
| 4. Shine | The shine test, three times, on a dark and on a light PLA | One square gets a 2 or 3 from two people on all three plates, without a groove | Other heats and speeds are tried for one day. If none works, shine is withdrawn |
| 5. Does the model hold? | The heat model is fitted on two plates and has to predict the third | The average miss is under 5 Delta E | The planner uses measured shades only, and stops offering predicted ones |
| 6. The screen, for real | Print speed changed, one tag of three cancelled, pause, and the power switched off | Each one does what [the simulator showed](EVAL.md#what-if-someone-touches-the-screen) or what the firmware's code says | The guide changes the same day. If one of them is dangerous, the download is switched off until it is fixed |
| 7. The real thing | A portrait, a set of tags, a QR code and the two-in-one plate, with the measured settings | Two people name the picture without help. Three phones read the code. Each picture of the two-in-one plate shows by itself | What does not work is taken out of the samples, with a photo that shows why |

Head 4 is looked at every evening: what sticks to the nozzle, how long it takes to clean, and any wear.

## What comes out of it

- A photo and a row in the table for every plate, failed ones too.
- The first real file under **Community shades**.
- "Not printed yet" goes away, but only for the firmware and filaments that were printed.
- A page that puts predicted and measured shades side by side.

## After that

In this order, and only if the week supports it:

1. **More filaments.** Three wood PLAs and three plain ones, each with its own test plate.
2. **Firmware updates.** Every new U1 firmware goes through the check before the site says it was tried.
3. **Finer or faster.** A smaller nozzle for detail, or a wider one for large plates. Both need new measurements.
4. **Part of the slicer.** If other owners use it, a proper step inside Snapmaker Orca is better than a script.

## Without a printer

Until someone has a U1 on the desk, only things a computer can check are added. If you own one, [a single test plate](TESTERS.md) moves this page further than anything else.
