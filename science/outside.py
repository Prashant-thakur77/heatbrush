#!/usr/bin/env python3
"""Tests the heat model against data and physics it was not made from. Writes docs/evidence/outside.json.

1. Heat flow. A hot disk passes over plastic, with published constants for PLA. Does that alone give the shape of the
   lab's curves, colour change against speed? One number is fitted per curve: how much heat makes how much colour.
   The curve for wood is one HeatBrush uses. The one for cork is not used anywhere.
2. Another lab's wood PLA. How much does ITS darkening depend on temperature? Same method as fit.py.
3. What a U1 would do to wood if that second answer were the right one.
4. A third lab's wood PLA, printed at six temperatures and two speeds. Is slow always darker than fast? And which
   dependence on temperature puts all of its points on one curve per mix?

Python 3 with numpy. About ten seconds.
"""
import json, pathlib
import numpy as np

HERE = pathlib.Path(__file__).parent
PUB, FIT = json.loads((HERE / "published.json").read_text()), json.loads((HERE / "fit.json").read_text())
OUT, LAB, GAS, KELVIN, WIDTH = PUB["check"], PUB["reheating"], 8.314, 273.15, PUB["reheating"]["contactWidthMm"]
P = OUT["plastic"]
SPREAD = P["conductivityWPerMK"] / (P["densityKgPerM3"] * P["heatCapacityJPerKgK"]) * 1e6      # mm2/s
LAYER, ROWS, HOT, BRUSH = 0.15, 0.4, LAB["temperatureC"], 300


def one_pass(speed, hot, energies, start=60.0, dy=0.025, dz=0.0125, depth=1.5, half=2.4):
    """Highest temperature and heat work (seconds at 340 C) beside (y) and below (z) one stroke of the nozzle."""
    ny, nz = round(half / dy) + 1, round(depth / dz) + 1
    y, z = np.arange(ny) * dy, np.arange(nz) * dz
    t = np.full((ny, nz), start); peak, work = t.copy(), {e: np.zeros_like(t) for e in energies}
    contact = WIDTH / speed
    dt = min(0.45 / (SPREAD * (1 / dy**2 + 1 / dz**2)), contact / 60)
    for i in range(int(np.ceil((contact + max(1.0, contact)) / dt))):
        x = (i + 0.5) * dt * speed - WIDTH / 2
        under = y <= np.sqrt(max(0.0, (WIDTH / 2) ** 2 - x**2)) if abs(x) < WIDTH / 2 else np.zeros(ny, bool)
        p = np.pad(t, 1, mode="reflect")
        t = t + dt * SPREAD * ((p[2:, 1:-1] - 2 * t + p[:-2, 1:-1]) / dy**2 + (p[1:-1, 2:] - 2 * t + p[1:-1, :-2]) / dz**2)
        t[under, 0] = hot
        np.maximum(peak, t, out=peak)
        for e in energies:
            work[e] += dt * np.exp(-e * 1000 / GAS * (1 / (t + KELVIN) - 1 / (HOT + KELVIN)))
    return y, z, peak, work


def crossing(axis, line, level):
    """Where a falling line drops under a level."""
    i = int(np.nonzero(line < level)[0][0])
    return float(axis[i - 1] + (line[i - 1] - level) / (line[i - 1] - line[i]) * (axis[i] - axis[i - 1]))


SPEEDS = [1, 1.5, 2, 3, 4, 5, 7, 10]
ENERGY = FIT["activationEnergyKJPerMol"]


def wall_heat(speed):
    """The lab ironed the top edge of 0.15 mm layers and looked at the wall, so the heat is averaged over a layer."""
    _, z, _, work = one_pass(speed, HOT, [ENERGY]); h = np.linspace(0, LAYER, 16)
    return sum(np.interp(h + n * LAYER, z, work[ENERGY][0]).mean() for n in range(6))


def follow(curve, heat):
    """Fits the one free number, then says how far the shape is from the lab's curve (RMS, Delta E)."""
    (a1, b1), (a2, b2) = curve["terms"]; v = np.array(SPEEDS, float)
    lab = a1 * np.exp(-b1 * v) + a2 * np.exp(-b2 * v); lab = lab / lab[0] * curve["maxDeltaE"]
    tries = [(1 - np.exp(-heat * s)) / (1 - np.exp(-heat[0] * s)) * curve["maxDeltaE"] for s in np.geomspace(1e-3, 1e4, 1400) / heat[0]]
    best = min(tries, key=lambda p: float(np.mean((p - lab) ** 2)))
    return {"lab": np.round(lab, 1).tolist(), "calculated": np.round(best, 1).tolist(), "miss": round(float(np.sqrt(np.mean((best - lab) ** 2))), 1)}


