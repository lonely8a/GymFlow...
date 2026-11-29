import { useCallback, useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { api } from '../lib/api';
import { fechaHora } from '../lib/format';
import { Aviso, Badge, Tabla, Titulo } from '../components/ui';

export default function Acceso() {
  const [resultado, setResultado] = useState(null);
  const [recientes, setRecientes] = useState([]);
  const [doc, setDoc] = useState('');
  const [camara, setCamara] = useState(false);
  const [error, setError] = useState('');
  const scanner = useRef(null);
  const ultimo = useRef({ codigo: '', t: 0 });

  const cargar = useCallback(() => api('/acceso/recientes').then(setRecientes).catch(() => {}), []);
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

      <h2 className="mb-2 mt-6 font-semibold">Últimos accesos</h2>
      <Tabla cols={['Hora', 'Socio', 'Resultado', 'Motivo']}>
        {recientes.map((a) => (
          <tr key={a.id}><td className="td">{fechaHora(a.fecha_hora)}</td><td className="td">{a.socio || 'No identificado'}</td><td className="td"><Badge valor={a.resultado} /></td><td className="td text-slate-500">{a.motivo || ''}</td></tr>
        ))}
      </Tabla>
    </div>
  );
}
