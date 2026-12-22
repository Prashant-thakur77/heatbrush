#!/usr/bin/env python3
"""Runs a U1 G-code file through Snapmaker's firmware source, then reads back the motor steps it would send.

usage: run.py file.gcode [report.json]

What is real here: the firmware's G-code reader, macros, limits, tool-change moves, look-ahead and step timing.
What is not: heat, sensors, the dock catching a head, and plastic. The report says so too.
"""
import json, os, re, shutil, subprocess, sys
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from scipy.spatial import cKDTree

FIRMWARE = "/firmware"
WORK = "/tmp/check"
HEADS = ("e0", "e1", "e2", "e3")
START, END = "; HEATBRUSH BLOCK START", "; HEATBRUSH BLOCK END"

# These sections need a live board, a camera, a network service or a sensor answer. Motion limits, macros and
# tool-change settings stay exactly as Snapmaker ships them.
NEEDS_HARDWARE = ("mqtt", "timelapse", "fm175xx_reader", "filament_detect", "resonance_tester", "homing_precise_corexy",
                  "homing_xyz_override", "phase_stepping", "lis2dw", "sc7a20", "sensor_accelerometer_identify",
                  "park_detector", "gcode_macro SHAPER_CALIBRATE")
# With no dock sensors in the config, the firmware runs its stock pick and park moves without asking a sensor.
NEEDS_HARDWARE_KEYS = ("park_detector:",)


def write_config():
    os.makedirs(WORK, exist_ok=True)
    for name in os.listdir(f"{FIRMWARE}/lava"):
        if not name.endswith(".cfg"):
            continue
        keep, out = True, []
        for line in open(f"{FIRMWARE}/lava/{name}", encoding="utf-8"):
            if line.startswith("["):
                keep = not line[1:].startswith(NEEDS_HARDWARE)
            if keep and not line.startswith(NEEDS_HARDWARE_KEYS):
                out.append(line)
        open(f"{WORK}/{name}", "w", encoding="utf-8").writelines(out)
    with open(f"{WORK}/printer.cfg", "a", encoding="utf-8") as f:
        f.write("\n" + open("/check/overrides.cfg", encoding="utf-8").read())
    shutil.copy("/check/check_printing.py", f"{FIRMWARE}/klippy/extras/")


def write_gcode(lines):
    """Swaps the start sequence for a stand-in: it probes the bed, which needs sensors, and nothing is on the bed yet."""
    first = next((i for i, l in enumerate(lines) if l.startswith(";LAYER_CHANGE")), None)
    if first is None:
        sys.exit("No ;LAYER_CHANGE line, so this does not look like a Snapmaker Orca file.")
    tool, temp = "T0", "M104 S210 T0"
    for l in lines[:first]:
        if re.match(r"T\d\s*(;|$)", l): tool = l
    keep = re.compile(r"(M82|M83|G90|G91|G92|M204|SET_VELOCITY_LIMIT|EXCLUDE_OBJECT_DEFINE)\b")
    body = [l for l in lines[:first] if keep.match(l)] + lines[first:]
    text = "\n".join(["CHECK_HOME", tool, temp] + ["CHECK_PRINTING"] + body)
    open(f"{WORK}/in.gcode", "w").write(text.encode("ascii", "replace").decode() + "\n")


def run_firmware():
    cmd = ["python3", f"{FIRMWARE}/klippy/klippy.py", f"{WORK}/printer.cfg", "-i", f"{WORK}/in.gcode",
           "-o", f"{WORK}/steps", "-l", f"{WORK}/log", "-v", "-d", "/boards/at32f403a.dict"]
    for h in HEADS:
        cmd += ["-d", f"{h}=/boards/at32f415.dict"]
    try:
        code = subprocess.run(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=600).returncode
    except subprocess.TimeoutExpired:
        code = "timed out"
    log = open(f"{WORK}/log", errors="replace").read()
    return code, log



HOME = (135.0, 135.0, 10.0)  # same as CHECK_HOME
MOTORS = {"x": ("steps", "stepper_x"), "y": ("steps", "stepper_y"), "z": ("steps", "stepper_z"),
          "e0": ("steps-e0", "extruder"), "e1": ("steps-e1", "extruder1"), "e2": ("steps-e2", "extruder2"), "e3": ("steps-e3", "extruder3")}


def section(name):
    """The settings of one section of Snapmaker's config."""
    out, inside = {}, False
    for line in open(f"{FIRMWARE}/lava/printer.cfg", encoding="utf-8"):
        if line.startswith("["):
            inside = line.strip() == f"[{name}]"
        elif inside and ":" in line and not line.startswith("#"):
            k, v = line.split(":", 1)
            out[k.strip()] = v.split("#")[0].strip()
    return out


