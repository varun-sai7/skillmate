import { useEffect, useMemo, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../AuthContext';
import { Avatar, Empty, Icon, Modal, Skeleton } from '../components/ui';

export default function Students() {
  const { user } = useAuth();
  const [students, setStudents] = useState([]);
  const [skills, setSkills] = useState([]);
  const [f, setF] = useState({ skill: '', department: '', year: '' });
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(null);

  useEffect(() => { api('/skills').then(setSkills).catch(() => {}); }, []);

  useEffect(() => {
    const t = setTimeout(async () => {
      setLoading(true); setError('');
      try {
        const p = new URLSearchParams();
        Object.entries(f).forEach(([k, v]) => v.trim() && p.set(k, v.trim()));
        const s = p.toString();
        setStudents(await api('/profiles' + (s ? `?${s}` : '')));
      } catch (e) { setError(e.message); }
      finally { setLoading(false); }
    }, 250);
    return () => clearTimeout(t);
  }, [f]);

  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return t ? students.filter((s) => (s.name || '').toLowerCase().includes(t)) : students;
  }, [students, q]);

  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const filtered = f.skill || f.department || f.year || q;

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Students</h1>
          <p className="muted">Find people by what they can build.</p>
        </div>
        <span className="muted">{shown.length} student{shown.length === 1 ? '' : 's'}</span>
      </div>

      <div className="toolbar filters">
        <div className="search grow">
          <Icon name="search" size={16} />
          <input placeholder="Search by name" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search students" />
        </div>
        <select value={f.skill} onChange={set('skill')} aria-label="Skill">
          <option value="">Any skill</option>
          {skills.map((s) => <option key={s.id} value={s.name}>{s.name}</option>)}
        </select>
        <input className="narrow-input" placeholder="Dept (CSE)" value={f.department} onChange={set('department')} maxLength={10} aria-label="Department" />
        <select value={f.year} onChange={set('year')} aria-label="Year">
          <option value="">Any year</option>
          {[1, 2, 3, 4, 5].map((y) => <option key={y} value={y}>Year {y}</option>)}
        </select>
        {filtered && <button className="btn ghost sm" onClick={() => { setF({ skill: '', department: '', year: '' }); setQ(''); }}>Clear</button>}
      </div>

      {error && <div className="alert error">{error}</div>}
      {loading && <div className="grid"><Skeleton count={6} /></div>}
      {!loading && !error && shown.length === 0 && <Empty icon="users" title="No students found" text="Try removing a filter." />}

      <div className="grid">
        {!loading && shown.map((s) => (
          <button className="card student" key={s.id} onClick={() => setOpen(s)}>
            <div className="row gap">
              <Avatar name={s.name} size={46} />
              <div className="grow left">
                <h3>{s.name}{s.id === user.id && <span className="badge you">You</span>}</h3>
                <span className="muted small">{[s.department, s.year && `Year ${s.year}`].filter(Boolean).join(' · ') || 'Amrita student'}</span>
              </div>
            </div>
            {s.bio && <p className="desc left">{s.bio}</p>}
            <div className="chips left">
              {s.skills.slice(0, 5).map((k) => <span className="chip static" key={k.id}>{k.name}</span>)}
              {s.skills.length > 5 && <span className="chip static">+{s.skills.length - 5}</span>}
              {s.skills.length === 0 && <span className="muted small">No skills listed</span>}
            </div>
          </button>
        ))}
      </div>

      <Modal open={!!open} title="" onClose={() => setOpen(null)}>
        {open && (
          <div className="stack">
            <div className="row gap">
              <Avatar name={open.name} size={64} />
              <div>
                <h2 style={{ margin: 0 }}>{open.name}</h2>
                <span className="muted">{[open.department, open.year && `Year ${open.year}`].filter(Boolean).join(' · ')}</span>
              </div>
            </div>
            {open.bio && <p>{open.bio}</p>}
            <div className="chips">{open.skills.map((k) => <span className="chip static" key={k.id}>{k.name}</span>)}</div>
            <div className="row gap wrap">
              {open.github_url && <a className="btn ghost sm" href={open.github_url} target="_blank" rel="noreferrer"><Icon name="github" size={16} />GitHub</a>}
              {open.linkedin_url && <a className="btn ghost sm" href={open.linkedin_url} target="_blank" rel="noreferrer"><Icon name="linkedin" size={16} />LinkedIn</a>}
              <a className="btn primary sm" href={`mailto:${open.email}`}>Email</a>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}