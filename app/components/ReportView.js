'use client';
import { useEffect } from 'react';

const usc = u => `us-${(u||'routine').toLowerCase()}`;
const uic = u => ({immediate:'🚨',urgent:'⚠️',routine:'✅',elective:'📋'}[(u||'routine').toLowerCase()]||'📋');
const lkc = l => `lk-${l||'Low'}`;
const urgColor = u => ({immediate:'#d42a2a',urgent:'#c97a00',routine:'#0c6b4f',elective:'#1745c4'}[(u||'routine').toLowerCase()]||'#0c6b4f');

function Tag({ children, variant }) {
  const classes = { r:'tg tg-r', g:'tg tg-g', b:'tg tg-b', y:'tg tg-y', default:'tg' };
  return <span className={classes[variant]||classes.default}>{children}</span>;
}

function Pill({ label, value }) {
  if (!value) return null;
  return (
    <div style={{ background:'var(--paper)',border:'1.5px solid #c0cfca',borderRadius:7,padding:'4px 10px',fontSize:11 }}>
      <strong style={{ fontWeight:700,color:'var(--t)',display:'block',fontSize:9,textTransform:'uppercase',letterSpacing:1 }}>{label}</strong>
      {value}
    </div>
  );
}

function Card({ title, full, children }) {
  return (
    <div className={`rc ${full?'full':''}`}>
      <div className="rl">{title}</div>
      {children}
    </div>
  );
}

function RedFlagCard({ flag, urgency, source }) {
  return (
    <div style={{ border:'2px solid var(--r)',borderRadius:'var(--rad)',padding:'9px 12px',marginBottom:7,background:'var(--rl)',boxShadow:'2px 2px 0 var(--r)' }}>
      <div style={{ fontSize:13,fontWeight:600,color:'var(--r)' }}>⚠ {flag}</div>
      <div style={{ fontSize:10,color:'var(--mu)',marginTop:2 }}>{urgency} · {source}</div>
    </div>
  );
}

function DxCard({ dx, index }) {
  const spClass = `sp sp-${(dx.riskLevel||'').toLowerCase()}`;
  return (
    <div className="dxc" style={{ border:'2px solid var(--b)',borderRadius:'var(--rad)',padding:11,marginBottom:8,background:'var(--off)',boxShadow:'var(--shs)' }}
      onMouseEnter={e=>{e.currentTarget.style.transform='translate(-1px,-1px)';e.currentTarget.style.boxShadow='var(--sh)';}}
      onMouseLeave={e=>{e.currentTarget.style.transform='';e.currentTarget.style.boxShadow='var(--shs)';}}
    >
      <div style={{ display:'flex',justifyContent:'space-between',alignItems:'flex-start',marginBottom:6 }}>
        <div>
          <div style={{ fontWeight:700,fontSize:13,fontFamily:'Syne,sans-serif' }}>{index+1}. {dx.condition}</div>
          <div style={{ fontSize:9,color:'var(--mu)',fontFamily:'monospace',marginTop:2 }}>{dx.icdCode}</div>
        </div>
        <div style={{ display:'flex',gap:5,flexShrink:0,marginLeft:9 }}>
          <span className={`sp ${lkc(dx.likelihood)}`}>{dx.likelihood}</span>
          <span className={spClass}>{dx.riskLevel}</span>
        </div>
      </div>
      <div style={{ fontSize:12,color:'var(--mu)',lineHeight:1.55,marginBottom:7 }}>{dx.reasoning}</div>
      {(dx.keyFeatures||[]).length > 0 && (
        <div className="tgs">{dx.keyFeatures.map((f,i)=><Tag key={i} variant="g">✓ {f}</Tag>)}</div>
      )}
      {(dx.againstFeatures||[]).length > 0 && (
        <div className="tgs" style={{ marginTop:5 }}>{dx.againstFeatures.map((f,i)=><Tag key={i} variant="r">✗ {f}</Tag>)}</div>
      )}
    </div>
  );
}

