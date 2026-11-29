import { useState } from 'react';
import { api, session } from '../lib/api';
import { Aviso } from '../components/ui';

export default function Login({ onLogin }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(false);

  async function enviar(e) {
    e.preventDefault();
    setError(''); setCargando(true);
    try {
      const { token, usuario } = await api('/auth/login', { method: 'POST', body: { email, password } });
      session.save(token, usuario);
      onLogin(usuario);
    } catch (err) { setError(err.message); } finally { setCargando(false); }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-900 p-4">
      <form onSubmit={enviar} className="w-full max-w-sm rounded-2xl bg-white p-8 shadow-xl">
        <h1 className="mb-1 text-3xl font-bold">GymFlow<span className="text-brand-600">.</span></h1>
        <p className="mb-6 text-sm text-slate-500">Gestión de membresías, cobros y acceso</p>
        <Aviso>{error}</Aviso>
        <label className="label" htmlFor="email">Correo</label>
        <input id="email" className="input mb-3" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <label className="label" htmlFor="pw">Contraseña</label>
        <input id="pw" className="input mb-5" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        <button className="btn-primary w-full" disabled={cargando}>{cargando ? 'Ingresando…' : 'Ingresar'}</button>
      </form>
    </div>
  );
}
