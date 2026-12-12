import { useEffect, useState } from 'react';
import { api } from '../api';

export default function Profile() {
  const [form, setForm] = useState(null);
  const [skills, setSkills] = useState([]);
  const [selected, setSelected] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    Promise.all([api('/profiles/me'), api('/skills')])
      .then(([me, allSkills]) => {
        setForm({
          name: me.name || '',
          department: me.department || '',
          year: me.year ? String(me.year) : '',
          bio: me.bio || '',
          github_url: me.github_url || '',
          linkedin_url: me.linkedin_url || '',
        });
        setSelected(me.skills.map((s) => s.id));
        setSkills(allSkills);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const toggle = (id) =>
    setSelected(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);

  async function save(e) {
    e.preventDefault();
    setSaving(true); setError(''); setNotice('');
    try {
      const d = await api('/profiles/me', {
        method: 'PUT',
        body: { ...form, year: form.year ? parseInt(form.year, 10) : null, skillIds: selected },
      });
      setNotice(d.message);
    } catch (err) { setError(err.message); }
    finally { setSaving(false); }
  }

  if (loading) return <p className="muted">Loading...</p>;
  if (!form) return <div className="msg error">{error || 'Could not load profile.'}</div>;

  return (
    <div className="card">
      <h2>My Profile</h2>
      <form onSubmit={save}>
        <input placeholder="Full name" value={form.name} onChange={set('name')} required />
        <input placeholder="Department (e.g. CYS)" value={form.department} onChange={set('department')} />
        <select value={form.year} onChange={set('year')}>
          <option value="">Year of study</option>
          {[1, 2, 3, 4, 5].map((y) => <option key={y} value={y}>Year {y}</option>)}
        </select>
        <textarea rows={3} placeholder="About you and what you want to build" value={form.bio} onChange={set('bio')} />
        <input placeholder="GitHub URL" value={form.github_url} onChange={set('github_url')} />
        <input placeholder="LinkedIn URL" value={form.linkedin_url} onChange={set('linkedin_url')} />
        <div>
          <p className="muted">Your skills (tap to select)</p>
          <div className="chips">
            {skills.map((s) => (
              <button type="button" key={s.id}
                className={'chip' + (selected.includes(s.id) ? ' on' : '')}
                onClick={() => toggle(s.id)}>{s.name}</button>
            ))}
          </div>
        </div>
        {error && <div className="msg error">{error}</div>}
        {notice && <div className="msg success">{notice}</div>}
        <button disabled={saving}>{saving ? 'Saving...' : 'Save profile'}</button>
      </form>
    </div>
  );
}