import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../AuthContext';
import { Avatar, CampusArt, ConfirmModal, Empty, Icon, Modal, Skeleton, timeAgo, useToast } from '../components/ui';

export default function Posts() {
  const { user } = useAuth();
  const toast = useToast();
  const [tab, setTab] = useState('open'); // open | mine
  const [posts, setPosts] = useState([]);
  const [skills, setSkills] = useState([]);
  const [skill, setSkill] = useState('');
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [applyTo, setApplyTo] = useState(null); // { post, pos }
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [applied, setApplied] = useState(new Set());
  const [toDelete, setToDelete] = useState(null);
  const [busy, setBusy] = useState(false);

  async function load() {
    setLoading(true); setError('');
    try {
      const params = new URLSearchParams();
      if (tab === 'open') params.set('status', 'open');
      if (skill) params.set('skill', skill);
      const s = params.toString();
      setPosts(await api('/posts' + (s ? `?${s}` : '')));
    } catch (e) { setError(e.message); }
    finally { setLoading(false); }
  }

  useEffect(() => { api('/skills').then(setSkills).catch(() => {}); }, []);
  useEffect(() => {
    api('/applications/mine')
      .then((rows) => setApplied(new Set(rows.map((r) => `${r.post_id}:${r.role_title}`))))
      .catch(() => {});
  }, []);
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [tab, skill]);

  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return posts.filter((p) => {
      if (tab === 'mine' && p.creator_id !== user.id) return false;
      if (!t) return true;
      return [p.title, p.event_name, p.description, p.creator_name].some((v) => (v || '').toLowerCase().includes(t));
    });
  }, [posts, q, tab, user.id]);

  const openPosts = posts.filter((x) => x.status === 'open').length;
  const openRoles = posts.filter((x) => x.status === 'open').reduce((n, x) => n + x.positions.filter((r) => !r.filled_by).length, 0);

  async function submitApply() {
    setSending(true);
    try {
      const d = await api('/applications', { method: 'POST', body: { position_id: applyTo.pos.id, message } });
      toast(d.message);
      setApplied((s) => new Set(s).add(`${applyTo.post.id}:${applyTo.pos.role_title}`));
      setApplyTo(null); setMessage('');
    } catch (e) { toast(e.message, 'error'); }
    finally { setSending(false); }
  }

  async function toggleStatus(p) {
    try {
      await api(`/posts/${p.id}`, {
        method: 'PUT',
        body: { title: p.title, description: p.description, event_name: p.event_name, status: p.status === 'open' ? 'closed' : 'open' },
      });
      toast(p.status === 'open' ? 'Post closed.' : 'Post reopened.');
      load();
    } catch (e) { toast(e.message, 'error'); }
  }

  async function doDelete() {
    setBusy(true);
    try {
      await api(`/posts/${toDelete.id}`, { method: 'DELETE' });
      toast('Post deleted.');
      setToDelete(null); load();
    } catch (e) { toast(e.message, 'error'); }
    finally { setBusy(false); }
  }

  return (
    <>
      <section className="hero">
        <div className="hero-text">
          <span className="kicker">Amritapuri · Team board</span>
          <h1>Namaste, {(user.name || 'there').split(' ')[0]}.<br />Find your team.</h1>
          <p>Browse open roles and apply, or post your own project and build a team around it.</p>
          <div className="hero-stats">
            <div><b>{openRoles}</b><span>open roles</span></div>
            <div><b>{openPosts}</b><span>teams forming</span></div>
            <div><b>{skills.length}</b><span>skills listed</span></div>
          </div>
          <Link to="/posts/new" className="btn primary"><Icon name="plus" size={16} />Post a team opening</Link>
        </div>
        <CampusArt className="hero-art" variant="wide" />
      </section>

      <div className="toolbar">
        <div className="seg" role="tablist">
          <button role="tab" aria-selected={tab === 'open'} className={tab === 'open' ? 'on' : ''} onClick={() => setTab('open')}>Open posts</button>
          <button role="tab" aria-selected={tab === 'mine'} className={tab === 'mine' ? 'on' : ''} onClick={() => setTab('mine')}>My posts</button>
        </div>
        <div className="search">
          <Icon name="search" size={16} />
          <input placeholder="Search title, event or creator" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search posts" />
        </div>
      </div>

      <div className="chips scroll" aria-label="Filter by skill">
        <button className={`chip ${skill === '' ? 'on' : ''}`} onClick={() => setSkill('')}>All skills</button>
        {skills.map((s) => (
          <button key={s.id} className={`chip ${skill === s.name ? 'on' : ''}`} onClick={() => setSkill(skill === s.name ? '' : s.name)}>{s.name}</button>
        ))}
      </div>

      {error && <div className="alert error"><Icon name="alert" size={16} />{error} <button className="link" onClick={load}>Retry</button></div>}
      {loading && <div className="grid"><Skeleton count={4} /></div>}

      {!loading && !error && shown.length === 0 && (
        <Empty icon="grid" title={tab === 'mine' ? 'You haven’t posted yet' : 'No posts match'}
          text={tab === 'mine' ? 'Create a post to start building your team.' : 'Try another skill or clear the search.'}
          action={<Link to="/posts/new" className="btn primary">Create a post</Link>} />
      )}

      <div className="grid">
        {shown.map((p) => {
          const filled = p.positions.filter((x) => x.filled_by).length;
          const total = p.positions.length;
          const mine = p.creator_id === user.id;
          return (
            <article className="card post" key={p.id}>
              <header>
                <Avatar name={p.creator_name} size={38} />
                <div className="grow">
                  <h3>{p.title}</h3>
                  <span className="muted small">{mine ? 'You' : p.creator_name} · {timeAgo(p.created_at)}</span>
                </div>
                <span className={`badge ${p.status}`}>{p.status}</span>
              </header>

              {p.event_name && <span className="event">{p.event_name}</span>}
              {p.description && <p className="desc">{p.description}</p>}

              <div className="progress" aria-label={`${filled} of ${total} roles filled`}>
                <i style={{ width: `${total ? (filled / total) * 100 : 0}%` }} />
              </div>
              <span className="muted small">{filled}/{total} roles filled</span>

              <ul className="positions">
                {p.positions.map((pos) => {
                  const key = `${p.id}:${pos.role_title}`;
                  return (
                    <li key={pos.id}>
                      <div className="grow">
                        <b>{pos.role_title}</b>
                        {pos.skill && <span className="chip static">{pos.skill}</span>}
                      </div>
                      {pos.filled_by ? <span className="badge filled">Filled</span>
                        : mine || p.status === 'closed' ? <span className="badge muted">Open</span>
                        : applied.has(key) ? <span className="badge pending">Applied</span>
                        : <button className="btn ghost sm" onClick={() => setApplyTo({ post: p, pos })}>Apply</button>}
                    </li>
                  );
                })}
              </ul>

              {mine && (
                <footer>
                  <Link to="/applications" className="btn ghost sm">View applicants</Link>
                  <button className="btn ghost sm" onClick={() => toggleStatus(p)}>{p.status === 'open' ? 'Close' : 'Reopen'}</button>
                  <button className="icon-btn danger" onClick={() => setToDelete(p)} aria-label="Delete post"><Icon name="trash" size={16} /></button>
                </footer>
              )}
            </article>
          );
        })}
      </div>

      <Modal open={!!applyTo} title={applyTo ? `Apply: ${applyTo.pos.role_title}` : ''} onClose={() => setApplyTo(null)}>
        <p className="muted small">{applyTo?.post.title}</p>
        <label className="field">Why are you a good fit? (optional)
          <textarea rows={4} maxLength={500} value={message} onChange={(e) => setMessage(e.target.value)}
            placeholder="Mention relevant projects, experience, or availability." />
        </label>
        <div className="row end gap">
          <button className="btn ghost" onClick={() => setApplyTo(null)}>Cancel</button>
          <button className="btn primary" onClick={submitApply} disabled={sending}>{sending ? 'Sending…' : 'Send application'}</button>
        </div>
      </Modal>

      <ConfirmModal open={!!toDelete} danger busy={busy} title="Delete this post?" confirmLabel="Delete"
        text="This permanently removes the post, its roles and all applications to it." onConfirm={doDelete} onCancel={() => setToDelete(null)} />
    </>
  );
}