export default function ReportView({ report, sid, userName, onBack }) {
  const r    = report;
  const risk = r.riskAssessment || {};
  const ps   = r.characterisation || {};
  const sy   = r.symptoms || {};
  const mh   = r.history || {};
  const af   = r.associatedFeatures || {};
  const pat  = r.patient || {};
  const dxs  = r.differentialDiagnoses || [];
  const wku  = r.recommendedWorkup || [];
  const uc   = urgColor(risk.urgencyLevel);
  const pct  = Math.min(100, Math.round((risk.score||0)/(risk.maxScore||200)*100));

  const downloadPDF = () => {
    if (typeof window === 'undefined') return;
    const jsPDF = window.jspdf?.jsPDF;
    if (!jsPDF) { alert('PDF library not loaded. Try refreshing.'); return; }

    const doc = new jsPDF({ unit:'mm', format:'a4' });
    let y=20; const lm=18, pw=174;
    const ln=(text,sz,bold,col)=>{sz=sz||10;col=col||[20,26,20];doc.setFontSize(sz);doc.setFont('helvetica',bold?'bold':'normal');doc.setTextColor(col[0],col[1],col[2]);doc.splitTextToSize(String(text||''),pw).forEach(l=>{if(y>272){doc.addPage();y=20;}doc.text(l,lm,y);y+=sz*.45+2;});y+=1;};
    const sec=t=>{y+=4;doc.setFillColor(200,234,223);doc.rect(lm-2,y-4,pw+4,8,'F');doc.setDrawColor(12,107,79);doc.rect(lm-2,y-4,pw+4,8,'S');ln(t,9,true,[12,107,79]);};

    doc.setFillColor(12,107,79);doc.rect(0,0,210,26,'F');
    doc.setFontSize(18);doc.setFont('helvetica','bold');doc.setTextColor(255,255,255);doc.text('MediMind',lm,12);
    doc.setFontSize(8);doc.setFont('helvetica','normal');doc.setTextColor(180,240,220);
    doc.text('6-Layer AI Clinical Intake Report — Pipeline v'+((r.meta?.pipelineVersion)||'3.0'),lm,19);
    doc.text(new Date().toLocaleString()+'  ·  Session: '+sid+'  ·  Model: '+(r.meta?.modelSource||'groq'),lm,24);
    y=34;
    const uc2={immediate:[212,42,42],urgent:[201,122,0],routine:[12,107,79],elective:[23,69,196]};
    const col=uc2[(risk.urgencyLevel||'routine')]||[12,107,79];
    doc.setFillColor(...col);doc.roundedRect(lm-2,y-3,pw+4,16,2,2,'F');
    doc.setFontSize(11);doc.setFont('helvetica','bold');doc.setTextColor(255,255,255);
    doc.text((risk.urgencyLabel||'').toUpperCase()+'  ·  Risk Score: '+(risk.score||0)+'/'+(risk.maxScore||200),lm+2,y+4);
    doc.setFontSize(7);doc.setFont('helvetica','normal');doc.text(r.urgencyReason||'',lm+2,y+9);y+=22;

    sec('PATIENT');
    ln('Patient: '+(pat.name||userName||'—')+'  |  Age: '+(pat.age||'—')+'  |  Gender: '+(pat.gender||'—'),10,true);
    ln('"'+(r.chiefComplaint||'')+'"');
    ln('Duration: '+(sy.duration||'—')+'  |  Severity: '+(ps.severity||'—')+'  |  Location: '+(ps.location||'—'));
    sec('CLINICAL NARRATIVE');ln(r.clinicalNarrative||'');
    if((r.redFlags||[]).length){sec('RED FLAGS');r.redFlags.forEach(f=>ln('⚠ '+f.flag+' ['+f.urgency+']',10,false,[212,42,42]));}
    sec('RISK SCORE BREAKDOWN');ln('Total: '+(risk.score||0)+'/'+(risk.maxScore||200)+' — '+(risk.urgencyLabel||''));(risk.factors||[]).forEach(f=>ln('→ '+f,9,false,[80,80,80]));
    sec('MEDICAL HISTORY');
    ln('Conditions: '+(mh.pastConditions||['None']).join(', '));
    ln('Medications: '+(mh.medications||['None']).join(', '));
    ln('Allergies: '+(mh.allergies||['None']).join(', '));
    sec('DIFFERENTIAL DIAGNOSES');
    dxs.forEach((dx,i)=>{
      ln((i+1)+'. '+dx.condition+' ('+dx.icdCode+') — '+dx.likelihood+' likelihood, '+dx.riskLevel+' risk',10,true);
      ln(dx.reasoning,9,false,[80,80,80]);
      if((dx.keyFeatures||[]).length)ln('✓ '+dx.keyFeatures.join(' · '),8,false,[12,107,79]);
      y+=2;
    });
    sec('RECOMMENDED WORKUP');wku.forEach(w=>ln('• '+(w.test||w)+(w.reason?' — '+w.reason:''),9));
    sec('FOLLOW-UP QUESTIONS');(r.followUpQuestions||[]).forEach((q,i)=>ln((i+1)+'. '+q));
    doc.setFontSize(7);doc.setTextColor(140,140,140);
    doc.text('MediMind 6-Layer AI Pipeline · Clinical reference only · Not a final diagnosis',lm,287);
    doc.save('MediMind_'+(pat.name||userName||'report').replace(/ /g,'_')+'_'+sid+'.pdf');
  };

  useEffect(() => {
    const script = document.createElement('script');
    script.src = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
    script.async = true;
    document.head.appendChild(script);
  }, []);

  return (
    <div style={{ display:'flex',flexDirection:'column',height:'100%',overflowY:'auto',background:'var(--off)' }}>
      {/* Report top bar */}
      <div style={{ background:'var(--w)',borderBottom:'2px solid var(--b)',padding:'13px 23px',display:'flex',alignItems:'center',justifyContent:'space-between',position:'sticky',top:0,zIndex:10 }}>
        <div>
          <h2 style={{ fontFamily:'Syne,sans-serif',fontSize:17,fontWeight:800,letterSpacing:'-.5px' }}>Clinical Intake Report</h2>
          <p style={{ fontSize:11,color:'var(--mu)',marginTop:2 }}>
            Generated {new Date(r.meta?.generatedAt||Date.now()).toLocaleString()} · Risk: {risk.score||0}/{risk.maxScore||200} · Model: {r.meta?.modelSource||'groq'}
          </p>
        </div>
        <div style={{ display:'flex',gap:7 }}>
          <button className="btn sm" onClick={onBack}>← Back</button>
          <button className="btn teal sm" onClick={downloadPDF}>⬇ PDF</button>
        </div>
      </div>

      {/* Report grid */}
      <div className="rg">

        {/* Urgency + narrative */}
        <Card title="Clinical Assessment" full>
          <div style={{ border:'2px solid',borderRadius:'var(--rad)',padding:'11px 14px',display:'flex',alignItems:'center',gap:11,marginBottom:11,boxShadow:'var(--shs)',background: risk.urgencyLevel==='immediate'?'var(--rl)':risk.urgencyLevel==='urgent'?'var(--yl)':risk.urgencyLevel==='routine'?'var(--tl)':'var(--bll)',borderColor: uc }}>
            <div style={{ fontSize:22 }}>{uic(risk.urgencyLevel)}</div>
            <div>
              <div style={{ fontFamily:'Syne,sans-serif',fontSize:15,fontWeight:800 }}>{risk.urgencyLabel||'Routine'}</div>
              <div style={{ fontSize:11,color:'var(--mu)',marginTop:2 }}>{r.urgencyReason}</div>
            </div>
          </div>
          <div style={{ background:'var(--tl)',border:'2px solid var(--t)',borderRadius:'var(--rad)',padding:'11px 13px',fontSize:13,lineHeight:1.7 }}>
            {r.clinicalNarrative}
          </div>
        </Card>

        {/* Patient summary */}
        <Card title="Patient Summary">
          <div style={{ fontSize:16,fontStyle:'italic',marginBottom:11,lineHeight:1.5 }}>"{r.chiefComplaint}"</div>
          <div style={{ display:'flex',gap:7,flexWrap:'wrap' }}>
            <Pill label="Name" value={pat.name} />
            <Pill label="Age" value={pat.age} />
            <Pill label="Duration" value={sy.duration} />
            <Pill label="Severity" value={ps.severity} />
            <Pill label="Location" value={ps.location} />
            <Pill label="Quality" value={ps.quality} />
            <Pill label="Progression" value={sy.progression} />
          </div>
        </Card>

        {/* Risk score */}
        <Card title="Risk Score (Layer 4)">
          <div style={{ display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:6 }}>
            <div style={{ fontFamily:'Syne,sans-serif',fontSize:20,fontWeight:800,color:uc }}>
              {risk.score||0}<span style={{ fontSize:13,color:'var(--mu)' }}>/{risk.maxScore||200}</span>
            </div>
            <span className={`sp sp-${(risk.urgencyLevel||'routine').toLowerCase()}`} style={{ fontSize:10,fontWeight:700,padding:'4px 10px',border:'2px solid var(--b)',borderRadius:5,boxShadow:'var(--shs)' }}>
              {risk.urgencyLevel||'routine'}
            </span>
          </div>
          <div style={{ background:'var(--off)',border:'2px solid var(--b)',borderRadius:6,height:11,overflow:'hidden',marginBottom:9 }}>
            <div style={{ height:'100%',borderRadius:4,background:uc,width:pct+'%',transition:'width 1s ease' }}/>
          </div>
          <div style={{ display:'flex',flexDirection:'column',gap:4 }}>
            {(risk.factors||[]).map((f,i)=>(
              <div key={i} style={{ fontSize:11,color:'var(--mu)',display:'flex',alignItems:'center',gap:5 }}>
                <span style={{ color:'var(--t)' }}>→</span>{f}
              </div>
            ))}
          </div>
        </Card>

        {/* Red flags */}
        <Card title="Red Flag Engine (Layer 3)">
          {(r.redFlags||[]).length > 0
            ? (r.redFlags||[]).map((f,i) => <RedFlagCard key={i} {...f} />)
            : <p style={{ color:'var(--t)',fontSize:13,fontWeight:700 }}>✓ No red flags detected</p>
          }
        </Card>

        {/* Symptoms */}
        <Card title="Symptoms & Features">
          <div style={{ marginBottom:9 }}>
            <div className="sl">Primary</div>
            <div className="tgs">{(sy.primary||[]).map((s,i)=><Tag key={i}>{s}</Tag>)}</div>
          </div>
          <div style={{ marginBottom:9 }}>
            <div className="sl">Secondary</div>
            <div className="tgs">
              {(sy.secondary||[]).length > 0
                ? (sy.secondary||[]).map((s,i)=><Tag key={i}>{s}</Tag>)
                : <span style={{ fontSize:12,color:'var(--mu)' }}>None</span>
              }
            </div>
          </div>
          <div>
            <div className="sl">Associated Features</div>
            <div className="tgs">
              {af.fever===true    && <Tag variant="r">🌡 Fever</Tag>}
              {af.nausea===true   && <Tag variant="y">🤢 Nausea</Tag>}
              {af.vomiting===true && <Tag variant="r">🤮 Vomiting</Tag>}
              {af.fatigue===true  && <Tag variant="y">😴 Fatigue</Tag>}
              {af.appetiteChange===true && <Tag variant="y">🍽 Appetite change</Tag>}
              {(af.other||[]).map((o,i)=><Tag key={i}>{o}</Tag>)}
            </div>
          </div>
        </Card>

        {/* Medical history */}
        <Card title="Medical History">
          <div style={{ marginBottom:9 }}>
            <div className="sl">Conditions</div>
            <div className="tgs">{(mh.pastConditions||['None reported']).map((c,i)=><Tag key={i}>{c}</Tag>)}</div>
          </div>
          <div style={{ marginBottom:9 }}>
            <div className="sl">Medications</div>
            <div className="tgs">{(mh.medications||['None reported']).map((m,i)=><Tag key={i}>{m}</Tag>)}</div>
          </div>
          <div>
            <div className="sl">Allergies</div>
            <div className="tgs">{(mh.allergies||['None reported']).map((a,i)=><Tag key={i} variant="r">{a}</Tag>)}</div>
          </div>
        </Card>

        {/* Differential diagnoses */}
        <Card title="Differential Diagnoses (Layer 5 — LLM Reasoning)" full>
          {dxs.map((dx,i) => <DxCard key={i} dx={dx} index={i} />)}
        </Card>

        {/* Workup */}
        <Card title="Recommended Workup">
          {wku.map((w,i) => (
            <div key={i} style={{ border:'2px solid var(--b)',borderRadius:'var(--rad)',padding:'9px 11px',marginBottom:7,background:'var(--off)',boxShadow:'var(--shs)',display:'flex',alignItems:'center',justifyContent:'space-between',gap:9 }}>
              <div>
                <div style={{ fontSize:12,fontWeight:600 }}>🔬 {w.test||w}</div>
                {w.reason && <div style={{ fontSize:11,color:'var(--mu)',marginTop:2 }}>{w.reason}</div>}
              </div>
              {w.priority && <span className={`sp ${w.priority==='Urgent'?'sp-urgent':'sp-elective'}`}>{w.priority}</span>}
            </div>
          ))}
        </Card>

        {/* Follow-up + treatment */}
        <Card title="Doctor Follow-up Questions">
          <ul style={{ listStyle:'none' }}>
            {(r.followUpQuestions||[]).map((q,i) => (
              <li key={i} style={{ padding:'7px 11px',background:'var(--off)',border:'2px solid var(--b)',borderLeft:'3px solid var(--bl)',borderRadius:'0 var(--rad) var(--rad) 0',marginBottom:5,fontSize:12,boxShadow:'var(--shs)' }}>{q}</li>
            ))}
          </ul>
          {(r.treatmentConsiderations||[]).length > 0 && (
            <div style={{ marginTop:12 }}>
              <div className="sl">Treatment Considerations</div>
              <div className="tgs">{r.treatmentConsiderations.map((t,i)=><Tag key={i} variant="b">💊 {t}</Tag>)}</div>
            </div>
          )}
        </Card>

        {/* Keywords */}
        {(r.keywords||[]).length > 0 && (
          <Card title="Clinical Keywords (Pattern Extraction Layer)" full>
            <div style={{ display:'flex',flexWrap:'wrap',gap:5 }}>
              {(r.keywords||[]).map((k,i) => (
                <span key={i} style={{ background:'var(--w)',border:'1.5px solid var(--b)',borderRadius:20,padding:'3px 9px',fontSize:11,fontWeight:500,boxShadow:'var(--shs)' }}>{k}</span>
              ))}
            </div>
          </Card>
        )}

        {/* Pipeline transparency */}
        <Card title="Pipeline Transparency" full>
          <div style={{ display:'grid',gridTemplateColumns:'repeat(6,1fr)',gap:8 }}>
            {[
              { n:'L1',label:'Intake',icon:'💬',color:'var(--tl)' },
              { n:'L2',label:'Extraction',icon:'🔍',color:'#e8f0ff' },
              { n:'L3',label:'Red Flags',icon:'🚨',color:'var(--rl)' },
              { n:'L4',label:'Risk Score',icon:'📊',color:'var(--yl)' },
              { n:'L5',label:'Reasoning',icon:'🧠',color:'#ede8ff' },
              { n:'L6',label:'Report',icon:'📋',color:'var(--tl)' },
            ].map(l => (
              <div key={l.n} style={{ background:l.color,border:'2px solid var(--b)',borderRadius:'var(--rad)',padding:'10px 8px',textAlign:'center',boxShadow:'var(--shs)' }}>
                <div style={{ fontSize:20,marginBottom:4 }}>{l.icon}</div>
                <div style={{ fontSize:9,fontWeight:700,textTransform:'uppercase',letterSpacing:1 }}>{l.n}</div>
                <div style={{ fontSize:10,fontWeight:600 }}>{l.label}</div>
              </div>
            ))}
          </div>
          <div style={{ marginTop:10,fontSize:11,color:'var(--mu)',lineHeight:1.6 }}>
            Model source: <strong>{r.meta?.modelSource||'groq-llama3'}</strong> · 
            Pipeline version: <strong>{r.meta?.pipelineVersion||'3.0'}</strong> · 
            Generated: <strong>{new Date(r.meta?.generatedAt||Date.now()).toLocaleString()}</strong>
          </div>
        </Card>

      </div>
    </div>
  );
}
