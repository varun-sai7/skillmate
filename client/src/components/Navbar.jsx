import { useEffect, useState } from 'react';
import { NavLink, Link, useLocation } from 'react-router-dom';
import { useAuth } from '../AuthContext';
import { api } from '../api';
import { Avatar, Icon, Logo } from './ui';

const LINKS = [
  { to: '/', label: 'Team Posts', icon: 'grid', end: true },
  { to: '/students', label: 'Students', icon: 'users' },
  { to: '/applications', label: 'Applications', icon: 'inbox' },
  { to: '/profile', label: 'Profile', icon: 'user' },
];

export default function Navbar() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const [pending, setPending] = useState(0);

  useEffect(() => {
    api('/applications/received')
      .then((rows) => setPending(rows.filter((r) => r.status === 'pending').length))
      .catch(() => {});
  }, [location.pathname]);

  return (
    <>
      <header className="nav">
        <div className="nav-inner">
          <Link to="/" className="brand">
            <Logo size={30} />
            <span>Skill<em>mate</em></span>
          </Link>

          <nav className="nav-links" aria-label="Main">
            {LINKS.map((l) => (
              <NavLink key={l.to} to={l.to} end={l.end}>
                {l.label}
                {l.to === '/applications' && pending > 0 && <b className="dot">{pending}</b>}
              </NavLink>
            ))}
          </nav>

          <div className="nav-right">
            <Link to="/posts/new" className="btn primary sm">
              <Icon name="plus" size={16} /><span className="hide-sm">New post</span>
            </Link>
            <div className="who">
              <Avatar name={user.name || 'U'} size={34} />
              <span className="hide-md">{user.name}</span>
            </div>
            <button className="icon-btn" onClick={logout} aria-label="Log out" title="Log out">
              <Icon name="logout" size={18} />
            </button>
          </div>
        </div>
      </header>

      <nav className="tabbar" aria-label="Mobile">
        {LINKS.map((l) => (
          <NavLink key={l.to} to={l.to} end={l.end}>
            <span className="tab-ico"><Icon name={l.icon} size={20} />
              {l.to === '/applications' && pending > 0 && <b className="dot">{pending}</b>}
            </span>
            {l.label.split(' ')[0]}
          </NavLink>
        ))}
      </nav>
    </>
  );
}