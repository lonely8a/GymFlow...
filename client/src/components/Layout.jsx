import { useState } from 'react';
import { NavLink } from 'react-router-dom';

const STAFF = [
  ['/', 'Dashboard'], ['/socios', 'Socios'], ['/membresias', 'Membresías'], ['/pagos', 'Pagos'],
  ['/acceso', 'Control de acceso'], ['/reportes', 'Reportes'], ['/notificaciones', 'Recordatorios'],
  ['/agente', 'Asistente virtual'], ['/planes', 'Planes'],
];
const SOCIO = [['/', 'Mi membresía y QR'], ['/agente', 'Asistente virtual']];
const ROL = { admin: 'Administrador', recepcionista: 'Recepción', socio: 'Cliente' };

export default function Layout({ user, onLogout, children }) {
  const [open, setOpen] = useState(false);
  const items = user.rol === 'socio' ? SOCIO : STAFF;
  const link = ({ isActive }) =>
    `block rounded-lg px-3 py-2 text-sm font-medium ${isActive ? 'bg-brand-600 text-white' : 'text-slate-300 hover:bg-slate-800'}`;

  return (
    <div className="min-h-screen md:flex">
      <header className="flex items-center justify-between bg-slate-900 px-4 py-3 text-white md:hidden">
        <span className="font-bold">GymFlow</span>
        <button className="rounded bg-slate-800 px-3 py-1 text-sm" onClick={() => setOpen(!open)} aria-label="Menú">☰</button>
      </header>
      <aside className={`${open ? 'block' : 'hidden'} w-full shrink-0 bg-slate-900 p-4 md:block md:w-60`}>
        <div className="mb-6 hidden text-xl font-bold text-white md:block">GymFlow<span className="text-brand-500">.</span></div>
        <nav className="space-y-1" onClick={() => setOpen(false)}>
          {items.map(([to, label]) => (
            <NavLink key={to} to={to} end={to === '/'} className={link}>{label}</NavLink>
          ))}
        </nav>
        <div className="mt-6 border-t border-slate-700 pt-4 text-xs text-slate-400">
          <div className="font-medium text-slate-200">{user.nombre}</div>
          <div>{ROL[user.rol] || user.rol}</div>
          <button onClick={onLogout} className="mt-2 text-brand-500 hover:underline">Cerrar sesión</button>
        </div>
      </aside>
      <main className="min-w-0 flex-1 p-4 md:p-8">{children}</main>
    </div>
  );
}
