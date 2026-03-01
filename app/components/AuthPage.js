'use client';
import { useState } from 'react';
import { Brand, Nav, Overlay, Rocky } from './Shared';

export default function AuthPage({ mode, onLogin, onSwitch, onHome }) {
  const [name, setName]     = useState('');
  const [email, setEmail]   = useState('');
  const [pass, setPass]     = useState('');
  const [error, setError]   = useState('');
  const [loading, setLoading] = useState(false);

  const isSignup = mode === 'signup';

  const submit = async () => {
    setError('');
    if (isSignup && !name.trim()) { setError('Please enter your full name.'); return; }
    if (!email.trim()) { setError('Please enter your email.'); return; }
    if (!pass) { setError('Please enter your password.'); return; }

    setLoading(true);
    try {
      const endpoint = isSignup ? '/api/auth/signup' : '/api/auth/login';
      const body = isSignup ? { name, email, password: pass } : { email, password: pass };
      const res = await fetch(endpoint, { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(body) });
      const data = await res.json();
      if (!res.ok) { setError(data.error || 'Something went wrong'); return; }
      onLogin(data.token, data.user);
    } catch (e) {
      setError('Server error — is the server running on port 3000?');
    } finally { setLoading(false); }
  };

  return (
    <div style={{ minHeight:'100vh',display:'flex',flexDirection:'column' }}>
      {loading && <Overlay title={isSignup?'Creating account…':'Logging in…'} sub="Just a moment" />}
      <Nav
        left={<Brand onClick={onHome} />}
        right={isSignup
          ? <button className="btn sm" onClick={onSwitch}>Already registered? Log In</button>
          : <button className="btn teal sm" onClick={onSwitch}>Sign Up Free</button>
        }
      />
      <div style={{ flex:1,display:'flex',alignItems:'center',justifyContent:'center',padding:'36px 20px' }}>
        <div style={{
          background:'var(--w)',border:'2.5px solid var(--b)',borderRadius:16,
          padding:'32px 34px',width:'100%',maxWidth:410,boxShadow:'var(--shb)',
        }}>
          <div style={{ fontFamily:'Syne,sans-serif',fontSize:23,fontWeight:800,marginBottom:3 }}>
            {isSignup ? 'Create your account' : 'Welcome back'}
          </div>
          <div style={{ fontSize:13,color:'var(--mu)',marginBottom:22 }}>
            {isSignup ? 'Free forever · 30 seconds' : 'Log in to your MediMind account'}
          </div>

          {error && <div className="ferr">{error}</div>}

          {isSignup && (
            <div className="fgroup">
              <label>Full Name</label>
              <input className="finput" type="text" placeholder="Riya Sharma" value={name}
                onChange={e=>setName(e.target.value)}
                onKeyDown={e=>{if(e.key==='Enter')submit();}} />
            </div>
          )}
          <div className="fgroup">
            <label>Email Address</label>
            <input className="finput" type="email" placeholder="you@email.com" value={email}
              onChange={e=>setEmail(e.target.value)}
              onKeyDown={e=>{if(e.key==='Enter')submit();}} />
          </div>
          <div className="fgroup">
            <label>Password</label>
            <input className="finput" type="password" placeholder="Min 6 characters" value={pass}
              onChange={e=>setPass(e.target.value)}
              onKeyDown={e=>{if(e.key==='Enter')submit();}} />
          </div>

          <button className="btn teal full lg" onClick={submit} disabled={loading}>
            {isSignup ? 'Create Account →' : 'Log In →'}
          </button>

          <div style={{ textAlign:'center',marginTop:14,fontSize:13,color:'var(--mu)' }}>
            {isSignup ? 'Have an account? ' : 'No account? '}
            <a onClick={onSwitch} style={{ color:'var(--t)',fontWeight:600,cursor:'pointer' }}>
              {isSignup ? 'Log In' : 'Sign up free'}
            </a>
          </div>
        </div>
      </div>
      <Rocky />
    </div>
  );
}
