import { ESTADO_COLOR } from '../lib/format';

export function Badge({ valor }) {
  return <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${ESTADO_COLOR[valor] || 'bg-slate-100 text-slate-600'}`}>{String(valor).replace('_', ' ')}</span>;
}

export function Modal({ titulo, onClose, children }) {
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/50 p-4" onMouseDown={onClose}>
      <div className="mt-10 w-full max-w-lg rounded-xl bg-white p-6 shadow-xl" onMouseDown={(e) => e.stopPropagation()}>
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
