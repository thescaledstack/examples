"""Part 1 experiments: change one setting at a time. Median of 3 seeds, best loss on NEW sentences and on the same-sentence hold-out.
The last rows check the obvious objection: a slower learning rate or a bigger model may just need more steps."""
import os, re, statistics, subprocess, sys, pathlib

here = pathlib.Path(__file__).parent
BASE = {"CTX": "8", "HID": "192", "LR": "0.003", "STEPS": "6000"}
RUNS = [{"CTX": v} for v in ("2", "4", "8", "16")] + [{"HID": v} for v in ("48", "192", "768")] + [{"LR": v} for v in ("0.03", "0.003", "0.0003")]
RUNS += [{"LR": "0.0003", "STEPS": "30000"}, {"HID": "768", "LR": "0.0003", "STEPS": "20000"}]

for change in RUNS:
    res = []
    for seed in range(3):
        env = {**os.environ, **BASE, **change}
        out = subprocess.run([sys.executable, str(here / "scratch.py"), str(seed)], env=env, capture_output=True, text=True, check=True).stdout
        params = int(re.search(r"parameters ([\d,]+)", out).group(1).replace(",", ""))
        row = {}
        for label in ("new", "same"):
            m = re.search(rf"{label}: best=([\d.]+) step=(\d+).*final=([\d.]+).*total=([\d.]+)", out)
            row[label] = (float(m[1]), int(m[2]), float(m[3]), float(m[4]))
        res.append(row)
    med = {l: [statistics.median(r[l][i] for r in res) for i in range(4)] for l in ("new", "same")}
    name = " ".join(f"{k}={v}" for k, v in change.items())
    print(f"{name:32} | params {params:>7,} | NEW best {med['new'][0]:.3f} @{int(med['new'][1]):>5} end {med['new'][2]:.3f} | SAME best {med['same'][0]:.3f} @{int(med['same'][1]):>5} end {med['same'][2]:.3f} | {med['new'][3]:.1f} s")
