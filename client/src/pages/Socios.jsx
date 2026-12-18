import { useCallback, useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { api } from '../lib/api';
import { fecha, fechaHora, hoyISO, soles } from '../lib/format';
import { Aviso, Badge, Campo, Modal, Tabla, Tabs, Titulo, Vacio } from '../components/ui';
import { ListaIngresos, ResumenIngresos } from '../components/Ingresos';
import Dona from '../components/Dona';

const ESTADOS = [
  ['vigente', 'Vigentes', '#10b981'], ['vencida', 'Vencidas', '#ef4444'], ['congelada', 'Congeladas', '#0ea5e9'],
  ['sin_membresia', 'Sin membresía', '#94a3b8'], ['baja', 'De baja', '#64748b'],
];

const VACIO = { tipo_documento: 'DNI', nro_documento: '', nombres: '', apellidos: '', telefono: '', email: '', fecha_nacimiento: '', crear_cuenta: false };

export default function Socios() {
  const [lista, setLista] = useState([]);
  const [todos, setTodos] = useState([]);       // sin filtros: alimenta los gráficos circulares
  const [q, setQ] = useState('');
  const [estado, setEstado] = useState('');
  const [form, setForm] = useState(null);       // alta / edición
  const [detalle, setDetalle] = useState(null); // ficha con QR
  const [act, setAct] = useState(null);         // actividad: ingresos con QR y pagos
  const [tabFicha, setTabFicha] = useState('datos');
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');

  const cargar = useCallback(() => api('/socios', { params: { q, estado } }).then(setLista).catch((e) => setError(e.message)), [q, estado]);
  useEffect(() => { const t = setTimeout(cargar, 250); return () => clearTimeout(t); }, [cargar]);
  const cargarTodos = useCallback(() => api('/socios').then(setTodos).catch(() => {}), []);
  useEffect(() => { cargarTodos(); }, [cargarTodos]);

  const porEstado = ESTADOS.map(([id, nombre, color]) => ({ id, nombre, color, valor: todos.filter((s) => s.estado_membresia === id).length }));
  const porPlan = Object.entries(
    todos.filter((s) => s.estado_membresia === 'vigente').reduce((o, s) => { const k = s.plan_nombre || 'Sin plan'; o[k] = (o[k] || 0) + 1; return o; }, {})
  ).map(([nombre, valor]) => ({ nombre, valor }));
  const filtrarEstado = (id) => setEstado(estado === id ? '' : id);

  async function guardar(e) {
    e.preventDefault(); setError('');
    try {
      const body = { ...form, crear_cuenta: !!form.crear_cuenta };
      const r = form.id ? await api(`/socios/${form.id}`, { method: 'PUT', body }) : await api('/socios', { method: 'POST', body });
      setOk(r.password_temporal ? `Socio creado. Cuenta de acceso: ${form.email} / contraseña temporal = su documento.` : 'Socio guardado.');
      setForm(null); cargar(); cargarTodos();
    } catch (err) { setError(err.message); }
  }

  async function verFicha(id) {
    setTabFicha('datos'); setAct(null);
    setDetalle(await api(`/socios/${id}`));
    api(`/socios/${id}/actividad`).then(setAct).catch(() => setAct({ error: true }));
  }

  async function baja(id) {
    if (!confirm('¿Dar de baja a este socio? Se conserva su historial.')) return;
    try { await api(`/socios/${id}`, { method: 'DELETE' }); setDetalle(null); cargar(); cargarTodos(); } catch (err) { setError(err.message); }
  }

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  return (
    <div>
      <Titulo acciones={<button className="btn-primary" onClick={() => { setError(''); setForm(VACIO); }}>+ Nuevo socio</button>}>Socios</Titulo>
      <Aviso>{error}</Aviso><Aviso tipo="ok">{ok}</Aviso>
      <div className="mb-5 grid gap-4 md:grid-cols-2">
        <Dona titulo="Estado de las membresías" nota="Toca una porción para filtrar la lista" datos={porEstado} centro={{ titulo: 'socios', valor: todos.length }} onSelect={filtrarEstado} activo={estado} />
        <Dona titulo="Socios vigentes por plan" nota="Cómo se reparten los socios con membresía vigente" datos={porPlan} centro={{ titulo: 'vigentes' }} />
      </div>
      <div className="mb-4 flex flex-wrap gap-3">
        <input className="input max-w-xs" placeholder="Buscar por nombre, DNI o celular" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="input max-w-[200px]" value={estado} onChange={(e) => setEstado(e.target.value)}>
          <option value="">Todos los estados</option>
          {['vigente', 'vencida', 'congelada', 'sin_membresia', 'baja'].map((s) => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
        </select>
      </div>
      <Tabla cols={['Socio', 'Documento', 'Celular', 'Plan', 'Vence', 'Estado', '']}>
        {lista.map((s) => (
          <tr key={s.socio_id} className="hover:bg-slate-50">
            <td className="td font-medium">{s.apellidos}, {s.nombres}</td>
            <td className="td">{s.tipo_documento} {s.nro_documento}</td>
            <td className="td">{s.telefono || '-'}</td>
            <td className="td">{s.plan_nombre || '-'}</td>
            <td className="td">{fecha(s.fecha_fin)}</td>
            <td className="td"><Badge valor={s.estado_membresia} /></td>
            <td className="td text-right"><button className="text-sm text-brand-600 hover:underline" onClick={() => verFicha(s.socio_id)}>Ver ficha</button></td>
          </tr>
        ))}
      </Tabla>

      {form && (
        <Modal titulo={form.id ? 'Editar socio' : 'Nuevo socio'} onClose={() => setForm(null)}>
          <form onSubmit={guardar} className="grid grid-cols-2 gap-3">
            <Campo label="Tipo de documento"><select className="input" value={form.tipo_documento} onChange={set('tipo_documento')}><option>DNI</option><option>CE</option><option>RUC</option></select></Campo>
            <Campo label="N.º de documento"><input className="input" value={form.nro_documento} onChange={set('nro_documento')} required /></Campo>
            <Campo label="Nombres"><input className="input" value={form.nombres} onChange={set('nombres')} required /></Campo>
            <Campo label="Apellidos"><input className="input" value={form.apellidos} onChange={set('apellidos')} required /></Campo>
            <Campo label="Celular (9 dígitos)"><input className="input" inputMode="numeric" value={form.telefono || ''} onChange={set('telefono')} /></Campo>
            <Campo label="Correo"><input className="input" type="email" value={form.email || ''} onChange={set('email')} /></Campo>
            <Campo label="Fecha de nacimiento"><input className="input" type="date" value={form.fecha_nacimiento || ''} onChange={set('fecha_nacimiento')} /></Campo>
            {!form.id && (
              <label className="col-span-2 flex items-center gap-2 text-sm"><input type="checkbox" checked={!!form.crear_cuenta} onChange={set('crear_cuenta')} /> Crear cuenta de acceso para el socio (QR y asistente virtual)</label>
            )}
            <div className="col-span-2 mt-2 flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={() => setForm(null)}>Cancelar</button><button className="btn-primary">Guardar</button></div>
          </form>
          <div className="mt-2"><Aviso>{error}</Aviso></div>
        </Modal>
      )}

      {detalle && (
        <Modal titulo={`${detalle.nombres} ${detalle.apellidos}`} onClose={() => setDetalle(null)} ancho="max-w-2xl">
          <Tabs
            className="mb-4"
            value={tabFicha}
            onChange={setTabFicha}
            items={[
              { id: 'datos', label: 'Datos' },
              { id: 'membresias', label: 'Membresías', count: detalle.membresias.length },
              { id: 'ingresos', label: 'Ingresos con QR' },
              { id: 'pagos', label: 'Pagos' },
            ]}
          />

          {tabFicha === 'datos' && (
            <div>
              <div className="flex items-start gap-4">
                <QRCodeSVG value={detalle.codigo_qr} size={120} />
                <div className="text-sm">
                  <div>{detalle.tipo_documento} {detalle.nro_documento}</div>
                  <div>Cel. {detalle.telefono || '-'}</div>
                  {detalle.email && <div>{detalle.email}</div>}
                  <div className="mt-1"><Badge valor={detalle.estado_membresia} /> {detalle.fecha_fin && <span className="text-slate-500">vence {fecha(detalle.fecha_fin)}</span>}</div>
                </div>
              </div>
              {act && !act.error && act.resumen.ultimaVisita && (
                <p className="mt-4 rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
                  Última visita: {fecha(act.resumen.ultimaVisita.fecha)} · {act.resumen.ultimaVisita.hora}
                  {act.resumen.horaHabitual && <> · Hora habitual: {act.resumen.horaHabitual.desde}–{act.resumen.horaHabitual.hasta}</>}
                </p>
              )}
              <div className="mt-4 flex justify-between">
                <button className="btn-ghost" onClick={() => { setForm({ id: detalle.id, tipo_documento: detalle.tipo_documento, nro_documento: detalle.nro_documento, nombres: detalle.nombres, apellidos: detalle.apellidos, telefono: detalle.telefono || '', email: detalle.email || '', fecha_nacimiento: detalle.fecha_nacimiento || '' }); setDetalle(null); }}>Editar</button>
                {detalle.estado === 'activo' && <button className="btn-danger" onClick={() => baja(detalle.id)}>Dar de baja</button>}
              </div>
            </div>
          )}

          {tabFicha === 'membresias' && (
            <ul className="max-h-72 divide-y overflow-auto text-sm">
              {detalle.membresias.map((m) => <li key={m.id} className="flex justify-between py-2"><span>{m.plan} · {fecha(m.fecha_inicio)} – {fecha(m.fecha_fin)}</span><Badge valor={m.estado} /></li>)}
              {detalle.membresias.length === 0 && <li className="py-2 text-slate-400">Sin membresías</li>}
            </ul>
          )}

          {tabFicha === 'ingresos' && (
            !act ? <p className="text-sm text-slate-400">Cargando…</p>
            : act.error ? <Aviso>No se pudo cargar la actividad del socio.</Aviso>
            : (
              <div className="max-h-[60vh] space-y-5 overflow-y-auto pr-1">
                <ResumenIngresos resumen={act.resumen} />
                <ListaIngresos ingresos={act.ingresos} hoy={hoyISO()} diasIniciales={5} />
              </div>
            )
          )}

          {tabFicha === 'pagos' && (
            !act ? <p className="text-sm text-slate-400">Cargando…</p>
            : act.error ? <Aviso>No se pudo cargar los pagos.</Aviso>
            : act.pagos.length === 0 ? <Vacio>Sin pagos registrados.</Vacio>
            : (
              <ul className="max-h-72 divide-y overflow-auto text-sm">
                {act.pagos.map((p) => (
                  <li key={p.id} className="flex flex-wrap items-center justify-between gap-1 py-2">
                    <span>{fechaHora(p.fecha_pago)} · <span className="capitalize">{p.metodo}</span>{p.codigo_operacion && <span className="text-slate-400"> · op. {p.codigo_operacion}</span>} <span className="text-slate-400">· {p.plan}</span></span>
                    <span className="flex items-center gap-2">{soles(p.monto)} <Badge valor={p.estado} /></span>
                  </li>
                ))}
              </ul>
            )
          )}
        </Modal>
      )}
    </div>
  );
}
