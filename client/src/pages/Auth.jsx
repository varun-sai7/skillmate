import { useEffect, useRef, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../AuthContext';
import { CampusArt, Icon, Logo } from '../components/ui';

const EMAIL_RE = /^am\.[a-z]+\.[a-z0-9]{6,}@am\.students\.amrita\.edu$/;

function OtpInput({ value, onChange }) {
  const refs = useRef([]);
  const chars = Array.from({ length: 6 }, (_, i) => value[i] || '');
  const update = (i, ch) => { const a = [...chars]; a[i] = ch; onChange(a.join('')); };
  return (
    <div
      className="otp"
      onPaste={(e) => {
        const t = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
        if (t) { e.preventDefault(); onChange(t); refs.current[Math.min(t.length, 5)]?.focus(); }
      }}
    >
      {chars.map((c, i) => (
        <input
          key={i}
          ref={(el) => (refs.current[i] = el)}
          value={c}
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={1}
          autoFocus={i === 0}
          aria-label={`Digit ${i + 1}`}
          onChange={(e) => {
            const d = e.target.value.replace(/\D/g, '').slice(-1);
            update(i, d);
            if (d && i < 5) refs.current[i + 1]?.focus();
          }}
          onKeyDown={(e) => {
            if (e.key === 'Backspace' && !chars[i] && i > 0) refs.current[i - 1]?.focus();
          }}
        />
      ))}
    </div>
  );
}

export default function Auth() {
  const [mode, setMode] = useState('login'); // login | register | verify
  const [form, setForm] = useState({ name: '', email: '', password: '', code: '' });
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const { login } = useAuth();

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const emailTouched = form.email.length > 3;
  const emailOk = EMAIL_RE.test(form.email.trim().toLowerCase());

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  function go(m) { setMode(m); setError(''); setInfo(''); }

  async function sendCode() {
    const d = await api('/auth/register', { method: 'POST', body: form });
    setInfo(d.message);
    setCooldown(30);
  }

  async function submit(e) {
    e.preventDefault();
    setError(''); setInfo('');
    if (mode !== 'verify' && !emailOk) {
      return setError('Use your official Amrita email: am.<school>.<code>@am.students.amrita.edu');
    }
    if (mode === 'verify' && form.code.length !== 6) return setError('Enter the 6-digit code.');
    setLoading(true);
    try {
      if (mode === 'register') { await sendCode(); setMode('verify'); }
      else if (mode === 'verify') {
        const d = await api('/auth/verify', { method: 'POST', body: { email: form.email, code: form.code } });
        login(d.token, d.user);
      } else {
        const d = await api('/auth/login', { method: 'POST', body: form });
        login(d.token, d.user);
      }
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }

  async function resend() {
    setError(''); setLoading(true);
    try { await sendCode(); } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }

  const verifying = mode === 'verify';

  return (
    <div className="auth-page">
      <CampusArt className="auth-art" />

      <div className="auth-brand">
        <div className="auth-mark"><Logo size={46} /><span>Skill<em>mate</em></span></div>
        <small>Amrita Vishwa Vidyapeetham · Amritapuri</small>
      </div>

      <form className="auth-card" onSubmit={submit} noValidate>
        <div className="rule" />
        <h1>{verifying ? 'Check your inbox' : mode === 'login' ? 'Welcome back' : 'Join Skillmate'}</h1>
        <p className="muted center">
          {verifying
            ? <>We sent a 6-digit code to <b>{form.email}</b>. It expires in 10 minutes.</>
            : 'The teammate finder for Amrita students.'}
        </p>

        {!verifying && (
          <div className="auth-tabs" role="tablist">
            <button type="button" role="tab" aria-selected={mode === 'login'} className={mode === 'login' ? 'on' : ''} onClick={() => go('login')}>
              <Icon name="key" size={18} />Login
            </button>
            <button type="button" role="tab" aria-selected={mode === 'register'} className={mode === 'register' ? 'on' : ''} onClick={() => go('register')}>
              <Icon name="user" size={18} />Register
            </button>
          </div>
        )}

        <div className="auth-fields">
          {mode === 'register' && (
            <input placeholder="Full name" aria-label="Full name" value={form.name} onChange={set('name')} required autoComplete="name" />
          )}

          {!verifying && (
            <>
              <div>
                <input type="email" placeholder="Amrita Email ID" aria-label="Amrita email" value={form.email} onChange={set('email')}
                  autoComplete="email" required className={emailTouched ? (emailOk ? 'ok' : 'bad') : ''} />
                {emailTouched && !emailOk && <small className="hint bad">Use am.&lt;school&gt;.&lt;code&gt;@am.students.amrita.edu</small>}
              </div>
              <div className="pw">
                <input type={showPw ? 'text' : 'password'} placeholder="Password" aria-label="Password"
                  value={form.password} onChange={set('password')} required
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'} />
                <button type="button" className="icon-btn" onClick={() => setShowPw(!showPw)} aria-label="Show or hide password">
                  <Icon name="eye" size={18} />
                </button>
              </div>
            </>
          )}

          {verifying && <OtpInput value={form.code} onChange={(code) => setForm({ ...form, code })} />}

          {error && <div className="alert error" role="alert"><Icon name="alert" size={16} />{error}</div>}
          {info && <div className="alert success"><Icon name="check" size={16} />{info}</div>}

          <button className="btn primary wide" disabled={loading}>
            {loading ? 'Please wait…' : mode === 'login' ? 'Login' : mode === 'register' ? 'Send verification code' : 'Verify & continue'}
          </button>

          {verifying && (
            <p className="muted center small">
              Didn’t get it?{' '}
              <button type="button" className="link" onClick={resend} disabled={cooldown > 0 || loading}>
                {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend code'}
              </button>
              {' · '}
              <button type="button" className="link" onClick={() => go('register')}>Change email</button>
            </p>
          )}
        </div>

        {!verifying && <p className="auth-foot"><Icon name="lock" size={14} />Only verified Amrita student emails can sign up.</p>}
      </form>
    </div>
  );
}