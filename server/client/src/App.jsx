import { useEffect, useState } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { session } from './lib/api';
import Layout from './components/Layout';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Socios from './pages/Socios';
import Planes from './pages/Planes';
import Membresias from './pages/Membresias';
import Pagos from './pages/Pagos';
import Acceso from './pages/Acceso';
import Reportes from './pages/Reportes';
import Notificaciones from './pages/Notificaciones';
import Agente from './pages/Agente';
import MiCuenta from './pages/MiCuenta';

export default function App() {
  const [user, setUser] = useState(session.user);

  useEffect(() => {
    const out = () => setUser(null);
    window.addEventListener('gf:logout', out);
    return () => window.removeEventListener('gf:logout', out);
  }, []);

  if (!user || !session.token) return <Login onLogin={setUser} />;

  const logout = () => { session.clear(); setUser(null); };
  const staff = user.rol !== 'socio';

  return (
    <Layout user={user} onLogout={logout}>
      <Routes>
        {staff ? (
          <>
            <Route path="/" element={<Dashboard />} />
            <Route path="/socios" element={<Socios />} />
            <Route path="/membresias" element={<Membresias />} />
            <Route path="/pagos" element={<Pagos />} />
            <Route path="/acceso" element={<Acceso />} />
            <Route path="/planes" element={<Planes isAdmin={user.rol === 'admin'} />} />
            <Route path="/reportes" element={<Reportes />} />
            <Route path="/notificaciones" element={<Notificaciones />} />
            <Route path="/agente" element={<Agente />} />
          </>
        ) : (
          <>
            <Route path="/" element={<MiCuenta />} />
            <Route path="/agente" element={<Agente />} />
          </>
        )}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  );
}
