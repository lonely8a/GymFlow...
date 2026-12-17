import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api } from '../lib/api';
import { soles } from '../lib/format';
import { Aviso, BarraSegmentada, ProgressBar, Seccion, Tabs, Titulo } from '../components/ui';

const COLORES = ['#4f46e5', '#0ea5e9', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'];
const MES = (m) => ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'][Number(m.slice(5)) - 1];

function Kpi({ titulo, valor, nota, alerta, to }) {
  const cuerpo = (
    <div className={`card h-full ${alerta ? 'ring-2 ring-red-200' : ''}`}>
      <div className="text-xs font-medium uppercase tracking-wide text-slate-500">{titulo}</div>
      <div className="mt-1 text-3xl font-bold text-slate-900">{valor}</div>
      {nota && <div className="mt-1 text-xs text-slate-500">{nota}</div>}
    </div>
  );
  return to ? <Link to={to}>{cuerpo}</Link> : cuerpo;
}

const Grafico = ({ titulo, nota, children }) => (
  <div className="card">
    <h3 className="font-semibold">{titulo}</h3>
    {nota && <p className="mb-2 text-xs text-slate-500">{nota}</p>}
    <div className={nota ? '' : 'mt-3'}>{children}</div>
  </div>
);

const Torta = ({ titulo, data, clave }) => (
  <Grafico titulo={titulo}>
    {data.length === 0 ? <p className="py-10 text-center text-xs text-slate-400">Sin pagos este mes</p> : (
      <ResponsiveContainer width="100%" height={230}>
        <PieChart><Pie data={data} dataKey="total" nameKey={clave} outerRadius={75}>{data.map((_, i) => <Cell key={i} fill={COLORES[i % COLORES.length]} />)}</Pie><Tooltip formatter={(v) => soles(v)} /><Legend wrapperStyle={{ fontSize: 11 }} /></PieChart>
      </ResponsiveContainer>
    )}
  </Grafico>
);

/* ------------------------------- Pestañas ------------------------------- */
function Resumen({ d }) {
  const pendientes = [
    d.pagosPendientes > 0 && { texto: `${d.pagosPendientes} ${d.pagosPendientes === 1 ? 'pago espera' : 'pagos esperan'} verificación`, to: '/pagos', tono: 'bg-amber-50 text-amber-900 ring-amber-200' },
    d.porVencer7d > 0 && { texto: `${d.porVencer7d} ${d.porVencer7d === 1 ? 'membresía vence' : 'membresías vencen'} en 7 días`, to: '/notificaciones', tono: 'bg-sky-50 text-sky-900 ring-sky-200' },
    d.tasaMorosidad > 15 && { texto: `Morosidad alta: ${d.tasaMorosidad}% de los socios`, to: '/reportes', tono: 'bg-red-50 text-red-900 ring-red-200' },
  ].filter(Boolean);

  return (
    <div>
      <Seccion titulo="Requiere atención" descripcion="Pendientes del día">
        {pendientes.length === 0 ? (
          <p className="rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-800">Todo al día: no hay pagos por verificar ni vencimientos próximos.</p>
        ) : (
          <div className="grid gap-3 md:grid-cols-3">
            {pendientes.map((p) => <Link key={p.to} to={p.to} className={`rounded-lg px-4 py-3 text-sm font-medium ring-1 hover:opacity-90 ${p.tono}`}>{p.texto} →</Link>)}
          </div>
        )}
      </Seccion>

      <Seccion titulo="Negocio" descripcion="Socios e ingresos">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Kpi titulo="Socios activos" valor={d.sociosActivos} nota={`${d.congelados} congelados`} to="/socios" />
          <Kpi titulo="Ingresos del mes" valor={soles(d.ingresosMesActual)} nota="Pagos verificados" to="/reportes" />
          <Kpi titulo="Tasa de morosidad" valor={`${d.tasaMorosidad}%`} nota={`${d.morosos} con membresía vencida`} alerta={d.tasaMorosidad > 15} to="/reportes" />
          <Kpi titulo="Retención (mes anterior)" valor={d.retencion.porcentaje == null ? '—' : `${d.retencion.porcentaje}%`} nota={`${d.retencion.renovadas} de ${d.retencion.base} renovaron`} />
        </div>
      </Seccion>

      <Seccion titulo="Operación de hoy" descripcion="Estado del gimnasio ahora mismo">
        <div className="grid gap-4 md:grid-cols-3">
          <Kpi titulo="Ocupación ahora" valor={`${d.ocupacion.porcentaje}%`} nota={`${d.ocupacion.dentro} de ${d.ocupacion.aforo} (últimos 90 min)`} />
          <Kpi titulo="Pagos por verificar" valor={d.pagosPendientes} alerta={d.pagosPendientes > 0} to="/pagos" />
          <Kpi titulo="Por vencer (7 días)" valor={d.porVencer7d} nota="Oportunidad de renovación" to="/notificaciones" />
        </div>
      </Seccion>
    </div>
  );
}

function Finanzas({ d }) {
  const ingresos = d.ingresosPorMes.map((r) => ({ ...r, mes: MES(r.mes) }));
  return (
    <div>
      <Seccion titulo="Evolución" descripcion="Últimos 6 meses, solo pagos verificados">
        <Grafico titulo="Ingresos mensuales (S/)">
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={ingresos}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="mes" /><YAxis /><Tooltip formatter={(v) => soles(v)} /><Bar dataKey="total" name="Ingresos" fill="#4f46e5" radius={[4, 4, 0, 0]} /></BarChart>
          </ResponsiveContainer>
        </Grafico>
      </Seccion>
      <Seccion titulo="Composición del mes" descripcion="Cómo se reparten los ingresos del mes actual">
        <div className="grid gap-4 md:grid-cols-2">
          <Torta titulo="Por plan" data={d.ingresosPorPlan} clave="plan" />
          <Torta titulo="Por medio de pago" data={d.ingresosPorMetodo} clave="metodo" />
        </div>
      </Seccion>
    </div>
  );
}

function Asistencia({ d }) {
  const oc = d.ocupacion;
  const tono = oc.porcentaje >= 85 ? 'error' : oc.porcentaje >= 60 ? 'aviso' : 'ok';
  return (
    <div>
      <Seccion titulo="Ocupación ahora" descripcion="Socios con ingreso en los últimos 90 minutos">
        <div className="card">
          <ProgressBar valor={oc.dentro} max={oc.aforo || 1} tonoColor={tono} etiqueta={`${oc.dentro} de ${oc.aforo} personas de aforo`} derecha={`${oc.porcentaje}%`} />
        </div>
      </Seccion>
      <Seccion titulo="Horas pico" descripcion="Ingresos permitidos de los últimos 30 días, por hora">
        <Grafico titulo="Ingresos por hora del día">
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={d.horasPico}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="hora" tick={{ fontSize: 10 }} /><YAxis allowDecimals={false} /><Tooltip /><Bar dataKey="total" name="Ingresos" fill="#0ea5e9" radius={[4, 4, 0, 0]} /></BarChart>
          </ResponsiveContainer>
        </Grafico>
      </Seccion>
    </div>
  );
}

function Socios({ d }) {
  const altas = d.altasPorMes.map((r) => ({ ...r, mes: MES(r.mes) }));
  return (
    <div>
      <Seccion titulo="Estado de las membresías" descripcion="Reparto de los socios activos">
        <div className="card">
          <BarraSegmentada segmentos={[
            { label: 'Vigentes', valor: d.sociosActivos, tonoColor: 'ok' },
            { label: 'Vencidas', valor: d.morosos, tonoColor: 'error' },
            { label: 'Congeladas', valor: d.congelados, tonoColor: 'info' },
          ]} />
        </div>
      </Seccion>
      <Seccion titulo="Retención" descripcion="Socios del mes anterior que renovaron">
        <div className="card">
          {d.retencion.porcentaje == null
            ? <p className="text-sm text-slate-400">Aún no hay datos del mes anterior.</p>
            : <ProgressBar valor={d.retencion.renovadas} max={d.retencion.base} tonoColor={d.retencion.porcentaje >= 60 ? 'ok' : 'aviso'} etiqueta={`${d.retencion.renovadas} de ${d.retencion.base} renovaron`} derecha={`${d.retencion.porcentaje}%`} />}
        </div>
      </Seccion>
      <Seccion titulo="Crecimiento" descripcion="Nuevos socios registrados por mes">
        <Grafico titulo="Altas mensuales">
          <ResponsiveContainer width="100%" height={240}>
            <LineChart data={altas}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="mes" /><YAxis allowDecimals={false} /><Tooltip /><Line type="monotone" dataKey="total" name="Altas" stroke="#10b981" strokeWidth={2} /></LineChart>
          </ResponsiveContainer>
        </Grafico>
      </Seccion>
    </div>
  );
}

export default function Dashboard() {
  const [d, setD] = useState(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('resumen');

  useEffect(() => { api('/dashboard/kpis').then(setD).catch((e) => setError(e.message)); }, []);

  if (error) return <Aviso>{error}</Aviso>;
  if (!d) return <p className="text-slate-500">Cargando indicadores…</p>;

  const tabs = [
    { id: 'resumen', label: 'Resumen', count: d.pagosPendientes + d.porVencer7d || undefined },
    { id: 'finanzas', label: 'Finanzas' },
    { id: 'asistencia', label: 'Asistencia' },
    { id: 'socios', label: 'Socios' },
  ];

  return (
    <div>
      <Titulo>Dashboard</Titulo>
      <Tabs items={tabs} value={tab} onChange={setTab} className="mb-6" />
      {tab === 'resumen' && <Resumen d={d} />}
      {tab === 'finanzas' && <Finanzas d={d} />}
      {tab === 'asistencia' && <Asistencia d={d} />}
      {tab === 'socios' && <Socios d={d} />}
    </div>
  );
}
