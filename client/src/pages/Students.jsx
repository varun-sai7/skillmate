import { useEffect, useState } from 'react';
import { api } from '../api';

export default function Students() {
  const [students, setStudents] = useState([]);
  const [skills, setSkills] = useState([]);
  const [skill, setSkill] = useState('');
  const [department, setDepartment] = useState('');
  const [year, setYear] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => { api('/skills').then(setSkills).catch(() => {}); }, []);

  useEffect(() => {
    const t = setTimeout(async () => {
      setLoading(true); setError('');
      const params = new URLSearchParams();
      if (skill) params.set('skill', skill);
      if (department.trim()) params.set('department', department.trim());
      if (year) params.set('year', year);
      try { setStudents(await api('/profiles?' + params.toString())); }
      catch (e) { setError(e.message); }
      finally { setLoading(false); }
    }, 300);
    return () => clearTimeout(t);
  }, [skill, department, year]);

  return (
    <div>
      <h2>Find students</h2>
      <div className="filters">
        <select value={skill} onChange={(e) => setSkill(e.target.value)}>
          <option value="">Any skill</option>
          {skills.map((s) => <option key={s.id} value={s.name}>{s.name}</option>)}
        </select>
        <input placeholder="Department (e.g. CYS)" value={department} onChange={(e) => setDepartment(e.target.value)} />
        <select value={year} onChange={(e) => setYear(e.target.value)}>
          <option value="">Any year</option>
          {[1, 2, 3, 4, 5].map((y) => <option key={y} value={y}>Year {y}</option>)}
        </select>
      </div>
      {error && <div className="msg error">{error}</div>}
      {loading && <p className="muted">Loading...</p>}
      {!loading && students.length === 0 && <p className="muted">No students match these filters.</p>}
      {students.map((s) => (
        <div className="card" key={s.id}>
          <h3>{s.name}</h3>
          <p className="muted">{[s.department, s.year ? `Year ${s.year}` : null].filter(Boolean).join(' · ') || 'No details yet'}</p>
          {s.bio && <p>{s.bio}</p>}
          <div className="chips">
            {s.skills.map((k) => <span className="tag" key={k.id}>{k.name}</span>)}
          </div>
          <p className="muted">
            {s.github_url && <a href={s.github_url} target="_blank" rel="noreferrer">GitHub</a>}
            {s.github_url && s.linkedin_url && ' · '}
            {s.linkedin_url && <a href={s.linkedin_url} target="_blank" rel="noreferrer">LinkedIn</a>}
          </p>
        </div>
      ))}
    </div>
  );
}