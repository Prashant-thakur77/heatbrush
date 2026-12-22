#!/usr/bin/env python3
"""Fits how fast wood-filled PLA darkens with temperature. Writes science/fit.json.

Method, fixed before running: find the temperature that gives, at 100 mm/min, the same lightness as each
speed gives at 300 C. If heat dose decides the shade, ln(speed ratio) is a straight line in 1/T, and
its slope is the activation energy over R. The line goes through the 300 C, 100 mm/min point.
Checked on the colour ranges at 195, 250 and 300 C, which the fit does not use.
"""
import json, pathlib
import numpy as np

HERE = pathlib.Path(__file__).parent
DATA = json.loads((HERE / "published.json").read_text())


def lab(rgb):
    c = np.asarray(rgb, float) / 255
    c = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    m = np.array([[.4124, .3576, .1805], [.2126, .7152, .0722], [.0193, .1192, .9505]])
    x = c @ m.T / np.array([.95047, 1, 1.08883])
    f = np.where(x > 216 / 24389, np.cbrt(x), (24389 / 27 * x + 16) / 116)
    return np.stack([116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])], -1)


by_temp = np.array(DATA["colourByTemperature"]["points"], float)
by_speed = np.array(DATA["colourBySpeed"]["points"], float)
light_t, light_v = lab(by_temp[:, 1:])[:, 0], lab(by_speed[:, 1:])[:, 0]
order = np.argsort(light_t)
same_as = np.interp(light_v, light_t[order], by_temp[order, 0])
x = 1 / (same_as + 273.15) - 1 / 573.15
y = np.log(by_speed[:, 0] / by_speed[0, 0])
slope = float(x[1:] @ y[1:] / (x[1:] @ x[1:]))
rate = lambda t: float(np.exp(-slope * (1 / (t + 273.15) - 1 / 613.15)))


def colour(temp, speed):
    t = 1 / (1 / (temp + 273.15) + np.log(speed / 100) / slope) - 273.15
    return np.array([np.interp(t, by_temp[:, 0], by_temp[:, k]) for k in (1, 2, 3)])


check = {}
for t, reported in DATA["rangeCheck"]["deltaE"].items():
    a, b = lab(colour(float(t), 100)), lab(colour(float(t), 1600))
    check[t] = {"predicted": round(float(np.linalg.norm(a - b)), 1), "reported": reported}
out = {
    "activationOverR": round(slope),
    "activationEnergyKJPerMol": round(slope * 8.314 / 1000, 1),
    "largestResidualLn": round(float(np.abs(y - slope * x).max()), 2),
    "slowdownFrom340To300": round(1 / rate(300), 2),
    "slowdownFrom325To300": round(rate(325) / rate(300), 2),
    "rangeCheck": check,
}
(HERE / "fit.json").write_text(json.dumps(out, indent=2) + "\n")
print(json.dumps(out, indent=2))
