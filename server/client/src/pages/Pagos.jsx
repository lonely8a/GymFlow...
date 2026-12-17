import { useCallback, useEffect, useState } from 'react';
import { api } from '../lib/api';
import { fechaHora, soles } from '../lib/format';
import { comprobantePDF } from '../lib/export';
import { Aviso, Badge, Tabla, Titulo } from '../components/ui';

export default function Pagos() {
  const [lista, setLista] = useState([]);
  const [estado, setEstado] = useState('pendiente');
  const [error, setError] = useState('');

  const cargar = useCallback(() => api('/pagos', { params: { estado } }).then(setLista).catch((e) => setError(e.message)), [estado]);
  useEffect(() => { cargar(); }, [cargar]);

  async function resolver(p, accion) {
    setError('');
    let observacion;
    if (accion === 'rechazar') {
      observacion = prompt('Motivo del rechazo (ej. código no coincide con la app):');
      if (!observacion) return;
    }
    try { await api(`/pagos/${p.id}/verificar`, { method: 'PATCH', body: { accion, observacion } }); cargar(); } catch (err) { setError(err.message); }
  }

  async function comprobante(id) { comprobantePDF(await api(`/pagos/${id}`)); }

  return (
    <div>
      <Titulo>Verificación de pagos</Titulo>
      <p className="mb-4 text-sm text-slate-600">Compara el código de operación y el monto con la app de Yape/Plin o el estado de cuenta antes de verificar. El sistema bloquea códigos repetidos.</p>
      <Aviso>{error}</Aviso>
      <select className="input mb-4 max-w-[200px]" value={estado} onChange={(e) => setEstado(e.target.value)}>
        <option value="pendiente">Pendientes</option><option value="verificado">Verificados</option><option value="rechazado">Rechazados</option><option value="">Todos</option>
      </select>
      <Tabla cols={['Fecha', 'Socio', 'Plan', 'Medio / código', 'Monto', 'Estado', '']} vacio="No hay pagos en este estado">
        {lista.map((p) => (
          <tr key={p.id}>
            <td className="td">{fechaHora(p.fecha_pago)}</td>
            <td className="td font-medium">{p.apellidos}, {p.nombres}</td>
            <td className="td">{p.plan}</td>
            <td className="td capitalize">{p.metodo}{p.codigo_operacion && <span className="ml-1 rounded bg-slate-100 px-1.5 font-mono text-xs">{p.codigo_operacion}</span>}</td>
            <td className="td">{soles(p.monto)}</td>
            <td className="td"><Badge valor={p.estado} />{p.observacion && <div className="text-xs text-slate-500">{p.observacion}</div>}</td>
            <td className="td space-x-2 text-right text-sm">
              {p.estado === 'pendiente' && (<><button className="btn-primary px-2 py-1" onClick={() => resolver(p, 'verificar')}>Verificar</button><button className="btn-ghost px-2 py-1" onClick={() => resolver(p, 'rechazar')}>Rechazar</button></>)}
              {p.estado === 'verificado' && <button className="text-brand-600 hover:underline" onClick={() => comprobante(p.id)}>Comprobante PDF</button>}
            </td>
          </tr>
        ))}
      </Tabla>
    </div>
  );
}