flow, contact = np.array([wall_heat(v) for v in SPEEDS]), 1 / np.array(SPEEDS)
curves = {k: {**follow(c, flow), "missWithContactTimeOnly": follow(c, contact)["miss"]} for k, c in (("wood", LAB), ("cork", OUT["cork"]))}

# How far the heat reaches, and how much overlapping rows add.
y, z, peak, _ = one_pass(1, BRUSH, [])
reach = {"downMm": round(crossing(z, peak[0], 150), 2), "sidewaysMm": round(crossing(y, peak[:, 0], 150) - WIDTH / 2, 2)}
gains = []
for speed in (1, 5):
    y, z, _, work = one_pass(speed, BRUSH, [ENERGY])
    for seen in (0.0125, 0.15):
        line = work[ENERGY][:, : round(seen / (z[1] - z[0])) + 1].mean(axis=1)
        gains.append(float(np.sum((line[1:] + line[:-1]) * np.diff(y))) / ROWS / line[0])

# Another lab: a change of speed and a change of temperature that give the same lightness are the same heat.
hot, fast = np.array(OUT["woodByTemperature"]["rows"]).T, np.array(OUT["woodBySpeed"]["rows"]).T
slope = lambda a, b: np.polyfit(a, b, 1)[0]
energy = lambda t, v: slope(1 / (hot[0] + KELVIN), t) / slope(np.log(fast[0]), v) * GAS / 1000
rng = np.random.default_rng(1)
draws = [energy(rng.normal(hot[1], hot[2] / 3**0.5), rng.normal(fast[1], fast[2] / 5**0.5)) for _ in range(20000)]
other = round(float(energy(hot[1], fast[1])), 1)

# A third lab: every mix gets its own curve, lightness against heat, and all of them share one dependence on temperature.
olive = OUT["oliveWood"]; warm = np.array(olive["temperaturesC"]) + KELVIN
mixes = [(m["olivePercent"], np.array(m["at20"]), np.array(m["at200"])) for m in olive["mixes"]]
tried = np.arange(5, 301)


def off(e, some):
    """How far the points lie from their curves, all squared and added up."""
    total = 0.0
    for _, slow, fast in some:
        heat = np.concatenate([-np.log(v) - e * 1000 / GAS * (1 / warm - 1 / warm.mean()) for v in olive["mmPerS"]]); heat -= heat.mean()
        light = np.concatenate([slow, fast]); total += float(np.sum((light - np.polyval(np.polyfit(heat, light, 2), heat)) ** 2))
    return total


def best_energy(some):
    r, points = np.array([off(e, some) for e in tried]), 12 * len(some)
    near = tried[r < r.min() * (1 + 4 / (points - 3 * len(some) - 1))]                                    # about 95%
    return {"best": int(tried[r.argmin()]), "lowest": int(near.min()), "highest": int(near.max()), "miss": round((float(r.min()) / points) ** 0.5, 2)}


every = np.concatenate([np.concatenate([s, f]) - np.mean([s, f]) for _, s, f in mixes])
third = {"pairs": sum(len(s) for _, s, _ in mixes), "slowIsDarker": int(sum(np.sum(s < f) for _, s, f in mixes)), "energyKJPerMol": best_energy(mixes),
         "missOfPlanner": round((off(ENERGY, mixes) / 48) ** 0.5, 2), "spread": round(float(np.sqrt(np.mean(every ** 2))), 2),
         "eachMix": {f"wood{n}": best_energy([m]) for n, m in ((m[0], m) for m in mixes)}}

(a1, b1), (a2, b2) = LAB["terms"]; curve = lambda v: a1 * np.exp(-b1 * v) + a2 * np.exp(-b2 * v)
rate = lambda e: float(np.exp(-e * 1000 / GAS * (1 / (BRUSH + KELVIN) - 1 / (HOT + KELVIN))))
gain = np.pi / 4 * WIDTH / ROWS
burn = lambda e, v: round(float(curve(max(1.0, v / (rate(e) * gain))) / curve(1) * LAB["maxDeltaE"]), 1)

out = {
    "what": "The heat model against physics and data it was not made from. Calculated, not printed.",
    "speeds": SPEEDS, **curves, "reachAt1mmPerS": reach,
    "overlapGain": {"planner": round(gain, 2), "lowest": round(min(gains), 2), "highest": round(max(gains), 2)},
    "energyKJPerMol": {"planner": ENERGY, "otherLab": other, "lowest": round(float(np.percentile(draws, 2.5))), "highest": round(float(np.percentile(draws, 97.5)))},
    "rateAt300": {"planner": round(rate(ENERGY), 2), "otherLab": round(rate(other), 2)},
    "deltaE": {f"{v} mm/s": {"planner": burn(ENERGY, v), "otherLab": burn(other, v)} for v in (1, 1.5, 5)},
    "thirdLab": third,
}
(HERE.parent / "docs/evidence/outside.json").write_text(json.dumps(out, indent=1) + "\n")
print(json.dumps(out, indent=1))
