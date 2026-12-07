"""Compare wall-clock time after warm-up. Run from the directory containing Cargo.toml."""
import argparse
import os
import platform
import random
import statistics
import subprocess
import time
from pathlib import Path

parser = argparse.ArgumentParser()
parser.add_argument("csv", type=Path)
parser.add_argument("--runs", type=int, default=7)
parser.add_argument("--modes", nargs="+", choices=["batch", "stream", "reuse", "parallel"],
                    default=["batch", "stream", "reuse", "parallel"])
args = parser.parse_args()
if args.runs < 1:
    parser.error("--runs must be positive")
binary = Path("target/release/log-count" + (".exe" if os.name == "nt" else "")).resolve()

def run(mode):
    start = time.perf_counter()
    process = subprocess.run([binary, mode, args.csv], check=True, capture_output=True, text=True)
    return (time.perf_counter() - start) * 1000, process.stdout.strip()

reference = run(args.modes[0])[1]
for mode in args.modes:
    if run(mode)[1] != reference:
        raise SystemExit(f"warm-up result differs: {mode}")
samples = {mode: [] for mode in args.modes}
order = list(args.modes)
rng = random.Random(42)
for _ in range(args.runs):
    rng.shuffle(order)
    for mode in order:
        elapsed, result = run(mode)
        if result != reference:
            raise SystemExit(f"result differs: {mode}")
        samples[mode].append(elapsed)
print(platform.platform(), "logical CPUs:", os.cpu_count(), "bytes:", args.csv.stat().st_size)
print(subprocess.check_output(["rustc", "-V"], text=True).strip(), "release",
      "RAYON_NUM_THREADS=" + os.getenv("RAYON_NUM_THREADS", "auto"))
print(reference)
for mode, times in samples.items():
    print(f"{mode}: median={statistics.median(times):.2f} ms; samples(ms)={[round(t,2) for t in times]}")
