import { useEffect, useMemo, useState } from 'react';
import { api } from '../api';
import { Avatar, ConfirmModal, Empty, Skeleton, timeAgo, useToast } from '../components/ui';

export default function Applications() {
  const toast = useToast();
  const [tab, setTab] = useState('received');
  const [received, setReceived] = useState([]);
  const [sent, setSent] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [confirm, setConfirm] = useState(null); // { type, app }
  const [busy, setBusy] = useState(false);

  async function load() {
    setLoading(true); setError('');
    try {
      const [r, s] = await Promise.all([api('/applications/received'), api('/applications/mine')]);
      setReceived(r); setSent(s);
    } catch (e) { setError(e.message); }
    finally { setLoading(false); }
  }
  useEffect(() => { load(); }, []);

  const groups = useMemo(() => {
    const m = new Map();
    received.forEach((a) => {
      if (!m.has(a.post_id)) m.set(a.post_id, { title: a.post_title, items: [] });
      m.get(a.post_id).items.push(a);
    });
    return [...m.values()];
  }, [received]);

  const pendingCount = received.filter((a) => a.status === 'pending').length;

  async function run() {
    setBusy(true);
    try {
      const { type, app } = confirm;
      if (type === 'withdraw') await api(`/applications/${app.id}`, { method: 'DELETE' });
      else await api(`/applications/${app.id}`, { method: 'PUT', body: { status: type } });
      toast(type === 'withdraw' ? 'Application withdrawn.' : `Application ${type}.`);
      setConfirm(null); load();
    } catch (e) { toast(e.message, 'error'); setConfirm(null); }
    finally { setBusy(false); }
  }

  const copy = {
    accepted: ['Accept this applicant?', 'This fills the position and automatically rejects other pending applicants for it.', 'Accept'],
    rejected: ['Reject this applicant?', 'They will see the application as rejected.', 'Reject'],
    withdraw: ['Withdraw application?', 'Your application will be removed. You can apply again later.', 'Withdraw'],
  };

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Applications</h1>
          <p className="muted">Decide on people applying to your posts, and track the ones you sent.</p>
        </div>
      </div>

      <div className="seg" role="tablist" style={{ marginBottom: 20 }}>
        <button className={tab === 'received' ? 'on' : ''} onClick={() => setTab('received')}>
          Received{pendingCount > 0 && <b className="dot inline">{pendingCount}</b>}
        </button>
        <button className={tab === 'sent' ? 'on' : ''} onClick={() => setTab('sent')}>Sent ({sent.length})</button>
      </div>

      {error && <div className="alert error">{error} <button className="link" onClick={load}>Retry</button></div>}
      {loading && <Skeleton count={3} />}

      {!loading && tab === 'received' && (groups.length === 0
        ? <Empty icon="inbox" title="No applications yet" text="When students apply to your posts, they’ll appear here." />
        : groups.map((g) => (
          <section className="card stack" key={g.title}>
            <h3>{g.title}</h3>
            {g.items.map((a) => (
              <div className="app" key={a.id}>
                <Avatar name={a.applicant_name} size={42} />
                <div className="grow">
                  <div className="row gap wrap">
                    <b>{a.applicant_name}</b>
                    {a.applicant_department && <span className="chip static">{a.applicant_department}</span>}
                    <span className="muted small">applied for <b>{a.role_title}</b> · {timeAgo(a.created_at)}</span>
                  </div>
                  {a.message ? <p className="quote">{a.message}</p> : <p className="muted small">No message.</p>}
                </div>
                {a.status === 'pending' ? (
                  <div className="row gap">
                    <button className="btn primary sm" onClick={() => setConfirm({ type: 'accepted', app: a })}>Accept</button>
                    <button className="btn ghost sm" onClick={() => setConfirm({ type: 'rejected', app: a })}>Reject</button>
                  </div>
                ) : <span className={`badge ${a.status}`}>{a.status}</span>}
              </div>
            ))}
          </section>
        )))}

      {!loading && tab === 'sent' && (sent.length === 0
        ? <Empty icon="grid" title="You haven’t applied yet" text="Browse open posts and apply to a role that fits your skills." />
        : <section className="card stack">
          {sent.map((a) => (
            <div className="app" key={a.id}>
              <div className="grow">
                <b>{a.role_title}</b> <span className="muted">in {a.post_title}</span>
                <div className="muted small">{timeAgo(a.created_at)}</div>
              </div>
              <span className={`badge ${a.status}`}>{a.status}</span>
              {a.status === 'pending' && <button className="btn ghost sm" onClick={() => setConfirm({ type: 'withdraw', app: a })}>Withdraw</button>}
            </div>
          ))}
        </section>)}

      <ConfirmModal open={!!confirm} busy={busy} danger={confirm?.type !== 'accepted'}
        title={confirm ? copy[confirm.type][0] : ''} text={confirm ? copy[confirm.type][1] : ''}
        confirmLabel={confirm ? copy[confirm.type][2] : ''} onConfirm={run} onCancel={() => setConfirm(null)} />
    </>
  );
}