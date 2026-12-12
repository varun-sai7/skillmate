import { useEffect, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../AuthContext';

export default function Posts() {
  const { user } = useAuth();
  const [posts, setPosts] = useState([]);
  const [skills, setSkills] = useState([]);
  const [skill, setSkill] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function load() {
    setLoading(true); setError('');
    try {
      const q = skill ? `?status=open&skill=${encodeURIComponent(skill)}` : '?status=open';
      setPosts(await api('/posts' + q));
    } catch (e) { setError(e.message); }
    finally { setLoading(false); }
  }

  useEffect(() => { api('/skills').then(setSkills).catch(() => {}); }, []);
  useEffect(() => { load(); }, [skill]);

  async function apply(positionId) {
    const message = window.prompt('Why are you a good fit? (optional)') ?? null;
    if (message === null) return;
    setError(''); setNotice('');
    try {
      const d = await api('/applications', { method: 'POST', body: { position_id: positionId, message } });
      setNotice(d.message);
    } catch (e) { setError(e.message); }
  }

  return (
    <div>
      <div className="row">
        <h2>Open team posts</h2>
        <select value={skill} onChange={(e) => setSkill(e.target.value)}>
          <option value="">All skills</option>
          {skills.map((s) => <option key={s.id} value={s.name}>{s.name}</option>)}
        </select>
      </div>
      {error && <div className="msg error">{error}</div>}
      {notice && <div className="msg success">{notice}</div>}
      {loading && <p className="muted">Loading...</p>}
      {!loading && posts.length === 0 && <p className="muted">No open posts yet.</p>}
      {posts.map((p) => (
        <div className="card" key={p.id}>
          <h3>{p.title}</h3>
          <p className="muted">by {p.creator_name}{p.event_name ? ` · ${p.event_name}` : ''}</p>
          {p.description && <p>{p.description}</p>}
          {p.positions.map((pos) => (
            <div className="position" key={pos.id}>
              <span>{pos.role_title}{pos.skill ? ` (${pos.skill})` : ''}</span>
              {pos.filled_by ? (
                <span className="tag">Filled</span>
              ) : p.creator_id === user.id ? (
                <span className="tag">Your post</span>
              ) : (
                <button className="small" onClick={() => apply(pos.id)}>Apply</button>
              )}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}