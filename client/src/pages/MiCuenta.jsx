import { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { api } from '../lib/api';
import { fecha, fechaHora, soles } from '../lib/format';
import { Aviso, Badge, Titulo } from '../components/ui';

export default function MiCuenta() {
  const [d, setD] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => { api('/mi-cuenta').then(setD).catch((e) => setError(e.message)); }, []);
  if (error) return <Aviso>{error}</Aviso>;
  if (!d) return <p className="text-slate-500">Cargando…</p>;
  const { socio: s, pagos, gimnasio: g } = d;
  const ok = s.estado_membresia === 'vigente';

  return (
    <div className="mx-auto max-w-md">
      <Titulo>Hola, {s.nombres}</Titulo>
      <div className="card text-center">
        <p className="mb-3 text-sm text-slate-500">Muestra este código en la entrada</p>
        <div className={`mx-auto inline-block rounded-xl p-4 ring-4 ${ok ? 'ring-emerald-300' : 'ring-red-300'}`}><QRCodeSVG value={s.codigo_qr} size={200} /></div>
        <div className="mt-4"><Badge valor={s.estado_membresia} /></div>
        {s.plan && <div className="mt-2 text-sm">{s.plan} · vence el <b>{fecha(s.fecha_fin)}</b>{ok && ` (${s.dias_restantes} días)`}</div>}
        {!ok && <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">Renueva por Yape o Plin al {g.yape_numero || g.plin_numero || 'número de recepción'} y envía tu código de operación.</p>}
      </div>
      <h2 className="mb-2 mt-6 font-semibold">Mis últimos pagos</h2>
      <div className="card divide-y p-0">
        {pagos.map((p, i) => <div key={i} className="flex items-center justify-between px-4 py-2 text-sm"><span>{fechaHora(p.fecha_pago)} · <span className="capitalize">{p.metodo}</span></span><span>{soles(p.monto)} <Badge valor={p.estado} /></span></div>)}
        {pagos.length === 0 && <p className="p-4 text-center text-sm text-slate-400">Sin pagos registrados</p>}
      </div>
      <p className="mt-4 text-center text-xs text-slate-400">{g.nombre} · {g.horario}</p>
    </div>
  );
}
