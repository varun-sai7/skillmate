import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../AuthContext';

export default function Auth() {
  const [mode, setMode] = useState('login'); // login | register | verify
  const [form, setForm] = useState({ name: '', email: '', password: '', code: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const { login } = useAuth();
  const navigate = useNavigate();

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setLoading(true); setError(''); setInfo('');
    try {
      if (mode === 'register') {
        const d = await api('/auth/register', { method: 'POST', body: form });
        setInfo(d.message);
        setMode('verify');
      } else if (mode === 'verify') {
        const d = await api('/auth/verify', { method: 'POST', body: { email: form.email, code: form.code } });
        login(d.token, d.user);
        navigate('/');
      } else {
        const d = await api('/auth/login', { method: 'POST', body: form });
        login(d.token, d.user);
        navigate('/');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="card auth">
      <h1>Skillmate</h1>
      <p className="muted">Find teammates at Amritapuri</p>
      <form onSubmit={submit}>
        {mode === 'register' && (
          <input placeholder="Full name" value={form.name} onChange={set('name')} required />
        )}
        <input type="email" placeholder="Amrita student email" value={form.email} onChange={set('email')} required />
        {mode !== 'verify' && (
          <input type="password" placeholder="Password (min 8 characters)" value={form.password} onChange={set('password')} required />
        )}
        {mode === 'verify' && (
          <input placeholder="6-digit code" value={form.code} onChange={set('code')} maxLength={6} required />
        )}
        {error && <div className="msg error">{error}</div>}
        {info && <div className="msg success">{info}</div>}
        <button disabled={loading}>
          {loading ? 'Please wait...' : mode === 'login' ? 'Log in' : mode === 'register' ? 'Create account' : 'Verify email'}
        </button>
      </form>
      {mode === 'login' && (
        <p className="muted">New here? <a href="#" onClick={(e) => { e.preventDefault(); setMode('register'); setError(''); }}>Register</a></p>
      )}
      {mode !== 'login' && (
        <p className="muted"><a href="#" onClick={(e) => { e.preventDefault(); setMode('login'); setError(''); setInfo(''); }}>Back to login</a></p>
      )}
    </div>
  );
}