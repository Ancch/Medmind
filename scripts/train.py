#!/usr/bin/env python3
"""
scripts/train.py
════════════════════════════════════════════════════════════════════════
MEDIMIND MODEL FINE-TUNING SCRIPT
Fine-tunes LLaMA 3 (or Mistral) on your medical intake dataset
using LoRA (Low-Rank Adaptation) — works on a single consumer GPU (RTX 3080/4090)

Requirements (auto-installed):
  pip install unsloth torch transformers datasets trl peft bitsandbytes accelerate

Usage:
  python3 scripts/train.py                    # Fine-tune on intake conversations
  python3 scripts/train.py --task reasoning   # Fine-tune on clinical reasoning
  python3 scripts/train.py --task all         # Fine-tune both (recommended)

After training:
  1. Your model is saved to ./models/medimind-{task}/
  2. Start serving: ollama create medimind -f models/medimind-intake/Modelfile
     OR: python3 scripts/serve.py
  3. In .env set: CUSTOM_MODEL_URL=http://localhost:11434/v1 USE_CUSTOM_MODEL=true
════════════════════════════════════════════════════════════════════════
"""

import os, sys, json, argparse
from pathlib import Path

# ── Parse args ─────────────────────────────────────────────────────────
parser = argparse.ArgumentParser()
parser.add_argument('--task', default='intake', choices=['intake','reasoning','all'])
parser.add_argument('--base-model', default='unsloth/llama-3-8b-Instruct-bnb-4bit')
parser.add_argument('--epochs', type=int, default=3)
parser.add_argument('--batch-size', type=int, default=2)
parser.add_argument('--grad-accum', type=int, default=4)
parser.add_argument('--lr', type=float, default=2e-4)
parser.add_argument('--max-seq-len', type=int, default=2048)
parser.add_argument('--output-dir', default='./models')
args = parser.parse_args()

DATA_DIR   = Path('./training_data')
OUTPUT_DIR = Path(args.output_dir)
OUTPUT_DIR.mkdir(exist_ok=True)

# ── Install deps ────────────────────────────────────────────────────────
def install_deps():
    print("📦 Installing dependencies...")
    os.system("pip install -q unsloth torch transformers datasets trl peft bitsandbytes accelerate")

# ── Load dataset ────────────────────────────────────────────────────────
def load_jsonl(path):
    data = []
    with open(path, 'r') as f:
        for line in f:
            if line.strip():
                data.append(json.loads(line))
    return data

def format_conversation(example, tokenizer):
    """Convert conversation to a single training string."""
    msgs = example.get('messages', [])
    text = tokenizer.apply_chat_template(msgs, tokenize=False, add_generation_prompt=False)
    return { 'text': text }

# def get_dataset_path(task):
#     mapping = {
#         'intake':    DATA_DIR / 'intake_conversations.jsonl',
#         'reasoning': DATA_DIR / 'clinical_reasoning.jsonl',
#     }
#     return mapping[task]

def get_dataset_paths(task):
    if task == 'intake':
        return [
            DATA_DIR / 'intake_conversations.jsonl',
            DATA_DIR / 'hf_Intelligent-Internet_ChatDoctor-RL_intake.jsonl',
            DATA_DIR / 'intake_expanded.jsonl'
        ]
    if task == 'reasoning':
        return [
            DATA_DIR / 'clinical_reasoning.jsonl',
            DATA_DIR / 'hf_ChatDoctor_reasoning.jsonl'
        ]
