import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './AuthContext';
import Auth from './pages/Auth';
import Posts from './pages/Posts';
import CreatePost from './pages/CreatePost';
import Applications from './pages/Applications';
import Students from './pages/Students';
import Profile from './pages/Profile';
import Navbar from './components/Navbar';

function Protected({ children }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  return (
    <>
      <Navbar />
      <main className="page">{children}</main>
    </>
  );
}

export default function App() {
  const { user } = useAuth();
  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/" replace /> : <Auth />} />
      <Route path="/" element={<Protected><Posts /></Protected>} />
      <Route path="/posts/new" element={<Protected><CreatePost /></Protected>} />
      <Route path="/applications" element={<Protected><Applications /></Protected>} />
      <Route path="/students" element={<Protected><Students /></Protected>} />
      <Route path="/profile" element={<Protected><Profile /></Protected>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}