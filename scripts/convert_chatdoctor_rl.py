#!/usr/bin/env python3
"""
scripts/convert_chatdoctor_rl.py

Convert Intelligent-Internet/ChatDoctor-RL (and similar) to Medimind JSONL intake format.

Usage:
  python3 scripts/convert_chatdoctor_rl.py --limit 500

Writes: training_data/hf_Intelligent-Internet_ChatDoctor-RL_intake.jsonl
"""
import argparse
import json
from pathlib import Path
from datasets import load_dataset

OUT = Path("training_data/hf_Intelligent-Internet_ChatDoctor-RL_intake.jsonl")
OUT.parent.mkdir(parents=True, exist_ok=True)

SYSTEM = (
    "You are Medi, a warm caring AI medical intake nurse at a clinic. "
    "You speak with patients before they see the doctor. Ask one question at a time, show empathy, "
    "gather: name, age, chief complaint, duration, severity (1-10), location/quality of symptoms, "
    "associated features, aggravating/relieving factors, past medical history, medications, allergies, "
    "and one smart clinical follow-up."
)


def extract_user_prompt(ex):
    """Return a single string representing the user prompt.
    The dataset stores a `prompt` list where each item has 'role' and 'content'.
    """
    p = ex.get('prompt')
    if not p:
        return None
    if isinstance(p, list):
        parts = []
        for item in p:
            if isinstance(item, dict):
                role = (item.get('role') or '').lower()
                text = item.get('content') or item.get('text') or item.get('message') or ''
                # treat anything not assistant as user
                if 'assistant' in role or 'bot' in role or 'gpt' in role:
                    # skip assistant turns for building the user prompt
                    continue
                parts.append(text)
            else:
                parts.append(str(item))
        return '\n'.join([s for s in parts if s]) or None
    # fallback
    return str(p)


def extract_ground_truth(ex):
    # reward_model.ground_truth often contains the assistant answer
    rm = ex.get('reward_model') or {}
    gt = rm.get('ground_truth') if isinstance(rm, dict) else None
    if gt:
        return gt
    # fallback: try common fields
    for k in ('answer','response','output','ground_truth'):
        v = ex.get(k)
        if v:
            return v
    return None


def main(limit=500):
    dsid = "Intelligent-Internet/ChatDoctor-RL"
    print("Loading dataset (may take a moment)...")
    ds = load_dataset(dsid, split=f"train[:{limit}]")
    written = 0
    with OUT.open('w', encoding='utf-8') as f:
        for i, ex in enumerate(ds):
            try:
                exd = dict(ex)
            except Exception:
                exd = ex
            user_text = extract_user_prompt(exd)
            assistant_text = extract_ground_truth(exd)
            if not user_text:
                continue
            # If ground truth is missing, still write a single-turn user example
            messages = [{'role':'system','content':SYSTEM}, {'role':'user','content': user_text}]
            if assistant_text:
                messages.append({'role':'assistant','content': assistant_text})
            obj = {'id': exd.get('id') or f"{dsid}-{i}", 'condition': dsid, 'messages': messages}
            f.write(json.dumps(obj, ensure_ascii=False) + "\n")
            written += 1
    print(f"Wrote {written} examples to {OUT}")


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--limit', type=int, default=200, help='Max examples to convert')
    args = parser.parse_args()
    main(limit=args.limit)
