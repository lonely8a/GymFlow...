import { useEffect, useRef, useState } from 'react';
import { api } from '../lib/api';
import { Aviso, Titulo } from '../components/ui';

const SUGERENCIAS = ['¿Cuál es el horario?', '¿Qué planes tienen y cuánto cuestan?', '¿Cuándo vence mi membresía?', '¿Cómo pago con Yape?'];

export default function Agente() {
  const [msgs, setMsgs] = useState([{ rol: 'agente', contenido: '¡Hola! Soy el asistente virtual. Pregúntame por horarios, planes, pagos o el estado de tu membresía.' }]);
  const [texto, setTexto] = useState('');
  const [conv, setConv] = useState(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');
  const fin = useRef(null);
  useEffect(() => { fin.current?.scrollIntoView({ behavior: 'smooth' }); }, [msgs]);

  async function enviar(t) {
    const contenido = (t ?? texto).trim();
    if (!contenido || cargando) return;
    setTexto(''); setError(''); setCargando(true);
    setMsgs((m) => [...m, { rol: 'usuario', contenido }]);
    try {
      const r = await api('/agente/mensajes', { method: 'POST', body: { conversacion_id: conv || undefined, texto: contenido } });
      setConv(r.conversacion_id);
      setMsgs((m) => [...m, { rol: 'agente', contenido: r.respuesta, derivada: r.derivada }]);
    } catch (e) { setError(e.message); } finally { setCargando(false); }
  }

  return (
    <div className="mx-auto max-w-2xl">
      <Titulo>Asistente virtual</Titulo>
      <div className="card flex h-[60vh] flex-col p-0">
        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {msgs.map((m, i) => (
            <div key={i} className={`flex ${m.rol === 'usuario' ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-2 text-sm ${m.rol === 'usuario' ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-800'}`}>
                {m.contenido}
                {m.derivada && <div className="mt-1 text-xs opacity-70">↪ Consulta derivada a un administrador</div>}
              </div>
            </div>
          ))}
          {cargando && <div className="text-sm text-slate-400">Escribiendo…</div>}
          <div ref={fin} />
        </div>
        <div className="border-t p-3">
          <div className="mb-2 flex flex-wrap gap-2">{msgs.length === 1 && SUGERENCIAS.map((s) => <button key={s} className="rounded-full bg-slate-100 px-3 py-1 text-xs hover:bg-slate-200" onClick={() => enviar(s)}>{s}</button>)}</div>
          <Aviso>{error}</Aviso>
          <form onSubmit={(e) => { e.preventDefault(); enviar(); }} className="flex gap-2">
            <input className="input" placeholder="Escribe tu consulta…" maxLength={500} value={texto} onChange={(e) => setTexto(e.target.value)} />
            <button className="btn-primary" disabled={cargando}>Enviar</button>
          </form>
        </div>
      </div>
    </div>
  );
}
