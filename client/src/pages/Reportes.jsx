import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../lib/api';
import { hoyISO, soles } from '../lib/format';
import Dona from '../components/Dona';
import { exportarCSV, exportarPDF, exportarXLSX } from '../lib/export';
import { Aviso, Tabla, Titulo } from '../components/ui';

const TIPOS = [['morosidad', 'Morosidad'], ['ingresos', 'Ingresos'], ['asistencia', 'Asistencia']];

// Agrupa filas por una clave y suma (por defecto cuenta filas): [{ nombre, valor }]
const sumarPor = (filas, clave, valor = () => 1) =>
  Object.entries(filas.reduce((o, f) => { const k = f[clave] || '—'; o[k] = (o[k] || 0) + valor(f); return o; }, {})).map(([nombre, v]) => ({ nombre, valor: v }));

// Gráficos circulares de cada reporte, calculados con las mismas filas de la tabla
function donasDe(tipo, rep) {
  const f = rep.filas;
  if (tipo === 'morosidad') {
    const tramos = [['1 a 15 días', 1, 15], ['16 a 30 días', 16, 30], ['31 a 60 días', 31, 60], ['Más de 60 días', 61, Infinity]];
    return [
      { titulo: 'Morosos por plan', nota: 'Socios con membresía vencida', datos: sumarPor(f, 'plan'), centro: { titulo: 'morosos' } },
      { titulo: 'Antigüedad de la deuda', nota: 'Días transcurridos desde el vencimiento', centro: { titulo: 'morosos' },
        datos: tramos.map(([nombre, a, b]) => ({ nombre, valor: f.filter((x) => x.dias_vencido >= a && x.dias_vencido <= b).length })) },
    ];
  }
  if (tipo === 'ingresos') {
    const m = (x) => Number(x.monto);
    return [
      { titulo: 'Ingresos por medio de pago', nota: 'Pagos verificados del periodo', datos: sumarPor(f, 'metodo', m), formato: soles },
      { titulo: 'Ingresos por plan', nota: 'Pagos verificados del periodo', datos: sumarPor(f, 'plan', m), formato: soles },
    ];
  }
  const turno = (x) => { const h = parseInt(x.franja, 10); return h < 12 ? 'Mañana (hasta 11:59)' : h < 18 ? 'Tarde (12:00 a 17:59)' : 'Noche (desde 18:00)'; };
  const porTurno = {};
  for (const x of f) porTurno[turno(x)] = (porTurno[turno(x)] || 0) + x.ingresos;
  return [
    { titulo: 'Ingresos por turno', nota: 'Ingresos permitidos del periodo', datos: Object.entries(porTurno).map(([nombre, valor]) => ({ nombre, valor })), centro: { titulo: 'ingresos' } },
    { titulo: 'Accesos permitidos y denegados', nota: 'Resultado de la validación del QR',
      datos: [{ nombre: 'Permitidos', valor: f.reduce((a, x) => a + x.ingresos, 0), color: '#10b981' }, { nombre: 'Denegados', valor: f.reduce((a, x) => a + x.denegados, 0), color: '#ef4444' }], centro: { titulo: 'accesos' } },
  ];
}

const hace30 = () => new Date(Date.now() - 5 * 3600000 - 29 * 86400000).toISOString().slice(0, 10);

export default function Reportes() {
  const [tipo, setTipo] = useState('morosidad');
  const [desde, setDesde] = useState(hace30());
  const [hasta, setHasta] = useState(hoyISO());
  const [rep, setRep] = useState(null);
  const [error, setError] = useState('');
  const usaRango = tipo !== 'morosidad';
  const donas = useMemo(() => (rep ? donasDe(tipo, rep) : []), [tipo, rep]);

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
        <div className="mb-4 grid gap-4 md:grid-cols-2">
          {donas.map((d) => <Dona key={d.titulo} {...d} />)}
        </div>
        <Tabla cols={rep.columnas.map(([, t]) => t)} vacio="Sin datos para el periodo">
          {rep.filas.map((f, i) => <tr key={i}>{rep.columnas.map(([k]) => <td key={k} className="td">{String(f[k] ?? '')}</td>)}</tr>)}
        </Tabla>
      </>)}
    </div>
  );
}
