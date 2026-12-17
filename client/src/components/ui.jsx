import { ESTADO_COLOR } from '../lib/format';

export function Badge({ valor }) {
  return <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${ESTADO_COLOR[valor] || 'bg-slate-100 text-slate-600'}`}>{String(valor).replace('_', ' ')}</span>;
}

export function Modal({ titulo, onClose, children, ancho = 'max-w-lg' }) {
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/50 p-4" onMouseDown={onClose}>
      <div className={`mt-10 w-full ${ancho} rounded-xl bg-white p-6 shadow-xl`} onMouseDown={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">{titulo}</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-700" aria-label="Cerrar">✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}

export const Campo = ({ label, children }) => (
  <label className="block"><span className="label">{label}</span>{children}</label>
);

export const Titulo = ({ children, acciones }) => (
  <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
    <h1 className="text-2xl font-bold text-slate-900">{children}</h1>
    <div className="flex flex-wrap gap-2">{acciones}</div>
  </div>
);

export const Aviso = ({ tipo = 'error', children }) =>
  children ? (
    <div className={`mb-3 rounded-lg px-3 py-2 text-sm ${tipo === 'error' ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-700'}`}>{children}</div>
  ) : null;

export const Tabla = ({ cols, children, vacio = 'Sin registros' }) => (
  <div className="card overflow-x-auto p-0">
    <table className="w-full min-w-[640px]">
      <thead className="border-b bg-slate-50"><tr>{cols.map((c) => <th key={c} className="th">{c}</th>)}</tr></thead>
      <tbody className="divide-y">{children}</tbody>
    </table>
    {Array.isArray(children) && children.length === 0 && <p className="p-6 text-center text-sm text-slate-400">{vacio}</p>}
  </div>
);

/* ---------------------------------------------------------------------------
   Organizadores visuales reutilizables
   (las clases de Tailwind van completas en estos mapas para que no se purguen)
--------------------------------------------------------------------------- */
const TONO = {
  ok: { punto: 'bg-emerald-500', barra: 'bg-emerald-500', texto: 'text-emerald-700', fondo: 'bg-emerald-50' },
  error: { punto: 'bg-red-500', barra: 'bg-red-500', texto: 'text-red-700', fondo: 'bg-red-50' },
  aviso: { punto: 'bg-amber-500', barra: 'bg-amber-500', texto: 'text-amber-700', fondo: 'bg-amber-50' },
  info: { punto: 'bg-brand-600', barra: 'bg-brand-600', texto: 'text-brand-700', fondo: 'bg-brand-50' },
  neutro: { punto: 'bg-slate-400', barra: 'bg-slate-400', texto: 'text-slate-600', fondo: 'bg-slate-50' },
};
export const tono = (t) => TONO[t] || TONO.neutro;

/** Pestañas: items = [{ id, label, count? }]. */
export function Tabs({ items, value, onChange, className = '' }) {
  return (
    <div role="tablist" className={`flex gap-1 overflow-x-auto border-b border-slate-200 ${className}`}>
      {items.map((t) => {
        const activa = value === t.id;
        return (
          <button
            key={t.id}
            role="tab"
            type="button"
            aria-selected={activa}
            onClick={() => onChange(t.id)}
            className={`-mb-px flex shrink-0 items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition ${
              activa ? 'border-brand-600 text-brand-700' : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-800'
            }`}
          >
            {t.label}
            {t.count != null && <span className={`rounded-full px-1.5 text-xs ${activa ? 'bg-brand-100 text-brand-700' : 'bg-slate-100 text-slate-600'}`}>{t.count}</span>}
          </button>
        );
      })}
    </div>
  );
}

/** Filtros tipo "chip": items = [{ id, label, count? }]. */
export function Chips({ items, value, onChange }) {
  return (
    <div className="flex flex-wrap gap-2" role="group">
      {items.map((c) => (
        <button
          key={c.id}
          type="button"
          aria-pressed={value === c.id}
          onClick={() => onChange(c.id)}
          className={`rounded-full px-3 py-1 text-xs font-medium ring-1 transition ${
            value === c.id ? 'bg-brand-600 text-white ring-brand-600' : 'bg-white text-slate-600 ring-slate-300 hover:bg-slate-50'
          }`}
        >
          {c.label}{c.count != null && <span className="ml-1 opacity-75">{c.count}</span>}
        </button>
      ))}
    </div>
  );
}

/** Tarjeta de dato: título, valor grande y nota. */
export function Stat({ titulo, valor, nota, tonoColor, className = '' }) {
  return (
    <div className={`rounded-xl p-4 ring-1 ring-slate-200 ${tonoColor ? tono(tonoColor).fondo : 'bg-white'} ${className}`}>
      <div className="text-xs font-medium uppercase tracking-wide text-slate-500">{titulo}</div>
      <div className={`mt-1 text-2xl font-bold ${tonoColor ? tono(tonoColor).texto : 'text-slate-900'}`}>{valor}</div>
      {nota && <div className="mt-0.5 text-xs text-slate-500">{nota}</div>}
    </div>
  );
}

/** Barra de progreso con etiqueta opcional. */
export function ProgressBar({ valor, max = 100, tonoColor = 'info', etiqueta, derecha }) {
  const pct = Math.max(0, Math.min(100, max ? (valor / max) * 100 : 0));
  return (
    <div>
      {(etiqueta || derecha) && (
        <div className="mb-1 flex justify-between text-xs text-slate-600"><span>{etiqueta}</span><span>{derecha}</span></div>
      )}
      <div className="h-2.5 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
        <div className={`h-full rounded-full ${tono(tonoColor).barra}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

/** Barra segmentada (reparto): segmentos = [{ label, valor, tonoColor }]. */
export function BarraSegmentada({ segmentos }) {
  const total = segmentos.reduce((a, s) => a + s.valor, 0);
  return (
    <div>
      <div className="flex h-3 overflow-hidden rounded-full bg-slate-100">
        {total > 0 && segmentos.map((s) => s.valor > 0 && (
          <div key={s.label} className={tono(s.tonoColor).barra} style={{ width: `${(s.valor / total) * 100}%` }} title={`${s.label}: ${s.valor}`} />
        ))}
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
        {segmentos.map((s) => (
          <li key={s.label} className="flex items-center gap-1.5">
            <span className={`h-2 w-2 rounded-full ${tono(s.tonoColor).punto}`} />{s.label} <b className="text-slate-900">{s.valor}</b>
            {total > 0 && <span className="text-slate-400">({Math.round((s.valor / total) * 100)}%)</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Sección con encabezado: agrupa contenido relacionado. */
export function Seccion({ titulo, descripcion, acciones, children, className = '' }) {
  return (
    <section className={`mb-6 ${className}`}>
      <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-slate-900">{titulo}</h2>
          {descripcion && <p className="text-xs text-slate-500">{descripcion}</p>}
        </div>
        {acciones}
      </div>
      {children}
    </section>
  );
}

/** Línea de tiempo vertical. Hijos: <TimelineItem />. */
export function Timeline({ children }) {
  return <ol className="relative ml-2 border-l-2 border-slate-200">{children}</ol>;
}

export function TimelineItem({ hora, titulo, detalle, tonoColor = 'neutro', derecha }) {
  return (
    <li className="relative pb-4 pl-5 last:pb-0">
      <span className={`absolute -left-[7px] top-1.5 h-3 w-3 rounded-full ring-4 ring-white ${tono(tonoColor).punto}`} />
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-baseline gap-2">
            {hora && <span className="text-sm font-semibold tabular-nums text-slate-900">{hora}</span>}
            <span className="text-sm text-slate-800">{titulo}</span>
          </div>
          {detalle && <div className="mt-0.5 text-xs text-slate-500">{detalle}</div>}
        </div>
        {derecha}
      </div>
    </li>
  );
}

export const Vacio = ({ children }) => <p className="rounded-lg bg-slate-50 p-4 text-center text-sm text-slate-400">{children}</p>;
