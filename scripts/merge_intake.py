# scripts/merge_intake.py
import glob

files = glob.glob("training_data/*intake*.jsonl")

with open("training_data/intake_full.jsonl", "w") as out:
    for f in files:
        with open(f) as inp:
            out.write(inp.read())