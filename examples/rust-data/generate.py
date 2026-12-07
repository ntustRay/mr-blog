"""Write a deterministic UTF-8 CSV for the benchmark."""
import argparse
import csv
from pathlib import Path

parser = argparse.ArgumentParser()
parser.add_argument("rows", type=int)
parser.add_argument("output", type=Path)
args = parser.parse_args()
if args.rows < 0:
    parser.error("rows must be non-negative")
with args.output.open("w", encoding="utf-8", newline="") as target:
    writer = csv.writer(target)
    writer.writerow(["level", "message"])
    for i in range(args.rows):
        writer.writerow(["ERROR" if i % 10 == 0 else "INFO", f"event {i}, node {i % 4}"])
