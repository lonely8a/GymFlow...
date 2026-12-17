import { useCallback, useEffect, useState } from 'react';
import { api } from '../lib/api';
import { hoyISO } from '../lib/format';
import { exportarCSV, exportarPDF, exportarXLSX } from '../lib/export';
import { Aviso, Tabla, Titulo } from '../components/ui';

const TIPOS = [['morosidad', 'Morosidad'], ['ingresos', 'Ingresos'], ['asistencia', 'Asistencia']];
const hace30 = () => new Date(Date.now() - 5 * 3600000 - 29 * 86400000).toISOString().slice(0, 10);

export default function Reportes() {
  const [tipo, setTipo] = useState('morosidad');
  const [desde, setDesde] = useState(hace30());
  const [hasta, setHasta] = useState(hoyISO());
  const [rep, setRep] = useState(null);
  const [error, setError] = useState('');
  const usaRango = tipo !== 'morosidad';

  const cargar = useCallback(() => {
    setError(''); setRep(null);
    api(`/reportes/${tipo}`, { params: usaRango ? { desde, hasta } : {} }).then(setRep).catch((e) => setError(e.message));
  }, [tipo, desde, hasta, usaRango]);
  useEffect(() => { cargar(); }, [cargar]);

  return (
    <div>
      <Titulo>Reportes y exportación</Titulo>
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div className="flex rounded-lg bg-white p-1 ring-1 ring-slate-300">
          {TIPOS.map(([k, t]) => <button key={k} onClick={() => setTipo(k)} className={`rounded-md px-3 py-1.5 text-sm font-medium ${tipo === k ? 'bg-brand-600 text-white' : 'text-slate-600'}`}>{t}</button>)}
        </div>
        {usaRango && (<>
          <label><span className="label">Desde</span><input type="date" className="input" value={desde} onChange={(e) => setDesde(e.target.value)} /></label>
          <label><span className="label">Hasta</span><input type="date" className="input" value={hasta} onChange={(e) => setHasta(e.target.value)} /></label>
        </>)}
        {rep && (
          <div className="ml-auto flex gap-2">
            <button className="btn-ghost" onClick={() => exportarPDF(rep)}>PDF</button>
            <button className="btn-ghost" onClick={() => exportarXLSX(rep)}>Excel</button>
            <button className="btn-ghost" onClick={() => exportarCSV(rep)}>CSV</button>
          </div>
        )}
      </div>
      <Aviso>{error}</Aviso>
      {!rep && !error && <p className="text-slate-500">Generando reporte…</p>}
      {rep && (<>
        <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
          {Object.entries(rep.resumen).map(([k, v]) => <div key={k} className="card py-3"><div className="text-xs text-slate-500">{k}</div><div className="text-xl font-bold">{typeof v === 'number' ? v.toLocaleString('es-PE') : v}</div></div>)}
        </div>
        <Tabla cols={rep.columnas.map(([, t]) => t)} vacio="Sin datos para el periodo">
          {rep.filas.map((f, i) => <tr key={i}>{rep.columnas.map(([k]) => <td key={k} className="td">{String(f[k] ?? '')}</td>)}</tr>)}
        </Tabla>
      </>)}
    </div>
  );
}
