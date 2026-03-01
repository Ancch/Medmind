# MediMind — Custom Model Training Guide

## Overview

MediMind's AI pipeline has **two LLM-powered layers** you can replace with your own fine-tuned model:

| Layer | What it does | Dataset file |
|-------|-------------|--------------|
| **Layer 1** — Intake | Drives the conversational patient interview | `intake_conversations.jsonl` |
| **Layer 5** — Reasoning | Generates differential diagnoses + report | `clinical_reasoning.jsonl` |

The other layers (L2 pattern extraction, L3 red flags, L4 risk scoring) are also LLM-powered but can use the same fine-tuned model or keep using Groq.

---

## Recommended Dataset

### What model to fine-tune

| Your GPU | Recommended base model | VRAM needed |
|----------|----------------------|-------------|
| RTX 3080/4090 (10-24GB) | `meta-llama/Meta-Llama-3-8B-Instruct` | ~10GB (4-bit) |
| RTX 4060 / M1/M2 Mac | `mistralai/Mistral-7B-Instruct-v0.3` | ~8GB (4-bit) |
| No GPU / cloud | `unsloth/llama-3-8b-Instruct-bnb-4bit` | ~6GB VRAM |
| Maximum quality | `meta-llama/Meta-Llama-3-70B-Instruct` | ~40GB+ |

**Recommendation: Start with LLaMA 3 8B Instruct** — it's fast, fits on consumer GPUs, and handles clinical language well.

### External datasets to combine with yours

These are free, publicly available medical datasets that will massively improve your model:

#### 1. MedDialog (Primary — intake conversations)
- **What**: 300,000+ medical consultation dialogues (doctor-patient)
- **Download**: `pip install datasets && datasets.load_dataset("medical_dialog", "en")`
- **Use for**: Training Layer 1 (intake conversations)
- **License**: Apache 2.0

#### 2. ChatDoctor (Clinical reasoning)
- **What**: 100,000+ patient-doctor Q&A pairs based on real medical knowledge
- **Download**: `datasets.load_dataset("avaliev/chat_doctor")`
- **Use for**: Training Layer 5 (reasoning)
- **License**: CC BY-NC 4.0

#### 3. MedQA (USMLE questions)
- **What**: 12,000+ medical exam questions with explanations
- **Download**: `datasets.load_dataset("bigbio/med_qa")`
- **Use for**: Improving clinical reasoning quality
- **License**: MIT

#### 4. PubMedQA
- **What**: 1,000+ biomedical research question-answer pairs
- **Download**: `datasets.load_dataset("pubmed_qa", "pqa_labeled")`
- **Use for**: Adding clinical knowledge depth
- **License**: MIT

#### 5. MedMCQA
- **What**: 193,000+ multiple choice medical questions
- **Download**: `datasets.load_dataset("medmcqa")`
- **Use for**: Clinical reasoning calibration
- **License**: MIT

### Recommended dataset mix

```
Layer 1 (Intake) training data:
  ├── MedDialog (English subset)     ~50,000 examples
  ├── Your intake_conversations.jsonl  ~6 examples (expand to 500+)
  └── ChatDoctor consultation pairs  ~10,000 examples
  Total: ~60,000 examples

Layer 5 (Reasoning) training data:
  ├── MedQA (with chain-of-thought)   ~12,000 examples
  ├── Your clinical_reasoning.jsonl   ~1 example (expand to 200+)
  ├── PubMedQA                       ~1,000 examples
  └── MedMCQA (filtered)             ~20,000 examples
  Total: ~33,000 examples
```

---

## Step-by-Step Training

### Step 1: Generate your dataset
```bash
# Generate the starter dataset
node scripts/generate-dataset.js

# Output:
# training_data/intake_conversations.jsonl   (6 conversations)
# training_data/clinical_reasoning.jsonl     (1 reasoning example)
# training_data/red_flag_extraction.jsonl    (6 examples)
```

### Step 2: Expand the dataset with public data
```python
# scripts/expand_dataset.py — run after generate-dataset.js
from datasets import load_dataset
import json

# Load MedDialog
print("Loading MedDialog...")
dialog = load_dataset("medical_dialog", "en", split="train")

intake_lines = []
for ex in dialog:
    # Convert to chat format
    msgs = [{"role": "system", "content": "You are Medi, a warm caring medical intake nurse."}]
    utterances = ex.get("utterances", [])
    for i, utt in enumerate(utterances[:20]):  # cap at 20 turns
        role = "user" if i % 2 == 0 else "assistant"
        msgs.append({"role": role, "content": utt})
    intake_lines.append(json.dumps({"messages": msgs}))

with open("training_data/intake_expanded.jsonl", "w") as f:
    f.write("\n".join(intake_lines[:50000]))  # first 50k

print(f"✅ Wrote {len(intake_lines[:50000])} intake examples")
```

### Step 3: Install training dependencies
```bash
# On Linux/Mac with NVIDIA GPU:
pip install unsloth torch transformers datasets trl peft bitsandbytes accelerate

# On Mac M1/M2 (Apple Silicon):
pip install torch transformers datasets trl peft accelerate
# Note: bitsandbytes not supported on Mac — use --no-quantize flag

# On Google Colab (recommended for free GPU):
# Just run train.py — it auto-installs everything
```

### Step 4: Run training
```bash
# Fine-tune on intake conversations (Layer 1)
python3 scripts/train.py --task intake --epochs 3

# Fine-tune on clinical reasoning (Layer 5)
python3 scripts/train.py --task reasoning --epochs 3

# Fine-tune both (recommended — shared model)
python3 scripts/train.py --task all --epochs 3

# Custom settings:
python3 scripts/train.py \
  --task all \
  --base-model unsloth/llama-3-8b-Instruct-bnb-4bit \
  --epochs 5 \
  --batch-size 4 \
  --lr 1e-4
```

