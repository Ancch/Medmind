#!/usr/bin/env python3
"""
scripts/expand_dataset.py

Download public datasets from HuggingFace and convert them into Medimind's
JSONL chat formats (intake_conversations.jsonl, clinical_reasoning.jsonl,
red_flag_extraction.jsonl) under ./training_data/.

Usage examples:
  # install datasets first:
  pip install datasets

  # convert a HF dataset (you can pass multiple, comma-separated)
  python3 scripts/expand_dataset.py --datasets "dataset_id1,dataset_id2" --task intake --limit 500

  # Example (replace dataset_id with an actual HF dataset name):
  python3 scripts/expand_dataset.py --datasets "MedDialog,en/ChatDoctor" --task intake --limit 100

Notes:
- The script uses heuristics to map common dataset schemas into the chat format.
- If a dataset needs custom mapping, run it with --limit small and inspect output,
  then add a custom mapping block below.
- Output files are written to ./training_data/*.jsonl (created if missing).

"""
import argparse
import json
import os
from pathlib import Path
from datasets import load_dataset
import requests

OUT_DIR = Path(__file__).resolve().parents[1] / 'training_data'
OUT_DIR.mkdir(parents=True, exist_ok=True)

INTAKE_SYSTEM = (
    "You are Medi, a warm caring AI medical intake nurse at a clinic. "
    "You speak with patients before they see the doctor. Ask one question at a time, show empathy, "
    "gather: name, age, chief complaint, duration, severity (1-10), location/quality of symptoms, "
    "associated features, aggravating/relieving factors, past medical history, medications, allergies, "
    "and one smart clinical follow-up."
)

REASONING_SYSTEM = (
    "You are an expert clinical decision support AI. Generate structured clinical reasoning reports in valid JSON."
)


def write_jsonl(path: Path, objs):
    mode = 'a' if path.exists() else 'w'
    with path.open(mode, encoding='utf-8') as f:
        for o in objs:
            f.write(json.dumps(o, ensure_ascii=False) + "\n")


def try_extract_dialog(example):
    """Try to extract a list of (speaker, text) from a dataset example."""
    # Common field names
    for k in ('dialog', 'conversations', 'utterances', 'turns', 'dialogue', 'conversation'):
        if k in example and example[k]:
            return example[k]

    # Sometimes datasets use 'text' or 'instruction' + 'response'
    if 'text' in example and isinstance(example['text'], str):
        return [ { 'speaker': 'user', 'text': example['text'] } ]

    # Q/A style
    if 'question' in example and 'answer' in example:
        return [ { 'speaker': 'user', 'text': example['question'] }, { 'speaker': 'assistant', 'text': example['answer'] } ]

    return None


def map_to_messages_from_turns(turns):
    msgs = []
    # turns may be list of strings or dicts
    if not isinstance(turns, list):
        return None
    # Attempt to detect structure
    if all(isinstance(t, str) for t in turns):
        # assume alternating user/assistant, starting with user
        role = 'user'
        for t in turns:
            msgs.append({'role': role, 'content': t})
            role = 'assistant' if role == 'user' else 'user'
        return msgs

    # If turns are dicts, look for common keys
    for t in turns:
        if isinstance(t, dict):
            if 'speaker' in t and ('text' in t or 'utterance' in t):
                text = t.get('text') or t.get('utterance')
                spk = t.get('speaker') or t.get('role')
                # normalize speaker
                spk_l = str(spk).lower() if spk is not None else ''
                role = 'assistant' if 'assistant' in spk_l or 'bot' in spk_l or 'system' in spk_l else 'user'
                msgs.append({'role': role, 'content': text})
            elif 'role' in t and 'content' in t:
                msgs.append({'role': t['role'], 'content': t['content']})
            else:
                # fallback: stringify
                msgs.append({'role': 'user', 'content': json.dumps(t)})
        else:
            msgs.append({'role': 'user', 'content': str(t)})
    return msgs


