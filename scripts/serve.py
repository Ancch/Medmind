#!/usr/bin/env python3
"""
scripts/serve.py
════════════════════════════════════════════════════════════════
MEDIMIND MODEL SERVER
Serves your fine-tuned model via an OpenAI-compatible REST API.
Your Next.js app will call this automatically when USE_CUSTOM_MODEL=true.

Usage:
  python3 scripts/serve.py --model ./models/medimind-intake/merged
  python3 scripts/serve.py --model ./models/medimind-reasoning/merged --port 11435

Then set in .env:
  CUSTOM_MODEL_URL=http://localhost:11434
  CUSTOM_MODEL_NAME=medimind-intake
  USE_CUSTOM_MODEL=true
════════════════════════════════════════════════════════════════
"""

import argparse, json, time, uuid
from pathlib import Path

parser = argparse.ArgumentParser()
parser.add_argument('--model', required=True, help='Path to merged model directory')
parser.add_argument('--port', type=int, default=11434)
parser.add_argument('--host', default='0.0.0.0')
parser.add_argument('--quantize', action='store_true', help='Load in 4-bit (saves VRAM)')
args = parser.parse_args()

print(f"📦 Loading model from {args.model}...")

try:
    from transformers import AutoModelForCausalLM, AutoTokenizer, TextIteratorStreamer
    import torch
    from fastapi import FastAPI, HTTPException
    from fastapi.responses import StreamingResponse
    from pydantic import BaseModel
    from typing import Optional, List
    import uvicorn
except ImportError:
    print("Installing dependencies...")
    import os
    os.system("pip install fastapi uvicorn transformers torch pydantic")
    from transformers import AutoModelForCausalLM, AutoTokenizer
    import torch
    from fastapi import FastAPI, HTTPException
    from pydantic import BaseModel
    from typing import Optional, List
    import uvicorn

# Load model
tokenizer = AutoTokenizer.from_pretrained(args.model)

if args.quantize:
    from transformers import BitsAndBytesConfig
    bnb = BitsAndBytesConfig(load_in_4bit=True, bnb_4bit_compute_dtype=torch.float16)
    model = AutoModelForCausalLM.from_pretrained(args.model, quantization_config=bnb, device_map='auto')
else:
    model = AutoModelForCausalLM.from_pretrained(args.model, torch_dtype=torch.float16, device_map='auto')

model.eval()
print(f"✅ Model loaded | Device: {next(model.parameters()).device}")

# FastAPI app
app = FastAPI(title="MediMind Model Server", version="1.0")

class Message(BaseModel):
    role: str
    content: str

class ChatRequest(BaseModel):
    model: str = "medimind"
    messages: List[Message]
    temperature: float = 0.3
    max_tokens: int = 1024
    stream: bool = False

@app.get("/")
def root():
    return {"status":"ok","model":args.model,"version":"medimind-1.0"}

@app.get("/v1/models")
def list_models():
    return {"object":"list","data":[{"id":"medimind","object":"model","created":int(time.time())}]}

@app.post("/v1/chat/completions")
def chat_completion(req: ChatRequest):
    msgs = [{"role": m.role, "content": m.content} for m in req.messages]

    # Tokenize
    text = tokenizer.apply_chat_template(msgs, tokenize=False, add_generation_prompt=True)
    inputs = tokenizer(text, return_tensors="pt").to(model.device)

    # Generate
    with torch.no_grad():
        outputs = model.generate(
            **inputs,
            max_new_tokens=req.max_tokens,
            temperature=req.temperature,
            do_sample=req.temperature > 0,
            pad_token_id=tokenizer.eos_token_id,
        )

    # Decode
    new_tokens = outputs[0][inputs['input_ids'].shape[1]:]
    reply = tokenizer.decode(new_tokens, skip_special_tokens=True)

    return {
        "id": f"chatcmpl-{uuid.uuid4().hex[:8]}",
        "object": "chat.completion",
        "created": int(time.time()),
        "model": req.model,
        "choices": [{"index":0,"message":{"role":"assistant","content":reply},"finish_reason":"stop"}],
        "usage": {"prompt_tokens":inputs['input_ids'].shape[1],"completion_tokens":len(new_tokens),"total_tokens":inputs['input_ids'].shape[1]+len(new_tokens)}
    }

@app.get("/health")
def health():
    return {"status":"healthy","model_loaded":True}

if __name__ == "__main__":
    print(f"\n🚀 MediMind Model Server starting on http://{args.host}:{args.port}")
    print(f"   OpenAI-compatible endpoint: http://localhost:{args.port}/v1/chat/completions")
    print(f"   Set in .env: CUSTOM_MODEL_URL=http://localhost:{args.port}/v1")
    uvicorn.run(app, host=args.host, port=args.port, log_level="warning")
