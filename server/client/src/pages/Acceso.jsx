import { useCallback, useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { api } from '../lib/api';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis } from 'recharts';
import { aLima, agruparPorDia, etiquetaDia, hora12 } from '../lib/fechas';
import { hoyISO } from '../lib/format';
import { Aviso, Chips, Seccion, Stat, Timeline, TimelineItem, Titulo, Vacio } from '../components/ui';

export default function Acceso() {
  const [resultado, setResultado] = useState(null);
  const [recientes, setRecientes] = useState([]);
  const [hoy, setHoy] = useState(null);       // contadores del día
  const [filtro, setFiltro] = useState('todos');
  const [doc, setDoc] = useState('');
  const [camara, setCamara] = useState(false);
  const [error, setError] = useState('');
  const scanner = useRef(null);
  const ultimo = useRef({ codigo: '', t: 0 });

  const cargar = useCallback(() => {
    api('/acceso/recientes').then(setRecientes).catch(() => {});
    api('/acceso/hoy').then(setHoy).catch(() => {});
  }, []);
  useEffect(() => { cargar(); }, [cargar]);

  const validar = useCallback(async (body) => {
    setError('');
    try { setResultado(await api('/acceso/validar', { method: 'POST', body })); cargar(); } catch (e) { setError(e.message); }
  }, [cargar]);

  async function iniciarCamara() {
    setError('');
    try {
      scanner.current = new Html5Qrcode('lector-qr');
      await scanner.current.start({ facingMode: 'environment' }, { fps: 10, qrbox: 240 }, (texto) => {
        const ahora = Date.now();
        if (texto === ultimo.current.codigo && ahora - ultimo.current.t < 4000) return; // evita lecturas repetidas
        ultimo.current = { codigo: texto, t: ahora };
        validar({ codigo: texto });
      });
      setCamara(true);
    } catch { setError('No se pudo abrir la cámara. Revisa el permiso del navegador (requiere HTTPS) o usa el documento.'); }
  }
  async function detener() {
    try { await scanner.current?.stop(); scanner.current?.clear(); } catch { /* ya detenido */ }
    setCamara(false);
  }
  useEffect(() => () => { scanner.current?.isScanning && scanner.current.stop().catch(() => {}); }, []);

  const grupos = agruparPorDia(
    recientes.filter((a) => filtro === 'todos' || a.resultado === filtro).map((a) => ({ ...a, ...aLima(a.fecha_hora) }))
  );

  return (
    <div>
      <Titulo>Control de acceso</Titulo>
      <Aviso>{error}</Aviso>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="card">
          <div id="lector-qr" className="mx-auto mb-3 w-full max-w-sm overflow-hidden rounded-lg bg-slate-100" style={{ minHeight: camara ? 0 : 80 }} />
          <div className="mb-4 flex gap-2">
            {!camara ? <button className="btn-primary" onClick={iniciarCamara}>Activar cámara y escanear QR</button> : <button className="btn-ghost" onClick={detener}>Detener cámara</button>}
          </div>
          <form onSubmit={(e) => { e.preventDefault(); if (doc) { validar({ documento: doc.trim() }); setDoc(''); } }} className="flex gap-2">
            <input className="input" placeholder="Ingreso manual: DNI / CE del socio" value={doc} onChange={(e) => setDoc(e.target.value)} />
            <button className="btn-ghost">Validar</button>
          </form>
        </div>

        <div className={`card flex items-center justify-center text-center ${resultado ? (resultado.permitido ? 'bg-emerald-50 ring-emerald-300' : 'bg-red-50 ring-red-300') : ''}`}>
          {!resultado ? <p className="text-slate-400">Escanea un código QR para validar el ingreso</p> : (
            <div>
              <div className="text-6xl">{resultado.permitido ? '✅' : '⛔'}</div>
              <div className="mt-2 text-2xl font-bold">{resultado.permitido ? 'INGRESO PERMITIDO' : 'INGRESO DENEGADO'}</div>
              {resultado.socio && <div className="mt-1 text-lg">{resultado.socio.nombre}</div>}
              {resultado.permitido && resultado.membresia && <div className="text-sm text-slate-600">{resultado.membresia.plan} · vence {String(resultado.membresia.fecha_fin).split('-').reverse().join('/')}</div>}
              {resultado.motivo && <div className="mt-1 font-medium text-red-700">{resultado.motivo}</div>}
              {resultado.duplicado && <div className="mt-1 text-sm text-slate-500">Ya registrado hace menos de 2 minutos</div>}
              <div className="mt-2 text-xs text-slate-500">Validado en {resultado.validacion_ms} ms</div>
            </div>
          )}
        </div>
      </div>

      <Seccion titulo="Hoy en la entrada" descripcion="Resumen del día (hora de Perú)" className="mt-6">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat titulo="Ingresos permitidos" valor={hoy ? hoy.permitidos : '—'} tonoColor="ok" />
          <Stat titulo="Denegados" valor={hoy ? hoy.denegados : '—'} tonoColor={hoy && hoy.denegados > 0 ? 'error' : undefined} />
          <Stat titulo="Socios distintos" valor={hoy ? hoy.unicos : '—'} />
          <Stat titulo="Último ingreso" valor={hoy && hoy.ultimo ? hora12(aLima(hoy.ultimo).hora) : '—'} nota={hoy && hoy.validacion_prom_ms != null ? `Validación prom. ${hoy.validacion_prom_ms} ms` : undefined} />
        </div>
        {hoy && hoy.permitidos > 0 && (
          <div className="card mt-3">
            <div className="mb-1 text-xs font-medium text-slate-500">Ingresos de hoy por hora</div>
            <ResponsiveContainer width="100%" height={110}>
              <BarChart data={hoy.porHora}><XAxis dataKey="hora" tick={{ fontSize: 10 }} interval={1} /><Tooltip /><Bar dataKey="total" name="Ingresos" fill="#10b981" radius={[3, 3, 0, 0]} /></BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </Seccion>

      <Seccion
        titulo="Últimos accesos"
        descripcion="Los 25 más recientes, agrupados por día"
        acciones={
          <Chips
            value={filtro}
            onChange={setFiltro}
            items={[
              { id: 'todos', label: 'Todos' },
              { id: 'permitido', label: 'Permitidos' },
              { id: 'denegado', label: 'Denegados' },
            ]}
          />
        }
      >
        <div className="card">
          {grupos.length === 0 && <Vacio>Sin accesos registrados.</Vacio>}
          <div className="space-y-5">
            {grupos.map(([f, filas]) => (
              <div key={f}>
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">{etiquetaDia(f, hoyISO())}</h3>
                <Timeline>
                  {filas.map((a) => (
                    <TimelineItem
                      key={a.id}
                      hora={hora12(a.hora)}
                      tonoColor={a.resultado === 'permitido' ? 'ok' : 'error'}
                      titulo={a.socio || 'No identificado'}
                      detalle={a.motivo || (a.resultado === 'permitido' ? 'Ingreso permitido' : '')}
                    />
                  ))}
                </Timeline>
              </div>
            ))}
          </div>
        </div>
      </Seccion>
    </div>
  );
}