def convert_dataset(dataset_id, task='intake', limit=None):
    print(f"\n➡ Loading dataset: {dataset_id}")
    try:
        # Prefer unauthenticated load first; if HF_TOKEN present or use_auth requested,
        # load with the token (handled by caller). We let load_dataset raise and will
        # suggest common causes on failure.
        ds = load_dataset(dataset_id)
    except Exception as e:
        # Provide clearer guidance: check if the repo is a model (not a dataset), or
        # if it's private and requires authentication.
        print(f"Failed to load {dataset_id}: {e}")
        print("Hint: ensure the ID is a dataset (not a model) and that it's public, or run 'huggingface-cli login' to authenticate.")
        # Try to give a quick check whether an identically named model exists on the Hub
        try:
            r = requests.get(f"https://huggingface.co/api/models/{dataset_id}")
            if r.status_code == 200:
                print(f"Note: '{dataset_id}' exists as a MODEL on Hugging Face. expand_dataset expects DATASET ids.\nSee: https://huggingface.co/{dataset_id}")
        except Exception:
            pass
        return

    # datasets may be dict with splits
    split = None
    if isinstance(ds, dict):
        # pick 'train' or first split
        split = 'train' if 'train' in ds else list(ds.keys())[0]
        hf = ds[split]
    else:
        hf = ds

    examples_out = []
    reasoning_out = []
    redflag_out = []

    n = 0
    for ex in hf:
        if limit and n >= limit:
            break
        try:
            ex = dict(ex)
        except Exception:
            pass

        # Heuristics for mapping
        turns = try_extract_dialog(ex)
        if turns:
            msgs = map_to_messages_from_turns(turns)
            if not msgs:
                continue
            # Prepend system for intake
            if task == 'intake':
                messages = [{'role':'system','content':INTAKE_SYSTEM}] + msgs
                out = {'id': ex.get('id') or ex.get('case', f"{dataset_id}-{n}"), 'condition': ex.get('condition') or dataset_id, 'messages': messages}
                examples_out.append(out)
            elif task == 'reasoning':
                # For reasoning, create a user prompt + assistant answer pair
                # Combine messages into a single prompt
                chat_text = "\n".join([f"{m['role'].upper()}: {m['content']}" for m in msgs])
                user_prompt = {
                    'role': 'user',
                    'content': f"You are an expert clinical decision support AI. Based on this conversation, produce a structured clinical reasoning JSON. CONVERSATION:\n{chat_text}\nReturn JSON with differentialDiagnoses, recommendedWorkup, clinicalNarrative, treatmentConsiderations, followUpQuestions, urgencyReason"
                }
                assistant_response = {'role':'assistant','content': json.dumps({ 'source_example': ex.get('id') or ex.get('case', f"{dataset_id}-{n}") })}
                reasoning_out.append({'id': ex.get('id') or f"{dataset_id}-{n}", 'messages': [user_prompt, assistant_response]})
            else:
                # default: write into intake
                messages = [{'role':'system','content':INTAKE_SYSTEM}] + msgs
                out = {'id': ex.get('id') or f"{dataset_id}-{n}", 'condition': ex.get('condition') or dataset_id, 'messages': messages}
                examples_out.append(out)
        else:
            # No dialog found — try QA style
            q = ex.get('question') or ex.get('query') or ex.get('prompt')
            a = ex.get('answer') or ex.get('answers') or ex.get('response')
            if q and a:
                if isinstance(a, list):
                    a = a[0]
                if task == 'reasoning':
                    user_prompt = {'role':'user', 'content': f"{REASONING_SYSTEM}\n\nQUESTION: {q}"}
                    assistant_response = {'role':'assistant','content': str(a)}
                    reasoning_out.append({'id': ex.get('id') or f"{dataset_id}-{n}", 'messages':[user_prompt, assistant_response]})
                else:
                    # create simple two-turn dialog
                    messages = [{'role':'system','content':INTAKE_SYSTEM}, {'role':'user','content': q}, {'role':'assistant','content': str(a)}]
                    examples_out.append({'id': ex.get('id') or f"{dataset_id}-{n}", 'condition': dataset_id, 'messages': messages})
            else:
                # Try to extract single 'text' fields and treat as user utterance
                txt = ex.get('text') or ex.get('transcript') or ex.get('content')
                if txt and isinstance(txt, str) and len(txt.split()) < 300:
                    messages = [{'role':'system','content':INTAKE_SYSTEM}, {'role':'user','content': txt}]
                    examples_out.append({'id': ex.get('id') or f"{dataset_id}-{n}", 'condition': dataset_id, 'messages': messages})
                else:
                    # Skip complex/unmappable example
                    pass

        n += 1

    # Write outputs
    if examples_out:
        out_path = OUT_DIR / f"hf_{dataset_id.replace('/', '_')}_intake.jsonl"
        write_jsonl(out_path, examples_out)
        print(f" Wrote {len(examples_out)} intake examples to {out_path}")
    if reasoning_out:
        out_path = OUT_DIR / f"hf_{dataset_id.replace('/', '_')}_reasoning.jsonl"
        write_jsonl(out_path, reasoning_out)
        print(f" Wrote {len(reasoning_out)} reasoning examples to {out_path}")
    if redflag_out:
        out_path = OUT_DIR / f"hf_{dataset_id.replace('/', '_')}_redflag.jsonl"
        write_jsonl(out_path, redflag_out)
        print(f" Wrote {len(redflag_out)} redflag examples to {out_path}")


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--datasets', help='Comma-separated HF dataset ids (e.g. "dataset1,dataset2")', required=True)
    parser.add_argument('--task', choices=['intake','reasoning','redflag','auto'], default='auto')
    parser.add_argument('--limit', type=int, default=500, help='Max examples per dataset')
    args = parser.parse_args()

    ds_list = [d.strip() for d in args.datasets.split(',') if d.strip()]
    for did in ds_list:
        task = args.task
        if task == 'auto':
            # prefer intake for dialog-like names
            task = 'intake'
        convert_dataset(did, task=task, limit=args.limit)

    print('\n✅ Done. Converted datasets are in ./training_data/')
    print('You can now merge them into the canonical files or pass them directly to training by updating train.py to point to these files.')
