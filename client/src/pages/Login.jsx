import { useState } from 'react';
import { api, session } from '../lib/api';
import { waLink } from '../lib/format';
import { WHATSAPP_REGISTRO, WHATSAPP_VISIBLE } from '../lib/contacto';
import { Aviso, Timeline, TimelineItem } from '../components/ui';

const MODOS = [
  { id: 'cliente', titulo: 'Soy cliente', sub: 'Ingreso con mi DNI' },
  { id: 'admin', titulo: 'Administrador', sub: 'Personal del gimnasio' },
];

export default function Login({ onLogin }) {
  const [modo, setModo] = useState('cliente');
  const [dni, setDni] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(false);
  const [reg, setReg] = useState({ nombre: '', dni: '', celular: '' }); // solicitud de inscripción

  const cambiarModo = (m) => { setModo(m); setError(''); };

  async function entrar(path, body) {
    setError(''); setCargando(true);
    try {
      const { token, usuario } = await api(path, { method: 'POST', body });
      session.save(token, usuario);
      onLogin(usuario);
    } catch (err) { setError(err.message); } finally { setCargando(false); }
  }

  return (
    <div className="flex min-h-screen bg-slate-900">
      {/* Panel de marca (solo en pantallas grandes) */}
      <div className="hidden flex-1 flex-col justify-between bg-gradient-to-br from-slate-900 via-slate-900 to-brand-900 p-12 text-white lg:flex">
        <div className="text-2xl font-bold">GymFlow<span className="text-brand-500">.</span></div>
        <div>
          <h2 className="max-w-md text-4xl font-bold leading-tight">Tu gimnasio, tus pagos y tu acceso en un solo lugar.</h2>
          <ul className="mt-8 space-y-4 text-slate-300">
            <li className="flex gap-3"><span className="mt-0.5 text-brand-500">▸</span><span><b className="text-white">Clientes:</b> revisa tu membresía, tu código QR y a qué hora ingresaste.</span></li>
            <li className="flex gap-3"><span className="mt-0.5 text-brand-500">▸</span><span><b className="text-white">Administración:</b> socios, cobros Yape/Plin, reportes y control de acceso.</span></li>
          </ul>
        </div>
        <p className="text-xs text-slate-500">GymFlow Perú S.A.C. · Cusco</p>
      </div>

      <div className="flex w-full items-center justify-center p-4 lg:w-[480px] lg:bg-slate-50">
        <div className="w-full max-w-sm rounded-2xl bg-white p-8 shadow-xl lg:shadow-none">
          <h1 className="mb-1 text-3xl font-bold">GymFlow<span className="text-brand-600">.</span></h1>
          <p className="mb-5 text-sm text-slate-500">Gestión de membresías, cobros y acceso</p>

          {/* Selector de modo de inicio de sesión */}
          <div role="tablist" aria-label="Tipo de acceso" className="mb-6 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
            {MODOS.map((m) => (
              <button
                key={m.id}
                type="button"
                role="tab"
                aria-selected={modo === m.id}
                onClick={() => cambiarModo(m.id)}
                className={`rounded-lg px-3 py-2 text-left transition ${modo === m.id ? 'bg-white shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
              >
                <div className={`text-sm font-semibold ${modo === m.id ? 'text-brand-700' : ''}`}>{m.titulo}</div>
                <div className="text-[11px] text-slate-500">{m.sub}</div>
              </button>
            ))}
          </div>

          <Aviso>{error}</Aviso>

          {modo === 'cliente' ? (
            <form onSubmit={(e) => { e.preventDefault(); entrar('/auth/login-socio', { documento: dni }); }}>
              <label className="label" htmlFor="dni">Tu DNI</label>
              <input
                id="dni"
                className="input mb-2 text-center text-xl font-semibold tracking-[0.3em]"
                inputMode="numeric"
                autoComplete="off"
                maxLength={8}
                placeholder="00000000"
                value={dni}
                onChange={(e) => setDni(e.target.value.replace(/\D/g, '').slice(0, 8))}
                autoFocus
                required
              />
              <p className="mb-5 text-xs text-slate-500">Usa el DNI con el que te registraste en recepción. Verás tu QR de ingreso, tu membresía y tus horas de entrada.</p>
              <button className="btn-primary w-full" disabled={cargando || dni.length !== 8}>{cargando ? 'Buscando…' : 'Ver mi cuenta'}</button>
              <p className="mt-4 text-center text-xs text-slate-400">¿No te encuentra el sistema? Consulta en recepción.</p>
            </form>
          ) : modo === 'admin' ? (
            <form onSubmit={(e) => { e.preventDefault(); entrar('/auth/login', { email, password }); }}>
              <label className="label" htmlFor="email">Correo</label>
              <input id="email" className="input mb-3" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
              <label className="label" htmlFor="pw">Contraseña</label>
              <input id="pw" className="input mb-5" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
              <button className="btn-primary w-full" disabled={cargando}>{cargando ? 'Ingresando…' : 'Ingresar'}</button>
              <p className="mt-4 text-center text-xs text-slate-400">Acceso para administradores y recepcionistas.</p>
            </form>
          ) : null}

          {modo === 'registro' && <Registro reg={reg} setReg={setReg} volver={() => cambiarModo('cliente')} />}

          {modo !== 'registro' && (
            <div className="mt-6 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 text-center">
              <p className="text-sm font-semibold text-slate-800">¿Aún no eres socio?</p>
              <p className="mb-3 text-xs text-slate-500">Inscríbete por WhatsApp: un administrador te atiende y te registra.</p>
              <button type="button" className="btn-ghost w-full" onClick={() => cambiarModo('registro')}>Quiero inscribirme</button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/** Solicitud de inscripción: arma el mensaje y abre el WhatsApp del administrador. */
function Registro({ reg, setReg, volver }) {
  const [intento, setIntento] = useState(false);
  const nombre = reg.nombre.trim();
  const errores = {
    nombre: nombre.length < 5 ? 'Escribe tus nombres y apellidos' : '',
    dni: reg.dni && reg.dni.length !== 8 ? 'El DNI debe tener 8 dígitos' : '',
    celular: reg.celular && !/^9\d{8}$/.test(reg.celular) ? 'Celular de 9 dígitos que empiece con 9' : '',
  };
  const valido = !errores.nombre && !errores.dni && !errores.celular;
  const texto = [
    'Hola, quiero inscribirme en GymFlow.',
    `Nombre: ${nombre}`,
    reg.dni && `DNI: ${reg.dni}`,
    reg.celular && `Celular: ${reg.celular}`,
    'Quisiera información de los planes y cómo realizar el pago.',
  ].filter(Boolean).join('\n');
  const set = (k, limpiar) => (e) => setReg({ ...reg, [k]: limpiar ? limpiar(e.target.value) : e.target.value });
  const soloDigitos = (n) => (v) => v.replace(/\D/g, '').slice(0, n);
  const Err = ({ k }) => (intento && errores[k] ? <p className="mt-1 text-xs text-red-600">{errores[k]}</p> : null);

  return (
    <div>
      <button type="button" onClick={volver} className="mb-3 text-xs font-medium text-brand-600 hover:underline">← Volver al inicio de sesión</button>
      <h2 className="text-lg font-bold">Inscríbete por WhatsApp</h2>
      <p className="mb-4 text-xs text-slate-500">Déjanos tus datos y te escribimos al <b>{WHATSAPP_VISIBLE}</b>.</p>

      <label className="label" htmlFor="reg-nombre">Nombres y apellidos</label>
      <input id="reg-nombre" className="input" value={reg.nombre} onChange={set('nombre')} autoComplete="name" />
      <Err k="nombre" />
      <div className="mt-3 grid grid-cols-2 gap-3">
        <div>
          <label className="label" htmlFor="reg-dni">DNI <span className="text-slate-400">(opcional)</span></label>
          <input id="reg-dni" className="input" inputMode="numeric" value={reg.dni} onChange={set('dni', soloDigitos(8))} />
          <Err k="dni" />
        </div>
        <div>
          <label className="label" htmlFor="reg-cel">Celular <span className="text-slate-400">(opcional)</span></label>
          <input id="reg-cel" className="input" inputMode="numeric" value={reg.celular} onChange={set('celular', soloDigitos(9))} />
          <Err k="celular" />
        </div>
      </div>

      <a
        href={valido ? waLink(WHATSAPP_REGISTRO, texto) : undefined}
        target="_blank"
        rel="noopener noreferrer"
        onClick={(e) => { if (!valido) { e.preventDefault(); setIntento(true); } }}
        className="btn mt-5 w-full bg-emerald-600 text-white hover:bg-emerald-700"
      >
        Continuar por WhatsApp
      </a>

      <div className="mt-5 rounded-xl bg-slate-50 p-4">
        <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Qué pasa después</p>
        <Timeline>
          <TimelineItem tonoColor="info" titulo="Un administrador recibe tu mensaje" detalle="Te responde por WhatsApp y confirma tus datos." />
          <TimelineItem tonoColor="info" titulo="Te inscribe y registra tu membresía" detalle="Eliges tu plan y pagas por Yape, Plin, transferencia o efectivo." />
          <TimelineItem tonoColor="ok" titulo="Recibes tu QR y tus datos por WhatsApp" detalle="Desde ese momento entras con tu DNI en “Soy cliente”." />
        </Timeline>
      </div>
    </div>
  );
}