**Training time estimates:**
| Dataset size | RTX 4090 | RTX 3080 | Google Colab T4 |
|-------------|----------|----------|-----------------|
| 6 examples  | ~2 min   | ~3 min   | ~5 min |
| 1,000 examples | ~20 min | ~35 min | ~60 min |
| 50,000 examples | ~8 hrs | ~14 hrs | ~24 hrs |

### Step 5: Serve your model

#### Option A: Ollama (easiest)
```bash
# Install Ollama: https://ollama.ai

# Create model from your fine-tuned weights
cd models/medimind-intake
ollama create medimind-intake -f Modelfile

# Verify it works
ollama run medimind-intake "Hello, I'm a patient with chest pain."

# Serve (runs on http://localhost:11434)
ollama serve
```

#### Option B: Python server (more control)
```bash
python3 scripts/serve.py \
  --model ./models/medimind-intake/merged \
  --port 11434

# With 4-bit quantization (saves VRAM):
python3 scripts/serve.py \
  --model ./models/medimind-intake/merged \
  --quantize
```

#### Option C: vLLM (production, highest performance)
```bash
pip install vllm
python3 -m vllm.entrypoints.openai.api_server \
  --model ./models/medimind-intake/merged \
  --port 11434 \
  --dtype float16
```

### Step 6: Connect to MediMind
```bash
# In .env (in the medimind-next directory):
CUSTOM_MODEL_URL=http://localhost:11434/v1
CUSTOM_MODEL_NAME=medimind-intake
USE_CUSTOM_MODEL=true

# Restart the Next.js server:
npm run dev
```

The app will now automatically route all AI calls to your fine-tuned model. The report will show **"Model source: custom-finetuned"** in the transparency section.

---

## Google Colab Training (Free GPU)

If you don't have a GPU, use Google Colab's free T4:

```python
# Paste this in a Colab notebook cell:

# Mount Drive to save your model
from google.colab import drive
drive.mount('/content/drive')

# Clone your project (or upload the scripts)
!git clone https://your-repo-url.git medimind
%cd medimind

# Generate dataset
!node scripts/generate-dataset.js

# Install and train
!pip install -q unsloth trl datasets
!python3 scripts/train.py --task intake --epochs 3

# Copy model to Drive for persistence
!cp -r models/medimind-intake /content/drive/MyDrive/medimind-model
```

---

## Dataset Quality Tips

The most important factor in fine-tuning quality is **data quality over quantity**.

### For intake conversations (Layer 1):
- Each conversation should cover all 12 intake steps
- Include diverse conditions: respiratory, cardiac, GI, neurological, musculoskeletal, psychiatric
- Include demographic variety: age 5–85, male/female, comorbidities
- Include urgent/non-urgent cases in ~30/70 ratio
- 200–500 high-quality conversations beats 10,000 generic ones

### For clinical reasoning (Layer 5):
- Each example needs: structured input JSON → reasoning JSON output
- Include ICD-10 codes for each differential
- Include "against" features — this improves calibration
- Include 3–5 differentials per case minimum
- Include red flag cases where urgency is IMMEDIATE

### Signs your model is training well:
- Training loss drops consistently across epochs (aim for < 0.5)
- Generated conversations feel natural and empathetic
- Model correctly asks follow-up questions based on context (e.g., chest pain → asks about arm radiation)
- Generated reports include ICD-10 codes and proper clinical language

---

## Model Architecture Diagram

```
Patient Types Message
        │
        ▼
┌────────────────────┐
│  YOUR FINE-TUNED   │  ← LLaMA 3 8B (or Mistral 7B)
│  INTAKE MODEL      │    fine-tuned on medical dialog
│  (Layer 1)         │    + your intake_conversations.jsonl
└────────────────────┘
        │  INTAKE_COMPLETE
        ▼
┌────────────────────┐
│  PATTERN           │  ← Same fine-tuned model OR Groq
│  EXTRACTION        │    (Layer 2 — JSON extraction)
│  (Layer 2)         │
└────────────────────┘
        │
        ▼
┌────────────────────┐
│  RED FLAG ENGINE   │  ← Pure rule-based (no LLM)
│  (Layer 3)         │    Deterministic & always runs
└────────────────────┘
        │
        ▼
┌────────────────────┐
│  RISK SCORING      │  ← Pure algorithmic (no LLM)
│  (Layer 4)         │    Score 0–200
└────────────────────┘
        │
        ▼
┌────────────────────┐
│  YOUR FINE-TUNED   │  ← Same LLaMA model
│  REASONING MODEL   │    fine-tuned on clinical_reasoning.jsonl
│  (Layer 5)         │    + MedQA + PubMedQA
└────────────────────┘
        │
        ▼
┌────────────────────┐
│  REPORT ASSEMBLY   │  ← Pure code (no LLM)
│  (Layer 6)         │
└────────────────────┘
```

---

## Troubleshooting

| Problem | Solution |
|---------|----------|
| CUDA out of memory | Add `--quantize` flag, reduce `--batch-size` to 1 |
| Model generating gibberish | Reduce `--lr` to `5e-5`, increase `--grad-accum` |
| Loss not decreasing | Check dataset format — messages must be proper chat format |
| Ollama not finding model | Run `ollama list` — model name must match `CUSTOM_MODEL_NAME` |
| Next.js not using custom model | Check `USE_CUSTOM_MODEL=true` in `.env`, restart server |
| Mac M1 training fails | Remove `--quantize`, install without bitsandbytes |
