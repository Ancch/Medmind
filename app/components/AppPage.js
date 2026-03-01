'use client';
import { useState, useEffect, useRef } from 'react';
import { Brand, Nav, Overlay, Rocky } from './Shared';
import ReportView from './ReportView';

function ScorePill({ urgency }) {
  if (!urgency) return null;
  return <span className={`sp sp-${urgency.toLowerCase()}`}>{urgency}</span>;
}

export default function AppPage({ user, token, onLogout }) {
  const [view, setView]           = useState('welcome'); // welcome | chat | report
  const [sessions, setSessions]   = useState([]);
  const [sid, setSid]             = useState(null);
  const [messages, setMessages]   = useState([]);
  const [inputVal, setInputVal]   = useState('');
  const [typing, setTyping]       = useState(false);
  const [intakeDone, setIntakeDone] = useState(false);
  const [report, setReport]       = useState(null);
  const [loading, setLoading]     = useState(false);
  const [loadingMsg, setLoadingMsg] = useState({ title:'', sub:'' });
  const msgsEndRef = useRef(null);
  const textareaRef = useRef(null);

  const H = () => ({ 'Content-Type':'application/json', 'Authorization':'Bearer '+token });

  const scrollBottom = () => msgsEndRef.current?.scrollIntoView({ behavior:'smooth' });
  useEffect(() => { scrollBottom(); }, [messages, typing]);

  useEffect(() => { loadSessions(); }, []);

  const loadSessions = async () => {
    try {
      const r = await fetch('/api/sessions', { headers: H() });
      const data = await r.json();
      if (Array.isArray(data)) setSessions(data);
    } catch (e) {}
  };

  const startNew = async () => {
    const newSid = Date.now().toString();
    setSid(newSid); setMessages([]); setIntakeDone(false); setReport(null);
    setView('chat');
    setTyping(true);
    try {
      const r = await fetch('/api/chat', { method:'POST', headers:H(), body: JSON.stringify({ sessionId: newSid }) });
      const d = await r.json();
      setTyping(false);
      setMessages([{ role:'assistant', content: d.reply || "Hi! I'm Medi. What brings you in today?" }]);
    } catch (e) {
      setTyping(false);
      setMessages([{ role:'assistant', content:"Connection issue. Please check the server is running." }]);
    }
    loadSessions();
  };

  const sendMessage = async () => {
    const msg = inputVal.trim();
    if (!msg || intakeDone) return;
    setInputVal('');
    if (textareaRef.current) { textareaRef.current.style.height = 'auto'; }
    setMessages(prev => [...prev, { role:'user', content: msg }]);
    setTyping(true);
    try {
      const r = await fetch('/api/chat', { method:'POST', headers:H(), body: JSON.stringify({ sessionId: sid, message: msg }) });
      const d = await r.json();
      setTyping(false);
      setMessages(prev => [...prev, { role:'assistant', content: d.reply }]);
      if (d.intakeComplete) setIntakeDone(true);
    } catch (e) {
      setTyping(false);
      setMessages(prev => [...prev, { role:'assistant', content:'Connection issue.' }]);
    }
  };

  const generateReport = async () => {
    setLoadingMsg({ title:'Running 6-Layer Pipeline', sub:'Pattern extraction → Red flags → Risk scoring → Clinical reasoning…' });
    setLoading(true);
    try {
      const r = await fetch('/api/report', { method:'POST', headers:H(), body: JSON.stringify({ sessionId: sid }) });
      const d = await r.json();
      setLoading(false);
      if (d.success) { setReport(d.report); setView('report'); loadSessions(); }
      else alert('Error: '+d.error);
    } catch (e) { setLoading(false); alert('Error: '+e.message); }
  };

  const handleKey = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); }
  };
  const autoResize = (el) => {
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight, 120) + 'px';
  };

  return (
    <div style={{ height:'100vh',display:'flex',flexDirection:'column',overflow:'hidden' }}>
      {loading && <Overlay title={loadingMsg.title} sub={loadingMsg.sub} />}

      <Nav
        left={<Brand />}
        right={<>
          <div style={{ background:'var(--tl)',border:'2px solid var(--t)',borderRadius:20,padding:'4px 13px',fontSize:12,fontWeight:600,color:'var(--t)' }}>
            👤 {user?.name?.split(' ')[0]}
          </div>
          <button className="btn sm" onClick={onLogout}>Log Out</button>
        </>}
      />

      <div style={{ display:'flex',flex:1,overflow:'hidden' }}>
        {/* Sidebar */}
        <div style={{ width:256,background:'var(--w)',borderRight:'2px solid var(--b)',display:'flex',flexDirection:'column',flexShrink:0 }}>
          <div style={{ padding:'14px 12px 12px',borderBottom:'2px solid var(--b)' }}>
            <div style={{ fontSize:10,fontWeight:600,textTransform:'uppercase',letterSpacing:2,color:'var(--mu)',marginBottom:7 }}>My Sessions</div>
            <button className="btn teal full" onClick={startNew}>+ New Intake</button>
          </div>
          <div style={{ flex:1,overflowY:'auto',padding:8 }}>
            {sessions.length === 0 ? (
              <div style={{ textAlign:'center',color:'var(--mu)',fontSize:12,padding:'20px 0' }}>No sessions yet</div>
            ) : sessions.map(s => (
              <div key={s.id} style={{
                background: s.id===sid ? 'var(--tl)' : 'var(--w)',
                border: s.id===sid ? '2px solid var(--t)' : '2px solid var(--b)',
                borderRadius:'var(--rad)',padding:'9px 11px',marginBottom:6,
                cursor:'pointer',boxShadow:'var(--shs)',transition:'transform .07s,box-shadow .07s',
              }}
              onMouseEnter={e=>{e.currentTarget.style.transform='translate(-1px,-1px)';e.currentTarget.style.boxShadow='var(--sh)';}}
              onMouseLeave={e=>{e.currentTarget.style.transform='';e.currentTarget.style.boxShadow='var(--shs)';}}
              >
                <div style={{ fontSize:12,fontWeight:500,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis',marginBottom:3 }}>
                  {s.chiefComplaint || 'In progress…'}
                </div>
                <div style={{ display:'flex',gap:5,alignItems:'center' }}>
                  <ScorePill urgency={s.urgencyLevel} />
                  {s.riskScore && <span style={{ fontSize:9,color:'var(--mu)',fontWeight:600 }}>{s.riskScore}/200</span>}
                  <span style={{ fontSize:10,color:'var(--mu)' }}>{new Date(s.created_at).toLocaleDateString()}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Main panel */}
        <div style={{ flex:1,display:'flex',flexDirection:'column',overflow:'hidden' }}>

          {/* Welcome */}
          {view === 'welcome' && (
            <div style={{ flex:1,display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',padding:40,textAlign:'center' }}>
              <div style={{ fontSize:44,marginBottom:13 }}>👋</div>
              <div style={{ fontFamily:'Syne,sans-serif',fontSize:28,fontWeight:800,letterSpacing:-1,marginBottom:7 }}>
                Hello, {user?.name?.split(' ')[0]}!
              </div>
              <p style={{ fontSize:15,color:'var(--mu)',fontStyle:'italic',maxWidth:350,lineHeight:1.7,marginBottom:22 }}>
                Start a new intake and talk to Medi. She'll run the full 6-layer AI pipeline and prepare your doctor's report.
              </p>
              <div style={{ display:'flex',gap:7,flexWrap:'wrap',justifyContent:'center',marginBottom:22 }}>
                {['💬 Natural chat','🚨 Red flag detection','📊 Risk scoring','📋 Clinical report'].map(c=>(
                  <div key={c} style={{ background:'var(--w)',border:'2px solid var(--b)',borderRadius:'var(--rad)',padding:'6px 12px',fontSize:12,fontWeight:500,boxShadow:'var(--shs)' }}>{c}</div>
                ))}
              </div>
              <button className="btn teal lg" onClick={startNew}>Start Talking to Medi →</button>
            </div>
          )}

          {/* Chat */}
          {view === 'chat' && (
            <div style={{ display:'flex',flexDirection:'column',height:'100%' }}>
              {/* Chat header */}
              <div style={{ background:'var(--w)',borderBottom:'2px solid var(--b)',padding:'10px 19px',display:'flex',alignItems:'center',justifyContent:'space-between',flexShrink:0 }}>
                <div style={{ display:'flex',alignItems:'center',gap:10 }}>
                  <div style={{ width:35,height:35,background:'var(--t)',border:'2px solid var(--b)',borderRadius:'50%',boxShadow:'var(--shs)',display:'flex',alignItems:'center',justifyContent:'center',fontFamily:'Syne,sans-serif',fontWeight:800,fontSize:14,color:'#fff',flexShrink:0 }}>M</div>
                  <div>
                    <div style={{ fontFamily:'Syne,sans-serif',fontSize:14,fontWeight:700 }}>Medi — Health Assistant</div>
                    <div style={{ fontSize:11,color: intakeDone?'var(--b)':'var(--t)',fontWeight:500 }}>
                      {intakeDone ? '● Intake complete · Ready for report' : '● Online · Intake in progress'}
                    </div>
                  </div>
                </div>
                <button className="btn sm" onClick={startNew}>New Session</button>
              </div>

              {/* Messages */}
              <div style={{ flex:1,overflowY:'auto',padding:'19px 22px',display:'flex',flexDirection:'column',gap:13 }}>
                {messages.map((m, i) => (
                  <div key={i} style={{ display:'flex',gap:10,maxWidth:'78%',alignSelf:m.role==='user'?'flex-end':'flex-start',flexDirection:m.role==='user'?'row-reverse':'row',animation:'bounceMsg .22s ease' }}>
                    <div style={{ width:31,height:31,borderRadius:'50%',border:'2px solid var(--b)',display:'flex',alignItems:'center',justifyContent:'center',fontSize:11,fontWeight:700,flexShrink:0,background:m.role==='user'?'var(--bll)':'var(--t)',color:m.role==='user'?'var(--bl)':'#fff',fontFamily:m.role==='user'?undefined:'Syne,sans-serif' }}>
                      {m.role==='user'?'👤':'M'}
                    </div>
                    <div style={{ padding:'11px 14px',border:'2px solid var(--b)',borderRadius:'var(--rad)',fontSize:14,lineHeight:1.65,boxShadow:'var(--shs)',background:m.role==='user'?'var(--bl)':'var(--w)',color:m.role==='user'?'#fff':'var(--b)',borderTopLeftRadius:m.role==='user'?undefined:3,borderTopRightRadius:m.role==='user'?3:undefined }}
                      dangerouslySetInnerHTML={{ __html: m.content.replace(/\n/g,'<br/>') }}
                    />
                  </div>
                ))}
                {typing && (
                  <div style={{ display:'flex',gap:10,maxWidth:'78%' }}>
                    <div style={{ width:31,height:31,borderRadius:'50%',border:'2px solid var(--b)',display:'flex',alignItems:'center',justifyContent:'center',fontSize:11,fontWeight:700,flexShrink:0,background:'var(--t)',color:'#fff',fontFamily:'Syne,sans-serif' }}>M</div>
                    <div style={{ padding:'12px 16px',border:'2px solid var(--b)',borderRadius:'var(--rad)',borderTopLeftRadius:3,boxShadow:'var(--shs)',background:'var(--w)',display:'flex',gap:5,alignItems:'center' }}>
                      {[0,180,360].map((d,i)=>(
                        <div key={i} style={{ width:7,height:7,borderRadius:'50%',background:i===1?'var(--bl)':'var(--t)',animation:`bounceDot 1.1s ${d}ms infinite` }}/>
                      ))}
                    </div>
                  </div>
                )}
                <div ref={msgsEndRef}/>
              </div>

              {/* Intake done banner */}
              {intakeDone && (
                <div style={{ margin:'0 19px 11px',background:'var(--tl)',border:'2px solid var(--t)',borderRadius:'var(--rad)',boxShadow:'var(--shs)',padding:'11px 15px',display:'flex',alignItems:'center',justifyContent:'space-between',gap:13,flexShrink:0 }}>
                  <div>
                    <strong style={{ color:'var(--t)',fontWeight:700 }}>✓ Intake Complete</strong>
                    <p style={{ fontSize:12,color:'var(--mu)',marginTop:2 }}>Running 6-layer pipeline to generate your report…</p>
                  </div>
                  <button className="btn blue" onClick={generateReport}>Generate Report →</button>
                </div>
              )}

              {/* Input */}
              <div style={{ background:'var(--w)',borderTop:'2px solid var(--b)',padding:'11px 19px',flexShrink:0 }}>
                <div style={{ display:'flex',gap:8,alignItems:'flex-end' }}>
                  <textarea
                    ref={textareaRef}
                    value={inputVal}
                    onChange={e => { setInputVal(e.target.value); autoResize(e.target); }}
                    onKeyDown={handleKey}
                    placeholder={intakeDone ? 'Intake complete — generate report above' : 'Describe how you\'re feeling…'}
                    disabled={intakeDone}
                    rows={1}
                    style={{ flex:1,background:'var(--off)',border:'2px solid var(--b)',borderRadius:'var(--rad)',padding:'10px 13px',fontFamily:'DM Sans,sans-serif',fontSize:14,color:'var(--b)',resize:'none',outline:'none',maxHeight:120,lineHeight:1.5,transition:'border-color .15s',opacity:intakeDone?.5:1 }}
                  />
                  <button
                    onClick={sendMessage} disabled={intakeDone || !inputVal.trim()}
                    style={{ width:41,height:41,background:'var(--t)',border:'2px solid var(--b)',borderRadius:'var(--rad)',color:'#fff',fontSize:18,cursor:'pointer',display:'flex',alignItems:'center',justifyContent:'center',boxShadow:'var(--shs)',transition:'transform .07s,box-shadow .07s',flexShrink:0,opacity:intakeDone?.35:1 }}
                  >↑</button>
                </div>
                <div style={{ fontSize:11,color:'var(--mu)',marginTop:6 }}>Enter to send · Shift+Enter for new line</div>
              </div>
            </div>
          )}

          {/* Report */}
          {view === 'report' && report && (
            <ReportView
              report={report}
              sid={sid}
              userName={user?.name}
              onBack={() => setView('chat')}
            />
          )}
        </div>
      </div>
      <Rocky />
    </div>
  );
}
