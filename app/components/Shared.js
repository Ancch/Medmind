'use client';

export function Brand({ onClick }) {
  return (
    <div onClick={onClick} style={{ display:'flex',alignItems:'center',gap:9,cursor:'pointer' }}>
      <div style={{
        width:34,height:34,background:'var(--t)',border:'2px solid var(--b)',
        borderRadius:8,boxShadow:'var(--shs)',display:'flex',alignItems:'center',
        justifyContent:'center',fontSize:16,flexShrink:0,
      }}>🩺</div>
      <span style={{ fontFamily:'Syne,sans-serif',fontSize:20,fontWeight:800,letterSpacing:'-.5px' }}>
        Medi<span style={{ color:'var(--t)' }}>Mind</span>
      </span>
    </div>
  );
}

export function Nav({ left, right }) {
  return (
    <nav style={{
      height:58,background:'var(--w)',borderBottom:'2px solid var(--b)',
      display:'flex',alignItems:'center',justifyContent:'space-between',
      padding:'0 26px',flexShrink:0,position:'sticky',top:0,zIndex:100,
    }}>
      {left}
      <div style={{ display:'flex',gap:8,alignItems:'center' }}>{right}</div>
    </nav>
  );
}

export function Overlay({ title, sub }) {
  return (
    <div style={{
      position:'fixed',inset:0,background:'rgba(240,245,242,.92)',backdropFilter:'blur(6px)',
      display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',zIndex:999,
    }}>
      <div style={{ width:44,height:44,border:'3px solid #d4e4de',borderTopColor:'var(--t)',
        borderRadius:'50%',animation:'spin .7s linear infinite',marginBottom:14 }}/>
      <div style={{ fontFamily:'Syne,sans-serif',fontSize:18,fontWeight:800 }}>{title}</div>
      <div style={{ fontSize:13,color:'var(--mu)',marginTop:4 }}>{sub}</div>
    </div>
  );
}

export function Rocky() {
  const tips = ["Hi! I'm Rocky 🦝","Medi is ready!","Your health matters 💚","Talk to Medi now →","I carry the reports! 📋","Click me! 😄"];
  return (
    <div style={{
      position:'fixed',bottom:18,right:22,zIndex:800,cursor:'pointer',userSelect:'none',
      animation:'roam 20s ease-in-out infinite',
    }}
    onClick={() => {}}
    title="Hi! I'm Rocky 🦝"
    >
      <svg width="66" height="66" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"
        style={{ filter:'drop-shadow(2px 3px 5px rgba(0,0,0,.15))' }}>
        <ellipse cx="50" cy="68" rx="22" ry="20" fill="#7a7a7a"/>
        <ellipse cx="50" cy="72" rx="13" ry="13" fill="#d4d4d4"/>
        <path d="M72 75 Q90 65 88 50 Q86 38 78 42 Q72 46 74 55 Q76 64 68 72 Z" fill="#7a7a7a"/>
        <path d="M86 46 Q80 48 80 54" stroke="#2a2a2a" strokeWidth="2.5" fill="none" strokeLinecap="round"/>
        <path d="M84 54 Q78 56 77 62" stroke="#2a2a2a" strokeWidth="2.5" fill="none" strokeLinecap="round"/>
        <path d="M79 62 Q74 64 72 69" stroke="#2a2a2a" strokeWidth="2.5" fill="none" strokeLinecap="round"/>
        <ellipse cx="50" cy="42" rx="21" ry="20" fill="#8a8a8a"/>
        <ellipse cx="32" cy="25" rx="8" ry="9" fill="#7a7a7a"/>
        <ellipse cx="68" cy="25" rx="8" ry="9" fill="#7a7a7a"/>
        <ellipse cx="32" cy="25" rx="4.5" ry="5.5" fill="#c0b0b0"/>
        <ellipse cx="68" cy="25" rx="4.5" ry="5.5" fill="#c0b0b0"/>
        <ellipse cx="50" cy="47" rx="17" ry="13" fill="#d4d4d4"/>
        <ellipse cx="40" cy="40" rx="8" ry="7" fill="#2a2a2a"/>
        <ellipse cx="60" cy="40" rx="8" ry="7" fill="#2a2a2a"/>
        <ellipse cx="40" cy="40" rx="5.5" ry="5.5" fill="white"/>
        <ellipse cx="60" cy="40" rx="5.5" ry="5.5" fill="white"/>
        <circle cx="41" cy="40" r="3.2" fill="#1a1a1a"/>
        <circle cx="61" cy="40" r="3.2" fill="#1a1a1a"/>
        <circle cx="42.5" cy="38.5" r="1.2" fill="white"/>
        <circle cx="62.5" cy="38.5" r="1.2" fill="white"/>
        <ellipse cx="50" cy="49" rx="3.5" ry="2.5" fill="#2a2a2a"/>
        <path d="M46 52 Q50 56 54 52" stroke="#2a2a2a" strokeWidth="1.8" fill="none" strokeLinecap="round"/>
        <line x1="53" y1="50" x2="67" y2="47" stroke="#555" strokeWidth="1" opacity=".7"/>
        <line x1="53" y1="51.5" x2="67" y2="52" stroke="#555" strokeWidth="1" opacity=".7"/>
        <line x1="47" y1="50" x2="33" y2="47" stroke="#555" strokeWidth="1" opacity=".7"/>
        <line x1="47" y1="51.5" x2="33" y2="52" stroke="#555" strokeWidth="1" opacity=".7"/>
        <path d="M38 62 Q34 58 36 53" stroke="#0c6b4f" strokeWidth="2.5" fill="none" strokeLinecap="round"/>
        <path d="M62 62 Q66 58 64 53" stroke="#0c6b4f" strokeWidth="2.5" fill="none" strokeLinecap="round"/>
        <path d="M38 62 Q50 70 62 62" stroke="#0c6b4f" strokeWidth="2.5" fill="none"/>
        <circle cx="50" cy="70" r="3.5" fill="#0c6b4f"/>
        <circle cx="36" cy="53" r="3" fill="#0c6b4f"/>
        <circle cx="64" cy="53" r="3" fill="#0c6b4f"/>
        <ellipse cx="42" cy="86" rx="7" ry="5" fill="#7a7a7a"/>
        <ellipse cx="58" cy="86" rx="7" ry="5" fill="#7a7a7a"/>
        <ellipse cx="40" cy="90" rx="8" ry="4" fill="#5a5a5a"/>
        <ellipse cx="60" cy="90" rx="8" ry="4" fill="#5a5a5a"/>
        <rect x="62" y="72" width="14" height="11" rx="2" fill="#0c6b4f" stroke="#1a1a1a" strokeWidth="1.5"/>
        <rect x="68" y="70" width="2" height="3" rx="1" fill="#0c6b4f" stroke="#1a1a1a" strokeWidth="1"/>
        <text x="64.5" y="80" fontSize="7" fontWeight="bold" fill="white" fontFamily="Arial">+</text>
      </svg>
    </div>
  );
}
