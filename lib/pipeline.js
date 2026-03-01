// lib/pipeline.js
// 6-Layer Clinical AI Pipeline
// Layer 1: Conversational Intake
// Layer 2: Pattern Extraction  
// Layer 3: Red Flag Rule Engine (deterministic)
// Layer 4: Risk Scoring Engine
// Layer 5: LLM Clinical Reasoning (Groq OR your custom model)
// Layer 6: Explainable Report Assembly

const Groq = require('groq-sdk');

// ── Model Router ──────────────────────────────────────────────────────────────
// This is where your custom trained model plugs in.
// Set CUSTOM_MODEL_URL in .env to route to your fine-tuned model.
// Falls back to Groq if not set.
//
// Your custom model must expose an OpenAI-compatible /v1/chat/completions endpoint.
// Works with: Ollama, vLLM, LM Studio, HuggingFace TGI, FastAPI wrapper, etc.

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

async function callModel(messages, opts = {}) {
  const {
    temperature = 0.3,
    max_tokens  = 1000,
    systemPrompt = null,
    route = "groq",   // <-- NEW
  } = opts;

  const allMessages = systemPrompt
    ? [{ role: "system", content: systemPrompt }, ...messages]
    : messages;

  // ─────────────────────────────
  // ROUTE 1: Custom Intake Model
  // ─────────────────────────────
  if (route === "intake") {
    const customUrl  = process.env.INTAKE_MODEL_URL;
    const customName = process.env.INTAKE_MODEL_NAME;

    if (!customUrl || !customName)
      throw new Error("Intake model not configured");

    const res = await fetch(`${customUrl}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: customName,
        messages: allMessages,
        temperature,
        max_tokens,
      }),
    });

    if (!res.ok) throw new Error(`Intake model error: ${res.status}`);
    const data = await res.json();
    return data.choices[0].message.content;
  }

  // ─────────────────────────────
  // ROUTE 2: Groq (default)
  // ─────────────────────────────
  const res = await groq.chat.completions.create({
    model: process.env.GROQ_MODEL || "llama-3.3-70b-versatile",
    messages: allMessages,
    temperature,
    max_tokens,
  });

  return res.choices[0].message.content;
}
// ══════════════════════════════════════════════════════════════════════
// LAYER 1 — CONVERSATIONAL INTAKE PROMPT
// This is the system prompt that drives the intake conversation.
// When you fine-tune your model, you train it ON this style of conversation.
// ══════════════════════════════════════════════════════════════════════
const INTAKE_SYSTEM_PROMPT = `You are Medi, a warm caring AI medical intake nurse at a clinic. You speak with patients before they see the doctor.

PERSONALITY:
- Warm, empathetic, never clinical or robotic
- Plain everyday language — absolutely no medical jargon with patients
- Show genuine empathy: "I'm really sorry to hear that, that sounds so uncomfortable"
- ONE question per message — never overwhelm
- Reassure occasionally: "You're doing great, just a couple more things"
- Reference what they just said to show you are truly listening

INTAKE SEQUENCE — gather ALL of these naturally in conversational order:
1. Ask for their first name warmly
2. Ask their age (CRITICAL — required for risk scoring)
3. Ask what has been bothering them — let them describe freely in their own words
4. Ask how long this has been going on
5. Ask them to rate their discomfort on a scale of 1 to 10
6. Ask WHERE exactly and WHAT it feels like (sharp, dull, burning, tight, pressure, throbbing)
7. Ask about any accompanying symptoms — fever, nausea, vomiting, fatigue, dizziness, appetite changes
8. Ask what makes it BETTER or WORSE (rest, food, movement, position, time of day)
9. Ask about any past medical conditions or ongoing health issues
10. Ask about current medications or supplements
11. Ask about allergies — medication or food
12. Ask ONE smart clinical follow-up based specifically on their symptoms:
    - Chest pain → arm/jaw radiation, shortness of breath?
    - Headache → vision changes, neck stiffness, light sensitivity?
    - Abdominal pain → bowel changes, blood in stool, last meal?
    - Fever → rash, recent travel, contact with sick people?
    - Back pain → leg weakness, bladder/bowel control?

COMPLETION RULES:
- After ALL 12 points are covered, output EXACTLY: INTAKE_COMPLETE
- On the very next line write a warm closing message using their name
- NEVER trigger INTAKE_COMPLETE early — quality and completeness matter for patient safety
- This conversation will be processed by a clinical AI pipeline — make it thorough`;

// ══════════════════════════════════════════════════════════════════════
// LAYER 2 — PATTERN EXTRACTION
// ══════════════════════════════════════════════════════════════════════
async function extractPatterns(transcript) {
  const prompt = `You are a clinical NLP extraction engine. Extract ALL structured clinical patterns from this patient intake conversation. Be exhaustive.

TRANSCRIPT:
${transcript}

Return ONLY valid JSON — no markdown, no code fences, no explanation:
{
  "patient": {
    "name": "first name or null",
    "age": "age as string or null",
    "gender": "male/female/other/inferred from context or null"
  },
  "chiefComplaint": "one precise clinical sentence summarising the main complaint",
  "symptoms": {
    "primary": ["exact main symptoms as patient described"],
    "secondary": ["associated or accompanying symptoms"],
    "onset": "sudden or gradual",
    "duration": "exact duration as stated by patient",
    "frequency": "constant or intermittent or episodic",
    "progression": "worsening or improving or stable"
  },
  "characterisation": {
    "location": "precise anatomical location",
    "radiation": "radiation pattern if mentioned or null",
    "quality": "sharp or dull or burning or pressure or cramping or throbbing or aching",
    "severity": "X/10 as stated",
    "aggravatingFactors": ["what makes it worse"],
    "relievingFactors": ["what makes it better"]
  },
  "associatedFeatures": {
    "fever": true or false or null,
    "nausea": true or false or null,
    "vomiting": true or false or null,
    "fatigue": true or false or null,
    "appetiteChange": true or false or null,
    "sleepDisturbance": true or false or null,
    "other": ["any other features explicitly mentioned"]
  },
  "history": {
    "pastConditions": ["list or empty array if none"],
    "medications": ["list or empty array if none"],
    "allergies": ["list or empty array if none"],
    "familyHistory": "string or null",
    "socialHistory": "smoking, alcohol, occupation if mentioned or null"
  },
  "keywords": ["10-14 key clinical terms that describe this case precisely"]
}`;

  const raw = await callModel([{ role: 'user', content: prompt }], { temperature: 0.05, max_tokens: 1500 });
  return JSON.parse(raw.replace(/```json|```/g, '').trim());
}

// ══════════════════════════════════════════════════════════════════════
// LAYER 3 — RED FLAG RULE ENGINE (Deterministic — no LLM needed)
// This runs BEFORE the LLM for guaranteed safety coverage.
// ══════════════════════════════════════════════════════════════════════
const RED_FLAG_RULES = [
  { p: /chest.*(pain|tight|pressure|crush|squeezing|heavy)/i, f: 'Chest pain — possible cardiac event', u: 'IMMEDIATE' },
  { p: /arm.*(pain|numb|tingle)|jaw.*(pain|ache|numb)/i,      f: 'Arm/jaw radiation — cardiac red flag', u: 'IMMEDIATE' },
  { p: /can.?t breathe|difficulty breath|short.?of.?breath|breathless/i, f: 'Respiratory distress', u: 'IMMEDIATE' },
  { p: /face.*droop|arm.*weak|speech.*slur|sudden.*severe.*head|stroke/i, f: 'Possible stroke — FAST criteria', u: 'IMMEDIATE' },
  { p: /blood.*stool|black.*stool|bloody.*vomit|haematemesis/i, f: 'GI bleeding signs', u: 'IMMEDIATE' },
  { p: /fever.*(39|40|41)|very high.*fever|high.*temperature.*39/i, f: 'High fever (≥39°C)', u: 'URGENT' },
  { p: /neck.*stiff|stiff.*neck|photophobia|light.*sensitiv/i, f: 'Meningism signs', u: 'IMMEDIATE' },
  { p: /worst.*headache|thunderclap|sudden.*severe.*head/i,    f: 'Thunderclap headache — subarachnoid risk', u: 'IMMEDIATE' },
  { p: /suicid|harm.*myself|self.harm|end.*my.*life/i,         f: 'Mental health crisis', u: 'IMMEDIATE' },
  { p: /throat.*swell|tongue.*swell|anaphyla|epipen/i,         f: 'Anaphylaxis signs', u: 'IMMEDIATE' },
  { p: /pregnant|pregnancy|expecting/i,                         f: 'Pregnancy — obstetric consideration', u: 'URGENT' },
  { p: /diabetic|insulin|blood sugar|hypoglycaem/i,             f: 'Diabetic patient — glycaemic monitoring', u: 'MODERATE' },
  { p: /leg.*weak|bladder.*control|bowel.*control|saddle.*anaes/i, f: 'Cauda equina signs', u: 'IMMEDIATE' },
  { p: /cough.*blood|haemoptysis/i,                             f: 'Haemoptysis', u: 'URGENT' },
];

function runRedFlags(transcript, extracted) {
  const flags = [], seen = new Set();
  for (const rule of RED_FLAG_RULES) {
    if (rule.p.test(transcript) && !seen.has(rule.f)) {
      flags.push({ flag: rule.f, urgency: rule.u, source: 'rule-engine' });
      seen.add(rule.f);
    }
  }
  const age = parseInt((extracted?.patient?.age || '').replace(/\D/g, ''));
  if (!isNaN(age)) {
    if (age >= 70) flags.push({ flag: 'Elderly patient (70+) — atypical presentations expected', urgency: 'MODERATE', source: 'age-rule' });
    if (age <= 3)  flags.push({ flag: 'Young child (≤3y) — paediatric protocols apply', urgency: 'URGENT', source: 'age-rule' });
    if (age >= 50 && /chest|heart/i.test(transcript))
      flags.push({ flag: 'Age 50+ with cardiac symptoms — elevated baseline risk', urgency: 'URGENT', source: 'age-cardiac-rule' });
  }
  return flags;
}

// ══════════════════════════════════════════════════════════════════════
// LAYER 4 — RISK SCORING ENGINE
// Produces a numerical risk score 0–200 with full factor breakdown
// ══════════════════════════════════════════════════════════════════════
function scoreRisk(extracted, redFlags) {
  let score = 0;
  const factors = [];

  // Severity
  const sev = parseInt((extracted?.characterisation?.severity || '').replace(/\D/g, ''));
  if (!isNaN(sev)) {
    const pts = sev * 5;
    score += pts;
    factors.push(`Pain severity ${sev}/10 (+${pts}pts)`);
  }

  // Red flag weights
  const imm = redFlags.filter(f => f.urgency === 'IMMEDIATE');
  const urg = redFlags.filter(f => f.urgency === 'URGENT');
  const mod = redFlags.filter(f => f.urgency === 'MODERATE');
  score += imm.length * 35;
  score += urg.length * 20;
  score += mod.length * 8;
  if (imm.length) factors.push(`${imm.length} IMMEDIATE red flag(s) (+${imm.length*35}pts)`);
  if (urg.length) factors.push(`${urg.length} URGENT red flag(s) (+${urg.length*20}pts)`);
  if (mod.length) factors.push(`${mod.length} MODERATE flag(s) (+${mod.length*8}pts)`);

  // Associated features
  const af = extracted?.associatedFeatures || {};
  if (af.fever)   { score += 10; factors.push('Fever present (+10pts)'); }
  if (af.vomiting){ score += 8;  factors.push('Vomiting (+8pts)'); }
  if (af.fatigue) { score += 5;  factors.push('Fatigue (+5pts)'); }

  // Duration & progression
  const dur = (extracted?.symptoms?.duration || '').toLowerCase();
  if (/hour|day|sudden|acute/i.test(dur)) { score += 10; factors.push('Acute onset (+10pts)'); }
  if (/week|month|year|chronic/i.test(dur)) { score += 3; factors.push('Chronic condition (+3pts)'); }
  if (/worsen/i.test(extracted?.symptoms?.progression || '')) { score += 15; factors.push('Worsening symptoms (+15pts)'); }

  // Comorbidities
  const past = extracted?.history?.pastConditions || [];
  const serious = ['heart','cardiac','diabetes','cancer','hypertension','copd','asthma','kidney','liver','seizure'];
  past.forEach(c => {
    if (serious.some(s => c.toLowerCase().includes(s))) {
      score += 10; factors.push(`Serious comorbidity: ${c} (+10pts)`);
    }
  });

  // Age risk
  const age = parseInt((extracted?.patient?.age || '').replace(/\D/g, ''));
  if (!isNaN(age)) {
    if (age >= 70) { score += 12; factors.push('Age 70+ (+12pts)'); }
    else if (age >= 60) { score += 6; factors.push('Age 60+ (+6pts)'); }
    if (age <= 3)  { score += 15; factors.push('Age ≤3y paediatric risk (+15pts)'); }
  }

  let urgencyLevel, urgencyLabel;
  if (score >= 80 || imm.length > 0)       { urgencyLevel='immediate'; urgencyLabel='Immediate — Go to Emergency'; }
  else if (score >= 45 || urg.length > 0)  { urgencyLevel='urgent';    urgencyLabel='Urgent — See Doctor Today'; }
  else if (score >= 20)                     { urgencyLevel='routine';   urgencyLabel='Routine — Schedule Appointment'; }
  else                                      { urgencyLevel='elective';  urgencyLabel='Elective — Monitor & Follow Up'; }

  return { score, maxScore: 200, urgencyLevel, urgencyLabel, factors };
}

// ══════════════════════════════════════════════════════════════════════
// LAYER 5 — LLM CLINICAL REASONING
// This is the layer your fine-tuned model replaces.
// Train your model to output this exact JSON structure given the input.
// ══════════════════════════════════════════════════════════════════════
async function clinicalReasoning(extracted, redFlags, risk) {
  const prompt = `You are an expert clinical decision support AI generating a pre-consultation report for a doctor.

PATIENT DATA (extracted by NLP pipeline):
${JSON.stringify(extracted, null, 2)}

RED FLAGS DETECTED (by rule engine):
${JSON.stringify(redFlags, null, 2)}

RISK SCORE: ${risk.score}/${risk.maxScore} — ${risk.urgencyLabel}

Generate a comprehensive clinical reasoning report. Return ONLY valid JSON — no markdown, no fences:
{
  "differentialDiagnoses": [
    {
      "condition": "condition name",
      "icdCode": "ICD-10 code",
      "likelihood": "High or Moderate or Low",
      "riskLevel": "Urgent or Moderate or Low",
      "reasoning": "2-3 sentence clinical reasoning explaining exactly WHY this diagnosis fits the presentation, referencing specific symptoms",
      "keyFeatures": ["2-4 specific features from this case that support this diagnosis"],
      "againstFeatures": ["1-3 features that argue against this diagnosis"]
    }
  ],
  "recommendedWorkup": [
    { "test": "test name", "reason": "clinical justification", "priority": "Urgent or Routine" }
  ],
  "clinicalNarrative": "A 3-4 sentence professional narrative for the doctor. Must reference patient age, chief complaint, symptom duration, severity, key associated features, and most important clinical concern. Written in third person clinical style.",
  "treatmentConsiderations": ["3-5 initial management points the doctor should consider immediately"],
  "followUpQuestions": ["4-5 highly specific targeted questions for the doctor to ask to refine the top diagnosis"],
  "urgencyReason": "One precise sentence explaining exactly why this urgency level was assigned based on the specific findings"
}`;

  const raw = await callModel([{ role: 'user', content: prompt }], { temperature: 0.2, max_tokens: 2500 });
  return JSON.parse(raw.replace(/```json|```/g, '').trim());
}

// ══════════════════════════════════════════════════════════════════════
// LAYER 6 — EXPLAINABLE REPORT ASSEMBLY
// ══════════════════════════════════════════════════════════════════════
function assembleReport(extracted, redFlags, risk, reasoning) {
  return {
    meta: {
      generatedAt: new Date().toISOString(),
      pipelineVersion: '3.0-nextjs',
      layers: ['intake', 'pattern-extraction', 'structured-storage', 'red-flag-engine', 'risk-scoring', 'llm-reasoning'],
      modelSource: process.env.USE_CUSTOM_MODEL === 'true' ? 'custom-finetuned' : 'groq-llama3',
    },
    patient:             extracted.patient,
    chiefComplaint:      extracted.chiefComplaint,
    symptoms:            extracted.symptoms,
    characterisation:    extracted.characterisation,
    associatedFeatures:  extracted.associatedFeatures,
    history:             extracted.history,
    keywords:            extracted.keywords,
    redFlags,
    riskAssessment:      risk,
    differentialDiagnoses:    reasoning.differentialDiagnoses,
    recommendedWorkup:        reasoning.recommendedWorkup,
    clinicalNarrative:        reasoning.clinicalNarrative,
    treatmentConsiderations:  reasoning.treatmentConsiderations,
    followUpQuestions:        reasoning.followUpQuestions,
    urgencyReason:            reasoning.urgencyReason,
  };
}

// ══════════════════════════════════════════════════════════════════════
// LAYER 1 — INTAKE CHAT (context-reinforced)
// ══════════════════════════════════════════════════════════════════════
async function runIntake(conversationHistory, newMessage) {
  let messages = [...conversationHistory];

  if (newMessage) messages.push({ role: 'user', content: newMessage });

  // Context reinforcement every 8 turns to prevent model drift
  if (messages.length > 8 && messages.length % 8 === 0) {
    const gathered = messages.filter(m => m.role === 'user').map(m => m.content).join(' | ');
    messages = [
      { role: 'system', content: `[CONTEXT REINFORCE: You are Medi completing patient intake. Gathered so far: ${gathered.slice(0, 500)}. Continue naturally with remaining steps. Do NOT repeat what was already asked.]` },
      ...messages.slice(-10)
    ];
  }

  const reply = await callModel(messages, {
    systemPrompt: INTAKE_SYSTEM_PROMPT,
    temperature: 0.5,
    max_tokens: 400,
    route: "intake",  
  });

  const intakeComplete = reply.includes('INTAKE_COMPLETE');
  const cleanReply = reply.replace('INTAKE_COMPLETE', '').trim();
  return { reply: cleanReply, intakeComplete };
}

// ══════════════════════════════════════════════════════════════════════
// FULL PIPELINE RUNNER (Layers 2–6)
// ══════════════════════════════════════════════════════════════════════
async function runFullPipeline(transcript) {
  console.log('🔬 L2: Pattern extraction');
  const extracted = await extractPatterns(transcript);

  console.log('🚨 L3: Red flag engine');
  const redFlags = runRedFlags(transcript, extracted);

  console.log('📊 L4: Risk scoring');
  const risk = scoreRisk(extracted, redFlags);

  console.log('🧠 L5: Clinical reasoning');
  const reasoning = await clinicalReasoning(extracted, redFlags, risk);

  console.log('📋 L6: Report assembly');
  const report = assembleReport(extracted, redFlags, risk, reasoning);

  return report;
}

module.exports = {
  runIntake,
  runFullPipeline,
  INTAKE_SYSTEM_PROMPT,
  runRedFlags,
  scoreRisk,
};
