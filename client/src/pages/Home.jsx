import { useAuth } from '../AuthContext';

export default function Home() {
  const { user, logout } = useAuth();
  return (
    <div className="card">
      <h2>Welcome, {user.name}!</h2>
      <p className="muted">You are logged in. Posts and profiles come next.</p>
      <button onClick={logout}>Log out</button>
    </div>
  );
}