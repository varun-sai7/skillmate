import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';
import { Icon, useToast } from '../components/ui';

const blank = () => ({ role_title: '', skill_id: '' });

export default function CreatePost() {
  const navigate = useNavigate();
  const toast = useToast();
  const [skills, setSkills] = useState([]);
  const [form, setForm] = useState({ title: '', event_name: '', description: '' });
  const [positions, setPositions] = useState([blank()]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => { api('/skills').then(setSkills).catch(() => {}); }, []);

  const setF = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const setP = (i, k, v) => setPositions((ps) => ps.map((p, j) => (j === i ? { ...p, [k]: v } : p)));

  async function submit(e) {
    e.preventDefault();
    setError('');
    if (!form.title.trim()) return setError('Give your post a title.');
    if (positions.some((p) => !p.role_title.trim())) return setError('Every position needs a role title.');
    setSaving(true);
    try {
      await api('/posts', {
        method: 'POST',
        body: {
          ...form,
          positions: positions.map((p) => ({ role_title: p.role_title, skill_id: p.skill_id ? Number(p.skill_id) : null })),
        },
      });
      toast('Post published. Applicants will show up in Applications.');
      navigate('/');
    } catch (err) { setError(err.message); }
    finally { setSaving(false); }
  }

  return (
    <form className="narrow" onSubmit={submit} noValidate>
      <div className="page-head">
        <div>
          <h1>Create a team post</h1>
          <p className="muted">Describe your project, then list the roles you need.</p>
        </div>
      </div>

      <section className="card stack">
        <label className="field">Title *
          <input value={form.title} onChange={setF('title')} maxLength={150} placeholder="e.g. Building a campus safety app" />
        </label>
        <label className="field">Event or hackathon
          <input value={form.event_name} onChange={setF('event_name')} maxLength={150} placeholder="e.g. HackAmrita 2026 (optional)" />
        </label>
        <label className="field">Description
          <textarea rows={4} value={form.description} onChange={setF('description')} placeholder="What are you building? What's the timeline and commitment?" />
        </label>
      </section>

      <section className="card stack">
        <div className="row between">
          <h3>Positions</h3>
          <span className="muted small">{positions.length}/8</span>
        </div>
        {positions.map((p, i) => (
          <div className="pos-row" key={i}>
            <input placeholder="Role, e.g. Frontend developer" value={p.role_title}
              onChange={(e) => setP(i, 'role_title', e.target.value)} maxLength={100} aria-label={`Role ${i + 1}`} />
            <select value={p.skill_id} onChange={(e) => setP(i, 'skill_id', e.target.value)} aria-label={`Skill ${i + 1}`}>
              <option value="">Required skill</option>
              {skills.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
            <button type="button" className="icon-btn danger" disabled={positions.length === 1}
              onClick={() => setPositions((ps) => ps.filter((_, j) => j !== i))} aria-label="Remove position">
              <Icon name="x" size={16} />
            </button>
          </div>
        ))}
        <button type="button" className="btn ghost sm start" disabled={positions.length >= 8}
          onClick={() => setPositions((ps) => [...ps, blank()])}>
          <Icon name="plus" size={14} />Add another position
        </button>
      </section>

      {error && <div className="alert error" role="alert"><Icon name="alert" size={16} />{error}</div>}
      <div className="row end gap">
        <button type="button" className="btn ghost" onClick={() => navigate('/')}>Cancel</button>
        <button className="btn primary" disabled={saving}>{saving ? 'Publishing…' : 'Publish post'}</button>
      </div>
    </form>
  );
}