import { useCallback, useEffect, useState } from 'react';
import { api } from '../lib/api';
import { fecha, soles } from '../lib/format';
import { Aviso, Badge, Campo, Modal, Tabla, Titulo } from '../components/ui';

export default function Membresias() {
  const [lista, setLista] = useState([]);
  const [estado, setEstado] = useState('');
  const [planes, setPlanes] = useState([]);
  const [form, setForm] = useState(null);
  const [busca, setBusca] = useState('');
  const [resultados, setResultados] = useState([]);
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');

  const cargar = useCallback(() => api('/membresias', { params: { estado } }).then(setLista).catch((e) => setError(e.message)), [estado]);
  useEffect(() => { cargar(); }, [cargar]);
  useEffect(() => { api('/planes').then(setPlanes).catch(() => {}); }, []);
  useEffect(() => {
    if (busca.length < 2) return setResultados([]);
    const t = setTimeout(() => api('/socios', { params: { q: busca } }).then((r) => setResultados(r.filter((s) => s.estado_socio === 'activo').slice(0, 6))), 250);
    return () => clearTimeout(t);
  }, [busca]);

  const plan = planes.find((p) => p.id === form?.plan_id);
  const requiereCodigo = form && form.metodo !== 'efectivo';

  async function guardar(e) {
    e.preventDefault(); setError('');
    try {
      const r = await api('/membresias', {
        method: 'POST',
        body: { socio_id: form.socio.socio_id, plan_id: form.plan_id, pago: { metodo: form.metodo, codigo_operacion: requiereCodigo ? form.codigo : undefined } },
      });
      setOk(r.membresia.estado === 'activa' ? 'Membresía activada (pago en efectivo verificado).' : 'Membresía registrada. Queda pendiente hasta verificar el pago en la sección Pagos.');
      setForm(null); setBusca(''); cargar();
    } catch (err) { setError(err.message); }
  }

  async function accion(id, a) {
    setError('');
    try { await api(`/membresias/${id}/${a}`, { method: 'POST' }); cargar(); } catch (err) { setError(err.message); }
  }

  return (
    <div>
      <Titulo acciones={<button className="btn-primary" onClick={() => { setError(''); setForm({ socio: null, plan_id: planes[0]?.id, metodo: 'yape', codigo: '' }); }}>+ Alta / Renovación</button>}>Membresías</Titulo>
      <Aviso>{error}</Aviso><Aviso tipo="ok">{ok}</Aviso>
      <select className="input mb-4 max-w-[220px]" value={estado} onChange={(e) => setEstado(e.target.value)}>
        <option value="">Todas</option>{['pendiente', 'activa', 'congelada', 'cancelada'].map((s) => <option key={s}>{s}</option>)}
      </select>
      <Tabla cols={['Socio', 'Plan', 'Vigencia', 'Pagado / Precio', 'Estado', '']}>
        {lista.map((m) => (
          <tr key={m.id}>
            <td className="td font-medium">{m.apellidos}, {m.nombres}</td>
            <td className="td">{m.plan}</td>
            <td className="td">{fecha(m.fecha_inicio)} – {fecha(m.fecha_fin)}</td>
            <td className="td">{soles(m.pagado)} / {soles(m.precio_pactado)}</td>
            <td className="td"><Badge valor={m.estado} /></td>
            <td className="td space-x-3 text-right text-sm">
              {m.estado === 'activa' && <button className="text-sky-700 hover:underline" onClick={() => accion(m.id, 'congelar')}>Congelar</button>}
              {m.estado === 'congelada' && <button className="text-sky-700 hover:underline" onClick={() => accion(m.id, 'descongelar')}>Descongelar</button>}
              {['pendiente', 'activa', 'congelada'].includes(m.estado) && <button className="text-red-600 hover:underline" onClick={() => confirm('¿Cancelar la membresía?') && accion(m.id, 'cancelar')}>Cancelar</button>}
            </td>
          </tr>
        ))}
      </Tabla>

      {form && (
        <Modal titulo="Alta / renovación de membresía" onClose={() => setForm(null)}>
          <form onSubmit={guardar} className="space-y-3">
            <Campo label="Socio">
              {form.socio ? (
                <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-sm"><span>{form.socio.apellidos}, {form.socio.nombres} · {form.socio.nro_documento}</span><button type="button" className="text-brand-600" onClick={() => setForm({ ...form, socio: null })}>Cambiar</button></div>
              ) : (
                <>
                  <input className="input" placeholder="Buscar por nombre o DNI…" value={busca} onChange={(e) => setBusca(e.target.value)} />
                  <ul className="mt-1 divide-y rounded-lg border">{resultados.map((s) => <li key={s.socio_id}><button type="button" className="w-full px-3 py-2 text-left text-sm hover:bg-slate-50" onClick={() => setForm({ ...form, socio: s })}>{s.apellidos}, {s.nombres} · {s.nro_documento}</button></li>)}</ul>
                </>
              )}
            </Campo>
            <Campo label="Plan">
              <select className="input" value={form.plan_id} onChange={(e) => setForm({ ...form, plan_id: e.target.value })}>{planes.map((p) => <option key={p.id} value={p.id}>{p.nombre} · {p.duracion_dias} días · {soles(p.precio)}</option>)}</select>
            </Campo>
            <div className="grid grid-cols-2 gap-3">
              <Campo label="Medio de pago"><select className="input" value={form.metodo} onChange={(e) => setForm({ ...form, metodo: e.target.value })}>{['yape', 'plin', 'transferencia', 'efectivo'].map((m) => <option key={m}>{m}</option>)}</select></Campo>
              {requiereCodigo && <Campo label={form.metodo === 'yape' ? 'Código de operación (8 dígitos)' : 'Código de operación'}><input className="input" value={form.codigo} onChange={(e) => setForm({ ...form, codigo: e.target.value })} required /></Campo>}
            </div>
            {plan && <p className="text-sm text-slate-600">Monto a cobrar: <b>{soles(plan.precio)}</b>. {requiereCodigo ? 'La membresía se activa cuando se verifique el pago.' : 'Se activa de inmediato.'}</p>}
            <Aviso>{error}</Aviso>
            <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={() => setForm(null)}>Cancelar</button><button className="btn-primary" disabled={!form.socio}>Registrar</button></div>
          </form>
        </Modal>
      )}
    </div>
  );
}