# ── Training function ───────────────────────────────────────────────────
def train(task):
    print(f"\n{'='*60}")
    print(f"🏥 MediMind Fine-Tuning: {task.upper()}")
    print(f"Base model: {args.base_model}")
    print(f"Epochs: {args.epochs} | Batch: {args.batch_size} | LR: {args.lr}")
    print(f"{'='*60}\n")

    try:
        from unsloth import FastLanguageModel
        from trl import SFTTrainer
        from transformers import TrainingArguments
        from datasets import Dataset
    except ImportError:
        print("❌ Dependencies not installed. Running: pip install unsloth trl datasets")
        install_deps()
        from unsloth import FastLanguageModel
        from trl import SFTTrainer
        from transformers import TrainingArguments
        from datasets import Dataset

    # ── 1. Load base model with 4-bit quantisation ──────────────────────
    print("⬇ Loading base model (4-bit quantised)...")
    model, tokenizer = FastLanguageModel.from_pretrained(
        model_name    = args.base_model,
        max_seq_length= args.max_seq_len,
        dtype         = None,        # Auto-detect
        load_in_4bit  = True,        # QLoRA — saves VRAM
    )

    # ── 2. Add LoRA adapters ────────────────────────────────────────────
    print("🔧 Adding LoRA adapters...")
    model = FastLanguageModel.get_peft_model(
        model,
        r                = 16,              # LoRA rank — higher = more params, better quality
        target_modules   = ["q_proj","k_proj","v_proj","o_proj","gate_proj","up_proj","down_proj"],
        lora_alpha       = 16,
        lora_dropout     = 0,
        bias             = "none",
        use_gradient_checkpointing = "unsloth",
        random_state     = 42,
        use_rslora       = False,
    )
    print(f"   Trainable parameters: {model.num_parameters(only_trainable=True):,}")
    print(f"   Total parameters:     {model.num_parameters():,}")

    # ── 3. Load and format dataset ──────────────────────────────────────
    dataset_path = get_dataset_path(task)
    if not dataset_path.exists():
        print(f"❌ Dataset not found: {dataset_path}")
        print(f"   Run: node scripts/generate-dataset.js")
        sys.exit(1)

    raw_data = load_jsonl(dataset_path)
    print(f"\n📊 Loaded {len(raw_data)} training examples from {dataset_path.name}")

    formatted = [format_conversation(ex, tokenizer) for ex in raw_data]
    dataset = Dataset.from_list(formatted)

    # ── 4. Training arguments ───────────────────────────────────────────
    output_path = OUTPUT_DIR / f"medimind-{task}"
    training_args = TrainingArguments(
        output_dir              = str(output_path),
        num_train_epochs        = args.epochs,
        per_device_train_batch_size = args.batch_size,
        gradient_accumulation_steps = args.grad_accum,
        learning_rate           = args.lr,
        lr_scheduler_type       = "cosine",
        warmup_ratio            = 0.1,
        optim                   = "adamw_8bit",
        fp16                    = not __import__('torch').cuda.is_bf16_supported(),
        bf16                    = __import__('torch').cuda.is_bf16_supported(),
        logging_steps           = 10,
        save_steps              = 50,
        save_total_limit        = 2,
        evaluation_strategy     = "no",
        load_best_model_at_end  = False,
        seed                    = 42,
        report_to               = "none",
    )

    # ── 5. Train ────────────────────────────────────────────────────────
    print(f"\n🚀 Starting training...")
    trainer = SFTTrainer(
        model        = model,
        tokenizer    = tokenizer,
        train_dataset= dataset,
        dataset_text_field = "text",
        max_seq_length     = args.max_seq_len,
        dataset_num_proc   = 2,
        packing          = False,
        args             = training_args,
    )

    trainer_stats = trainer.train()
    print(f"\n✅ Training complete!")
    print(f"   Training loss: {trainer_stats.training_loss:.4f}")
    print(f"   Time: {trainer_stats.metrics['train_runtime']:.0f}s")

    # ── 6. Save model ────────────────────────────────────────────────────
    print(f"\n💾 Saving model to {output_path}...")
    model.save_pretrained(str(output_path))
    tokenizer.save_pretrained(str(output_path))

    # Save merged model (no LoRA adapters — easier to serve)
    merged_path = output_path / "merged"
    print(f"💾 Saving merged model to {merged_path}...")
    model.save_pretrained_merged(str(merged_path), tokenizer, save_method="merged_16bit")

    # Generate Ollama Modelfile
    modelfile_content = f"""FROM ./merged
PARAMETER stop "<|eot_id|>"
PARAMETER temperature 0.3
PARAMETER num_predict 1024
SYSTEM "{get_system_prompt(task)}"
"""
    (output_path / "Modelfile").write_text(modelfile_content)
    print(f"📄 Ollama Modelfile written to {output_path}/Modelfile")

    print(f"\n{'='*60}")
    print(f"✅ Done! Your fine-tuned model is at: {output_path}")
    print(f"\n🚀 To serve with Ollama:")
    print(f"   cd {output_path}")
    print(f"   ollama create medimind-{task} -f Modelfile")
    print(f"   ollama serve")
    print(f"\n🔧 Then in .env:")
    print(f"   CUSTOM_MODEL_URL=http://localhost:11434/v1")
    print(f"   CUSTOM_MODEL_NAME=medimind-{task}")
    print(f"   USE_CUSTOM_MODEL=true")
    print(f"{'='*60}\n")

    return output_path

def get_system_prompt(task):
    if task == 'intake':
        return "You are Medi, a warm caring AI medical intake nurse. Conduct patient intake naturally and empathetically, one question at a time."
    return "You are an expert clinical decision support AI. Generate structured clinical reasoning reports in valid JSON format."

# ── Entry point ─────────────────────────────────────────────────────────
if __name__ == '__main__':
    if args.task == 'all':
        train('intake')
        train('reasoning')
    else:
        train(args.task)
