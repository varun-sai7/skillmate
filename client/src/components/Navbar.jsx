import { NavLink } from 'react-router-dom';
import { useAuth } from '../AuthContext';

export default function Navbar() {
  const { user, logout } = useAuth();
  return (
    <nav className="nav">
      <strong className="brand">Skillmate</strong>
      <div className="links">
        <NavLink to="/">Team Posts</NavLink>
        <NavLink to="/students">Students</NavLink>
        <NavLink to="/profile">My Profile</NavLink>
      </div>
      <span className="muted">{user.name}</span>
      <button className="small" onClick={logout}>Log out</button>
    </nav>
  );
}