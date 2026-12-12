import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './AuthContext';
import Auth from './pages/Auth';
import Posts from './pages/Posts';
import Profile from './pages/Profile';
import Students from './pages/Students';
import Navbar from './components/Navbar';

function Protected({ children }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" />;
  return (<><Navbar />{children}</>);
}

export default function App() {
  const { user } = useAuth();
  return (
    <div className="container">
      <Routes>
        <Route path="/login" element={user ? <Navigate to="/" /> : <Auth />} />
        <Route path="/" element={<Protected><Posts /></Protected>} />
        <Route path="/students" element={<Protected><Students /></Protected>} />
        <Route path="/profile" element={<Protected><Profile /></Protected>} />
      </Routes>
    </div>
  );
}