def decode(job):
    """One board's messages -> for each motor on it: step times in seconds and position in mm after each step."""
    stream, motors = job
    board = "at32f403a" if stream == "steps" else "at32f415"
    freq = float(json.load(open(f"/boards/{board}.dict"))["config"]["CLOCK_FREQ"])
    cfg = {m: section(name) for m, name in motors}
    by_pin = {c["step_pin"].split(":")[-1]: m for m, c in cfg.items()}
    text = subprocess.Popen(["python3", f"{FIRMWARE}/klippy/parsedump.py", f"/boards/{board}.dict", f"{WORK}/{stream}"],
                            stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True).stdout
    oid, clock, sign, now = {}, {}, {}, 0
    chunks = {m: [] for m, _ in motors}
    for line in text:
        if line.startswith("queue_step "):
            _, o, i, c, a = line.split()[:5]
            m = oid.get(o)
            if m is None: continue
            i, c, a = int(i[9:]), int(c[6:]), int(a[4:])
            # Gaps are sent as 32 bits (18 s). A motor that rested longer is placed by what the others are doing now.
            late = now - (clock[o] + i)
            if late > 1 << 31: clock[o] += ((late + (1 << 31)) >> 32) << 32
            chunks[m].append((clock[o], i, c, a, sign[o]))
            clock[o] += i * c + a * c * (c - 1) // 2
            now = max(now, clock[o])
        elif line.startswith("set_next_step_dir "):
            _, o, d = line.split()
            if o in oid: sign[o] = 1 if (d == "dir=1") != cfg[oid[o]]["dir_pin"].startswith("!") else -1
        elif line.startswith("reset_step_clock "):
            _, o, c = line.split()
            # The board clock is 32 bits; steps are sent in order, so unwrap against the last known time.
            c = int(c[6:]); last = clock.get(o, 0)
            clock[o] = c + ((last - c + (1 << 31)) // (1 << 32)) * (1 << 32) if last > c else c
        elif line.startswith("config_stepper "):
            f = dict(w.split("=") for w in line.split()[1:])
            m = by_pin.get(f["step_pin"])
            if m: oid["oid=" + f["oid"]] = m; clock["oid=" + f["oid"]] = 0; sign["oid=" + f["oid"]] = 1
    out = {}
    for m, _ in motors:
        q = np.array(chunks[m], dtype=np.int64).reshape(-1, 5)
        gears = [float(v) for v in cfg[m].get("gear_ratio", "1:1").split(":")]
        step = float(cfg[m]["rotation_distance"]) / (200 * int(cfg[m]["microsteps"])) * gears[1] / gears[0]
        moved = q[:, 4] * q[:, 2]
        out[m] = {"q": q, "freq": freq, "step": step, "before": np.cumsum(moved) - moved, "steps": int(q[:, 2].sum())}
    return out


def at(track, t):
    """Position of a motor in mm at times t. Each message is a run of steps with a steadily changing gap."""
    q = track["q"]
    if not len(q): return np.zeros(len(t))
    clock = t * track["freq"]
    n = np.maximum(np.searchsorted(q[:, 0] + q[:, 1], clock, side="right") - 1, 0)
    start, gap, count, add, sign = q[n].T
    half = add / 2.0
    b, c = gap - half, clock - start
    with np.errstate(divide="ignore", invalid="ignore"):
        k = np.where(add == 0, c / np.maximum(gap, 1), (-b + np.sqrt(np.maximum(b * b + 4 * half * c, 0))) / (2 * half))
    k = np.clip(np.floor(np.nan_to_num(k) + 1e-9), 0, count)
    return (track["before"][n] + sign * k) * track["step"]


def last_push(track):
    """When this motor last pushed filament forward."""
    q = track["q"][track["q"][:, 4] > 0]
    if not len(q): return 0.0
    start, gap, count, add, _ = q[-1]
    return float(start + gap * count + add * count * (count - 1) // 2) / track["freq"]


def brush_moves(lines):
    """The contact moves written in the file: x1 y1 x2 y2 speed and the number of the stroke, and their heights. Cancelled parts are left out."""
    try:
        a, b = lines.index("; brushing"), lines.index("; brushing done")
    except ValueError:
        return None, None
    x = y = f = 0.0
    z = 1000.0  # above everything until the first landing
    top = min(float(m) for l in lines[a:b] for m in re.findall(r" Z([\d.]+)", l))
    out, heights, stroke, down, skip = [], set(), -1, False, False
    cancelled = {l.split("NAME=")[1].strip().upper() for l in lines[:a] if l.startswith("EXCLUDE_OBJECT NAME=")}
    for l in lines[a:b]:
        if l.startswith("EXCLUDE_OBJECT_START"): skip = l.split("NAME=")[1].strip().upper() in cancelled
        if l.startswith("EXCLUDE_OBJECT_END"): skip = False
        if not l.startswith("G1"): continue
        w = {k: float(v) for k, v in re.findall(r"([XYZF])(-?[\d.]+)", l)}
        nx, ny, nz = w.get("X", x), w.get("Y", y), w.get("Z", z)
        f = w.get("F", f)
        if z < top + 0.25 and nz < top + 0.25:  # travel is 0.8 mm up; the test plate brushes at a few heights
            heights.add(z)
            if not skip:
                if not down: stroke += 1
                out.append((x, y, nx, ny, f / 60, stroke))
            down = True
        else: down = False
        x, y, z = nx, ny, nz
    return np.array(out), sorted(heights)


def follows(moves, t, x, y):
    """Walks along the written line with the motors: every reading must be a little further on, stroke by stroke, to the end."""
    done = np.split(np.arange(len(t)), np.flatnonzero(np.diff(t) > 0.015) + 1)
    done = [d for d in done if len(d) > 1]
    written = np.split(moves, np.flatnonzero(np.diff(moves[:, 5])) + 1)
    if len(done) != len(written): return {"strokes": len(written), "strokesMade": len(done), "inOrder": False}
    slack = moves[:, 4].max() * 0.02 + 0.3  # one reading is 0.01 s; the slopes at both ends of a stroke are left out
    ahead = int(slack / 0.02)
    ok = True
    for d, w in zip(done, written):
        line = np.concatenate([np.linspace((m[0], m[1]), (m[2], m[3]), max(2, int(np.hypot(m[2] - m[0], m[3] - m[1]) / 0.02) + 1)) for m in w])
        at_now = 0
        for px, py in zip(x[d], y[d]):
            near = line[at_now:at_now + 2 * ahead]
            gap = (near[:, 0] - px) ** 2 + (near[:, 1] - py) ** 2
            k = int(gap.argmin()); at_now += k
            if gap[k] > 0.15 ** 2: ok = False; break
        ok = ok and len(line) - at_now < 2 * ahead
    return {"strokes": len(written), "strokesMade": len(done), "inOrder": bool(ok)}


def docked(tracks, seconds):
    """Order in which heads were set down (D) or taken (T): each visit to a parking spot at the back of the machine."""
    parks = {i: tuple(map(float, section("extruder" if i == 0 else f"extruder{i}")["xy_park_position"].split(","))) for i in range(4)}
    t = np.arange(0, seconds, 0.01)
    a, b = at(tracks["x"], t), at(tracks["y"], t)
    x, y = HOME[0] + (a + b) / 2, HOME[1] + (a - b) / 2
    seen, last = [], None
    back = np.abs(y - parks[0][1]) < 0.5
    for i in np.flatnonzero(back):
        head = next((h for h, p in parks.items() if abs(x[i] - p[0]) < 0.5), None)
        if head is not None and (last is None or last[0] != head or t[i] - last[1] > 1.5): seen.append((round(float(t[i]), 1), head))
        if head is not None: last = (head, t[i])
    return seen


def report(path):
    lines = open(path, encoding="utf-8", errors="replace").read().splitlines()
    write_config()
    write_gcode(lines)
    code, log = run_firmware()
    # A refused command stops the run. The reason is the last thing logged before the echo of the next line.
    said = [l.split(":", 3)[-1] for l in log.splitlines() if re.match(r"\d\d-\d\d \d\d:", l)]
    said = [l for l in said if l and not l.startswith(";") and "garbage collection" not in l]
    r = {
        "file": os.path.basename(path),
        "firmwareCommit": subprocess.run(["git", "-C", FIRMWARE, "log", "-1", "--format=%h %s"], capture_output=True, text=True).stdout.strip(),
        "accepted": code == 0, "reason": "" if code == 0 else "it did not finish in 10 minutes" if code == "timed out" else said[-1] if said else "no message",
        "notChecked": ["real temperatures", "sensors", "the dock catching a head", "plastic, colour or damage"],
    }
    m = re.search(r"Exiting \(print time ([\d.]+)s\)", log)
    if m: r["simulatedSeconds"] = float(m[1])
    if not r["accepted"]: return r

    jobs = [("steps", [("x", "stepper_x"), ("y", "stepper_y"), ("z", "stepper_z")])] + [(f"steps-{h}", [(h, MOTORS[h][1])]) for h in HEADS]
    tracks = {}
    with ProcessPoolExecutor() as pool:
        for part in pool.map(decode, jobs): tracks.update(part)
    r["filamentMotorSteps"] = {f"head {i + 1}": tracks[h]["steps"] for i, h in enumerate(HEADS)}
    visits = docked(tracks, r["simulatedSeconds"])
    r["dockVisits"] = [f"{t} s: head {h + 1}" for t, h in visits]

    moves, heights = brush_moves(lines)
    if moves is None: return r
    # The brush window runs from the first visit to head 4's dock (taken) to the last one (set down).
    dock4 = [t for t, h in visits if h == 3]
    if len(dock4) < 2:
        r["accepted"], r["reason"] = False, "head 4 was not taken from its dock and put back"
        return r
    picked = dock4[0]
    end = dock4[-1]
    lowest = round(float((HOME[2] + at(tracks["z"], np.arange(picked, end, 0.01))).min()), 3)
    if not len(moves):  # every part was cancelled: the head must stay up
        r["brush"] = {"contactMoves": 0, "lowestHeightMm": lowest}
        if lowest < min(heights) + 0.25: r["accepted"], r["reason"] = False, "the brush comes down although every part was cancelled"
        return r
    t = np.arange(picked, end, 0.01)
    z = HOME[2] + at(tracks["z"], t)
    low = np.min([np.abs(z - h) for h in heights], axis=0) < 0.003
    low &= np.abs(np.gradient(z)) < 0.0005  # level moves only, not the slopes that pass through these heights
    t = t[low]
    a, b = at(tracks["x"], t), at(tracks["y"], t)
    x, y = HOME[0] + (a + b) / 2, HOME[1] + (a - b) / 2
    pts = []
    for x1, y1, x2, y2, *_ in moves:
        n = max(2, int(np.hypot(x2 - x1, y2 - y1) / 0.02) + 1)
        pts.append(np.column_stack([np.linspace(x1, x2, n), np.linspace(y1, y2, n)]))
    off = cKDTree(np.concatenate(pts)).query(np.column_stack([x, y]))[0]
    covered = cKDTree(np.column_stack([x, y])).query(np.concatenate(pts)[::10])[0]
    length = np.hypot(moves[:, 2] - moves[:, 0], moves[:, 3] - moves[:, 1])
    gap = np.diff(t) < 0.015
    w = 30  # 0.3 s
    going = np.hypot(x[w:] - x[:-w], y[w:] - y[:-w]) / (t[w:] - t[:-w])
    whole = (t[w:] - t[:-w]) < 0.305
    path_len = np.array([np.hypot(np.diff(x[i:i + w + 1]), np.diff(y[i:i + w + 1])).sum() for i in np.flatnonzero(whole)[::7]]) / (w * 0.01)
    # Time the middle of the nozzle spends inside any circle as wide as the hot tip: a nozzle that lingers burns a hole.
    cell = 0.25
    u, v = np.floor(x / cell).astype(int), np.floor(y / cell).astype(int)
    spent = np.zeros((np.ptp(u) + 7, np.ptp(v) + 7))
    np.add.at(spent, (u - u.min() + 3, v - v.min() + 3), 0.01)
    near = sum(np.roll(spent, (i, j), (0, 1)) for i in range(-3, 4) for j in range(-3, 4) if np.hypot(i, j) * cell <= 0.65)
    r["brush"] = {
        "heightsMm": heights, "contactMoves": len(moves), "lengthMm": round(float(length.sum())),
        "largestPathErrorMm": round(float(off.max()), 3), "meanPathErrorMm": round(float(off.mean()), 4),
        "largestUnvisitedGapMm": round(float(covered.max()), 3),
        "secondsInContact": round(float(gap.sum() * 0.01), 1), "secondsWritten": round(float((length / moves[:, 4]).sum()), 1),
        "longestStaySeconds": round(float(near.max()), 1),
        "slowestSpeedMmPerS": round(float(path_len.min()), 2),
        "lowestHeightMm": lowest,
        "filamentPushedAfterPickup": any(last_push(tracks[h]) > picked for h in HEADS),
        "brushHeadFilamentSteps": tracks["e3"]["steps"],
        **follows(moves, t, x, y),
    }
    # The firmware is happy with any speed. The wood is not, so a slow or shuffled brush does not pass here.
    b = r["brush"]
    if b["secondsInContact"] > 1.3 * b["secondsWritten"]: r["accepted"], r["reason"] = False, f"the brush takes {b['secondsInContact']} s on the plate, the file says {b['secondsWritten']} s"
    elif b["longestStaySeconds"] > 9: r["accepted"], r["reason"] = False, f"the brush spends {b['longestStaySeconds']} s on one spot"
    elif not b["inOrder"]: r["accepted"], r["reason"] = False, "the brush does not follow the line in the order of the file"
    return r


if __name__ == "__main__":
    result = report(sys.argv[1])
    text = json.dumps(result, indent=2)
    if len(sys.argv) > 2: open(sys.argv[2], "w").write(text + "\n")
    print(text)
    sys.exit(0 if result["accepted"] else 2)
