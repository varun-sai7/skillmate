import { useEffect, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../AuthContext';
import { Avatar, Skeleton, useToast } from '../components/ui';

export default function Profile() {
  const { updateUser } = useAuth();
  const toast = useToast();
  const [p, setP] = useState(null);
  const [skills, setSkills] = useState([]);
  const [chosen, setChosen] = useState(new Set());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([api('/profiles/me'), api('/skills')])
      .then(([me, all]) => {
        setP({ ...me, year: me.year ?? '', bio: me.bio || '', github_url: me.github_url || '', linkedin_url: me.linkedin_url || '', department: me.department || '' });
        setChosen(new Set(me.skills.map((s) => s.id)));
        setSkills(all);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Skeleton count={2} />;
  if (!p) return <div className="alert error">{error || 'Could not load profile.'}</div>;

  const set = (k) => (e) => setP({ ...p, [k]: e.target.value });
  const toggle = (id) => setChosen((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });

  const checks = [p.name, p.department, p.year, p.bio, p.github_url || p.linkedin_url, chosen.size > 0];
  const pct = Math.round((checks.filter(Boolean).length / checks.length) * 100);

  async function save(e) {
    e.preventDefault();
    setError('');
    if (!p.name.trim()) return setError('Name is required.');
    setSaving(true);
    try {
      await api('/profiles/me', {
        method: 'PUT',
        body: {
          name: p.name, department: p.department.trim().toUpperCase(), year: p.year === '' ? null : Number(p.year),
          bio: p.bio, github_url: p.github_url, linkedin_url: p.linkedin_url, skillIds: [...chosen],
        },
      });
      updateUser({ name: p.name.trim() });
      toast('Profile saved.');
    } catch (err) { setError(err.message); }
    finally { setSaving(false); }
  }

  return (
    <div className="profile-layout">
      <aside className="card center stack">
        <Avatar name={p.name || 'U'} size={88} />
        <div>
          <h2 style={{ margin: 0 }}>{p.name}</h2>
          <span className="muted small">{p.email}</span>
        </div>
        <div className="meter" aria-label={`Profile ${pct}% complete`}><i style={{ width: `${pct}%` }} /></div>
        <span className="muted small">Profile {pct}% complete. A complete profile gets more invites.</span>
      </aside>

      <form className="card stack" onSubmit={save} noValidate>
        <h3>About you</h3>
        <label className="field">Full name
          <input value={p.name} onChange={set('name')} />
        </label>
        <div className="two">
          <label className="field">Department
            <input value={p.department} onChange={set('department')} placeholder="CSE" maxLength={10} />
          </label>
          <label className="field">Year
            <select value={p.year} onChange={set('year')}>
              <option value="">Select</option>
              {[1, 2, 3, 4, 5].map((y) => <option key={y} value={y}>Year {y}</option>)}
            </select>
          </label>
        </div>
        <label className="field">Bio
          <textarea rows={3} value={p.bio} onChange={set('bio')} placeholder="What do you like building?" />
        </label>
        <div className="two">
          <label className="field">GitHub
            <input value={p.github_url} onChange={set('github_url')} placeholder="https://github.com/you" />
          </label>
          <label className="field">LinkedIn
            <input value={p.linkedin_url} onChange={set('linkedin_url')} placeholder="https://linkedin.com/in/you" />
          </label>
        </div>

        <div>
          <h3 style={{ marginBottom: 10 }}>Skills <span className="muted small">({chosen.size} selected)</span></h3>
          <div className="chips">
            {skills.map((s) => (
              <button type="button" key={s.id} className={`chip ${chosen.has(s.id) ? 'on' : ''}`}
                onClick={() => toggle(s.id)} aria-pressed={chosen.has(s.id)}>{s.name}</button>
            ))}
          </div>
        </div>

        {error && <div className="alert error" role="alert">{error}</div>}
        <div className="row end"><button className="btn primary" disabled={saving}>{saving ? 'Saving…' : 'Save changes'}</button></div>
      </form>
    </div>
  );
}