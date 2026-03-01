'use client';
import './globals.css';
import { useState, useEffect } from 'react';
import LandingPage from './components/LandingPage';
import AuthPage from './components/AuthPage';
import AppPage from './components/AppPage';

export default function Home() {
  const [page, setPage] = useState('landing'); // landing | login | signup | app
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);

  useEffect(() => {
    const t = localStorage.getItem('mm_token');
    const u = localStorage.getItem('mm_user');
    if (t && u) { setToken(t); setUser(JSON.parse(u)); setPage('app'); }
  }, []);

  const login = (tok, usr) => {
    setToken(tok); setUser(usr);
    localStorage.setItem('mm_token', tok);
    localStorage.setItem('mm_user', JSON.stringify(usr));
    setPage('app');
  };

  const logout = () => {
    setToken(null); setUser(null);
    localStorage.removeItem('mm_token');
    localStorage.removeItem('mm_user');
    setPage('landing');
  };

  if (page === 'app')    return <AppPage user={user} token={token} onLogout={logout} />;
  if (page === 'login')  return <AuthPage mode="login"  onLogin={login} onSwitch={() => setPage('signup')} onHome={() => setPage('landing')} />;
  if (page === 'signup') return <AuthPage mode="signup" onLogin={login} onSwitch={() => setPage('login')}  onHome={() => setPage('landing')} />;
  return <LandingPage onLogin={() => setPage('login')} onSignup={() => setPage('signup')} />;
}
