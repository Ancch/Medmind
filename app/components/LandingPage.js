'use client';
import { Brand, Nav, Rocky } from './Shared';

const S = {
  hero: { flex:1,display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',padding:'52px 24px 28px',textAlign:'center' },
  tag: { display:'inline-flex',alignItems:'center',gap:6,background:'var(--tl)',border:'2px solid var(--t)',borderRadius:20,padding:'5px 14px',fontSize:11,fontWeight:600,color:'var(--t)',marginBottom:20,boxShadow:'var(--shs)' },
  h1: { fontFamily:'Syne,sans-serif',fontSize:50,fontWeight:800,lineHeight:1.05,letterSpacing:-2,marginBottom:16,maxWidth:620 },
  sub: { fontSize:17,color:'var(--mu)',maxWidth:440,lineHeight:1.75,marginBottom:30,fontStyle:'italic' },
  btns: { display:'flex',gap:12,flexWrap:'wrap',justifyContent:'center',marginBottom:12 },
  pipeStrip: { background:'var(--w)',borderTop:'2px solid var(--b)',borderBottom:'2px solid var(--b)',padding:'20px 24px',overflowX:'auto' },
  pipeSteps: { display:'flex',alignItems:'center',justifyContent:'center',minWidth:680 },
  ps: { display:'flex',flexDirection:'column',alignItems:'center',gap:5,flex:1 },
  pd: { width:38,height:38,border:'2px solid var(--b)',borderRadius:'50%',display:'flex',alignItems:'center',justifyContent:'center',fontSize:16,boxShadow:'var(--shs)',background:'var(--w)' },
  pl: { fontSize:10,fontWeight:600,textAlign:'center',color:'var(--b)',maxWidth:68,lineHeight:1.3 },
  featGrid: { display:'grid',gridTemplateColumns:'repeat(3,1fr)',gap:13,maxWidth:880,width:'100%',margin:'0 auto',padding:'26px 24px 38px' },
  fcard: { background:'var(--w)',border:'2px solid var(--b)',borderRadius:'var(--rad)',padding:19,boxShadow:'var(--shs)',transition:'transform .08s,box-shadow .08s' },
};

const pipeSteps = [
  { icon:'💬', label:'Patient Intake' },
  { icon:'🔍', label:'Pattern Extraction' },
  { icon:'🗄️', label:'Structured Storage' },
  { icon:'🚨', label:'Red Flag Engine' },
  { icon:'📊', label:'Risk Scoring' },
  { icon:'🧠', label:'LLM Reasoning' },
  { icon:'📋', label:'Explainable Report' },
];

const pdColors = ['var(--tl)','#e8f0ff','var(--yl)','var(--rl)','#ede8ff','var(--tl)','var(--tl)'];

const features = [
  { icon:'💬',title:'Natural Conversation',desc:'Describe how you feel in plain words. Medi asks smart follow-ups like a real nurse, gathering everything the doctor needs.' },
  { icon:'🚨',title:'Red Flag Detection',desc:'Deterministic rule engine instantly flags dangerous symptoms — chest pain, stroke signs, high fever — before LLM even runs.' },
  { icon:'📊',title:'Risk Scoring (0–200)',desc:'Every case gets a numerical risk score based on severity, red flags, age, comorbidities, and symptom progression.' },
  { icon:'🧠',title:'Clinical Reasoning',desc:'LLM generates differential diagnoses with ICD-10 codes, reasoning chains, and arguments for and against each condition.' },
  { icon:'📄',title:'Explainable Report',desc:'Every conclusion is traceable — doctors see exactly which layer flagged what and why, with full pipeline transparency.' },
  { icon:'🤖',title:'Custom Model Ready',desc:'Plug in your own fine-tuned model via a simple .env flag. The pipeline routes to your model automatically.' },
];

export default function LandingPage({ onLogin, onSignup }) {
  return (
    <div style={{ minHeight:'100vh',display:'flex',flexDirection:'column' }}>
      <Nav
        left={<Brand />}
        right={<>
          <button className="btn sm" onClick={onLogin}>Log In</button>
          <button className="btn teal sm" onClick={onSignup}>Sign Up Free</button>
        </>}
      />

      <div style={S.hero}>
        <div style={S.tag}>🌿 Built for accessible healthcare</div>
        <h1 style={S.h1}>
          Talk to <span style={{ color:'var(--t)' }}>Medi</span> before<br/>
          you see the <span style={{ color:'var(--bl)' }}>doctor</span>
        </h1>
        <p style={S.sub}>Describe how you're feeling in plain words. Medi listens, asks the right questions, and runs a 6-layer AI pipeline to prepare a clinical report your doctor can act on immediately.</p>
        <div style={S.btns}>
          <button className="btn teal lg" onClick={onSignup}>Get Started Free →</button>
          <button className="btn lg" onClick={onLogin}>I have an account</button>
        </div>
        <p style={{ fontSize:11,color:'var(--mu)' }}>No credit card · No forms · Just talk</p>
      </div>

      {/* Pipeline strip */}
      <div style={S.pipeStrip}>
        <h3 style={{ fontFamily:'Syne,sans-serif',fontSize:12,fontWeight:700,textAlign:'center',color:'var(--mu)',textTransform:'uppercase',letterSpacing:2,marginBottom:16 }}>
          6-Layer AI Clinical Pipeline
        </h3>
        <div style={S.pipeSteps}>
          {pipeSteps.map((step, i) => (
            <div key={i} style={{ display:'flex',alignItems:'center' }}>
              <div style={S.ps}>
                <div style={{ ...S.pd, background: pdColors[i] }}>{step.icon}</div>
                <div style={S.pl}>{step.label}</div>
              </div>
              {i < pipeSteps.length - 1 && (
                <div style={{ fontSize:16,color:'var(--mu)',padding:'0 3px',marginTop:-13 }}>→</div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Features */}
      <div style={S.featGrid}>
        {features.map((f, i) => (
          <div key={i} style={S.fcard}
            onMouseEnter={e => { e.currentTarget.style.transform='translate(-2px,-2px)'; e.currentTarget.style.boxShadow='var(--sh)'; }}
            onMouseLeave={e => { e.currentTarget.style.transform=''; e.currentTarget.style.boxShadow='var(--shs)'; }}
          >
            <div style={{ fontSize:24,marginBottom:9 }}>{f.icon}</div>
            <div style={{ fontFamily:'Syne,sans-serif',fontSize:14,fontWeight:700,marginBottom:4 }}>{f.title}</div>
            <div style={{ fontSize:12,color:'var(--mu)',lineHeight:1.6 }}>{f.desc}</div>
          </div>
        ))}
      </div>

      <Rocky />
    </div>
  );
}
