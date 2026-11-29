import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api } from '../lib/api';
import { soles } from '../lib/format';
import { Aviso, Titulo } from '../components/ui';

const COLORES = ['#4f46e5', '#0ea5e9', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'];
const MES = (m) => ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'][Number(m.slice(5)) - 1];

function Kpi({ titulo, valor, nota, alerta, to }) {
  const cuerpo = (
    <div className={`card ${alerta ? 'ring-2 ring-red-200' : ''}`}>
      <div className="text-xs font-medium uppercase tracking-wide text-slate-500">{titulo}</div>
      <div className="mt-1 text-3xl font-bold text-slate-900">{valor}</div>
      {nota && <div className="mt-1 text-xs text-slate-500">{nota}</div>}
    </div>
  );
  return to ? <Link to={to}>{cuerpo}</Link> : cuerpo;
}

export default function Dashboard() {
  const [d, setD] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api('/dashboard/kpis').then(setD).catch((e) => setError(e.message));
  }, []);

  if (error) return <Aviso>{error}</Aviso>;
  if (!d) return <p className="text-slate-500">Cargando indicadores…</p>;

  const ingresos = d.ingresosPorMes.map((r) => ({ ...r, mes: MES(r.mes) }));
  const altas = d.altasPorMes.map((r) => ({ ...r, mes: MES(r.mes) }));

  return (
    <div>
      <Titulo>Dashboard</Titulo>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Kpi titulo="Socios activos" valor={d.sociosActivos} nota={`${d.congelados} congelados`} to="/socios" />
        <Kpi titulo="Ingresos del mes" valor={soles(d.ingresosMesActual)} nota="Pagos verificados" to="/reportes" />
        <Kpi titulo="Tasa de morosidad" valor={`${d.tasaMorosidad}%`} nota={`${d.morosos} socios con membresía vencida`} alerta={d.tasaMorosidad > 15} to="/reportes" />
        <Kpi titulo="Por vencer (7 días)" valor={d.porVencer7d} nota="Oportunidad de renovación" to="/notificaciones" />
        <Kpi titulo="Pagos por verificar" valor={d.pagosPendientes} alerta={d.pagosPendientes > 0} to="/pagos" />
        <Kpi titulo="Ocupación ahora" valor={`${d.ocupacion.porcentaje}%`} nota={`${d.ocupacion.dentro} de ${d.ocupacion.aforo} (últimos 90 min)`} />
        <Kpi titulo="Retención (mes anterior)" valor={d.retencion.porcentaje == null ? '—' : `${d.retencion.porcentaje}%`} nota={`${d.retencion.renovadas} de ${d.retencion.base} renovaron`} />
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <div className="card">
          <h2 className="mb-3 font-semibold">Ingresos mensuales (S/)</h2>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={ingresos}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="mes" /><YAxis /><Tooltip formatter={(v) => soles(v)} /><Bar dataKey="total" name="Ingresos" fill="#4f46e5" radius={[4, 4, 0, 0]} /></BarChart>
          </ResponsiveContainer>
        </div>
        <div className="card">
          <h2 className="mb-3 font-semibold">Nuevos socios por mes</h2>
          <ResponsiveContainer width="100%" height={240}>
            <LineChart data={altas}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="mes" /><YAxis allowDecimals={false} /><Tooltip /><Line type="monotone" dataKey="total" name="Altas" stroke="#10b981" strokeWidth={2} /></LineChart>
          </ResponsiveContainer>
        </div>
        <div className="card">
          <h2 className="mb-3 font-semibold">Horas pico de asistencia (últimos 30 días)</h2>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={d.horasPico}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="hora" tick={{ fontSize: 10 }} /><YAxis allowDecimals={false} /><Tooltip /><Bar dataKey="total" name="Ingresos" fill="#0ea5e9" radius={[4, 4, 0, 0]} /></BarChart>
          </ResponsiveContainer>
        </div>
        <div className="grid grid-cols-2 gap-4">
          {[['Por plan (mes)', d.ingresosPorPlan, 'plan'], ['Por medio de pago (mes)', d.ingresosPorMetodo, 'metodo']].map(([t, data, key]) => (
            <div key={t} className="card">
              <h2 className="mb-1 text-sm font-semibold">{t}</h2>
              {data.length === 0 ? <p className="py-8 text-center text-xs text-slate-400">Sin pagos este mes</p> : (
                <ResponsiveContainer width="100%" height={220}>
                  <PieChart><Pie data={data} dataKey="total" nameKey={key} outerRadius={70}>{data.map((_, i) => <Cell key={i} fill={COLORES[i % COLORES.length]} />)}</Pie><Tooltip formatter={(v) => soles(v)} /><Legend wrapperStyle={{ fontSize: 11 }} /></PieChart>
                </ResponsiveContainer>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
