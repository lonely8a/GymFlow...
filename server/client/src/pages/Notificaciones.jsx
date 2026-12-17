import { useCallback, useEffect, useState } from 'react';
import { api } from '../lib/api';
import { fechaHora, waLink } from '../lib/format';
import { Aviso, Badge, Titulo } from '../components/ui';

const ETIQUETA = { por_vencer: 'Por vencer', vence_hoy: 'Vence hoy', vencida: 'Vencida', derivacion: 'Consulta derivada', general: 'General' };

export default function Notificaciones() {
  const [lista, setLista] = useState([]);
  const [estado, setEstado] = useState('pendiente');
  const [error, setError] = useState('');
  const cargar = useCallback(() => api('/notificaciones', { params: { estado } }).then(setLista).catch((e) => setError(e.message)), [estado]);
  useEffect(() => { cargar(); }, [cargar]);

  const marcar = (id, est) => api(`/notificaciones/${id}`, { method: 'PATCH', body: { estado: est } }).then(cargar).catch((e) => setError(e.message));
  const enviarWA = (n) => { window.open(waLink(n.telefono, n.mensaje), '_blank', 'noopener'); marcar(n.id, 'enviada'); };

  return (
    <div>
      <Titulo>Recordatorios y alertas</Titulo>
      <p className="mb-4 text-sm text-slate-600">Cada mañana el sistema genera recordatorios para membresías que vencen en 3 días, hoy, o que vencieron hace 1 y 7 días. Envíalos con un clic por WhatsApp.</p>
      <Aviso>{error}</Aviso>
      <select className="input mb-4 max-w-[200px]" value={estado} onChange={(e) => setEstado(e.target.value)}>
        <option value="pendiente">Pendientes</option><option value="enviada">Enviadas</option><option value="">Todas</option>
      </select>
      <div className="space-y-3">
        {lista.map((n) => (
          <div key={n.id} className="card flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="mb-1 flex items-center gap-2 text-sm"><span className="font-semibold">{n.nombres ? `${n.nombres} ${n.apellidos}` : 'Sistema'}</span><span className="rounded bg-slate-100 px-2 text-xs">{ETIQUETA[n.tipo]}</span><Badge valor={n.estado} /></div>
              <p className="text-sm text-slate-700">{n.mensaje}</p>
              <div className="mt-1 text-xs text-slate-400">{fechaHora(n.created_at)}</div>
            </div>
            <div className="flex gap-2">
              {n.estado === 'pendiente' && n.tipo !== 'derivacion' && n.telefono && <button className="btn-primary" onClick={() => enviarWA(n)}>Enviar por WhatsApp</button>}
              {n.estado === 'pendiente' && <button className="btn-ghost" onClick={() => marcar(n.id, n.tipo === 'derivacion' ? 'leida' : 'enviada')}>Marcar como {n.tipo === 'derivacion' ? 'atendida' : 'enviada'}</button>}
            </div>
          </div>
        ))}
        {lista.length === 0 && <p className="card text-center text-slate-400">No hay notificaciones</p>}
      </div>
    </div>
  );
}
