'use strict';
const express = require('express');
const { query } = require('../db');
const { asyncHandler } = require('../middleware/error');
const { authRequired, requireRole } = require('../middleware/auth');
const { hoyLima, tasaMorosidad } = require('../lib/dominio');

const router = express.Router();
router.use(authRequired, requireRole('admin', 'recepcionista'));

const MESES6 = `generate_series(date_trunc('month', $2::timestamp) - interval '5 months', date_trunc('month', $2::timestamp), interval '1 month')`;

// KPIs del dashboard (RF-10): una sola llamada para minimizar latencia (RNF-01)
router.get(
  '/kpis',
  asyncHandler(async (req, res) => {
    const gid = req.user.gid;
    const hoy = hoyLima();
    const [estados, ingresosMes, altasMes, porPlan, porMetodo, horas, ocupacion, pendientes, porVencer, retencion] = await Promise.all([
      query(`select estado_membresia as estado, count(*)::int as n from v_socios_estado where gimnasio_id=$1 and estado_socio='activo' group by 1`, [gid]),
      query(
        `select to_char(m.mes,'YYYY-MM') as mes, coalesce(sum(p.monto),0)::float as total
           from ${MESES6} m(mes)
           left join pagos p on p.gimnasio_id=$1 and p.estado='verificado'
                and date_trunc('month', p.fecha_pago at time zone 'America/Lima') = m.mes
          group by m.mes order by m.mes`, [gid, hoy]),
      query(
        `select to_char(m.mes,'YYYY-MM') as mes, count(s.id)::int as total
           from ${MESES6} m(mes)
           left join socios s on s.gimnasio_id=$1 and date_trunc('month', s.created_at at time zone 'America/Lima') = m.mes
          group by m.mes order by m.mes`, [gid, hoy]),
      query(
        `select pl.nombre as plan, sum(p.monto)::float as total
           from pagos p join membresias m on m.id=p.membresia_id join planes pl on pl.id=m.plan_id
          where p.gimnasio_id=$1 and p.estado='verificado' and (p.fecha_pago at time zone 'America/Lima') >= date_trunc('month', $2::timestamp)
          group by 1 order by 2 desc`, [gid, hoy]),
      query(
        `select p.metodo::text as metodo, sum(p.monto)::float as total from pagos p
          where p.gimnasio_id=$1 and p.estado='verificado' and (p.fecha_pago at time zone 'America/Lima') >= date_trunc('month', $2::timestamp)
          group by 1 order by 2 desc`, [gid, hoy]),
      query(
        `select extract(hour from a.fecha_hora at time zone 'America/Lima')::int as hora, count(*)::int as total
           from asistencias a where a.gimnasio_id=$1 and a.resultado='permitido' and a.fecha_hora >= now() - interval '30 days'
          group by 1 order by 1`, [gid]),
      query(
        `select (select count(distinct socio_id) from asistencias where gimnasio_id=$1 and resultado='permitido' and fecha_hora > now() - interval '90 minutes')::int as dentro,
                (select coalesce(sum(aforo),0) from sedes where gimnasio_id=$1 and activo)::int as aforo`, [gid]),
      query(`select count(*)::int as n from pagos where gimnasio_id=$1 and estado='pendiente'`, [gid]),
      query(`select count(*)::int as n from v_socios_estado where gimnasio_id=$1 and estado_socio='activo' and estado_membresia='vigente' and dias_restantes between 0 and 7`, [gid]),
      query(
        `select count(*)::int as total,
                count(*) filter (where exists (
                  select 1 from membresias n where n.socio_id=m.socio_id and n.id<>m.id and n.estado in ('activa','congelada')
                   and n.fecha_inicio > m.fecha_fin - 1 and n.fecha_inicio <= m.fecha_fin + 30))::int as renovadas
           from membresias m
          where m.gimnasio_id=$1 and m.estado='activa'
            and m.fecha_fin >= (date_trunc('month', $2::timestamp) - interval '1 month')::date
            and m.fecha_fin <  date_trunc('month', $2::timestamp)::date`, [gid, hoy]),
    ]);

    const cnt = Object.fromEntries(estados.rows.map((r) => [r.estado, r.n]));
    const vigentes = cnt.vigente || 0, vencidos = cnt.vencida || 0, congelados = cnt.congelada || 0;
    const horasMap = Object.fromEntries(horas.rows.map((r) => [r.hora, r.total]));
    const horasPico = Array.from({ length: 17 }, (_, i) => ({ hora: `${String(i + 6).padStart(2, '0')}:00`, total: horasMap[i + 6] || 0 }));
    const rt = retencion.rows[0];
    const oc = ocupacion.rows[0];

    res.json({
      sociosActivos: vigentes,
      morosos: vencidos,
      congelados,
      tasaMorosidad: tasaMorosidad(vencidos, vigentes + vencidos + congelados),
      porVencer7d: porVencer.rows[0].n,
      pagosPendientes: pendientes.rows[0].n,
      ingresosMesActual: ingresosMes.rows.at(-1)?.total || 0,
      ocupacion: { dentro: oc.dentro, aforo: oc.aforo, porcentaje: oc.aforo ? Math.round((oc.dentro / oc.aforo) * 100) : 0 },
      retencion: { base: rt.total, renovadas: rt.renovadas, porcentaje: rt.total ? Math.round((rt.renovadas / rt.total) * 1000) / 10 : null },
      ingresosPorMes: ingresosMes.rows,
      altasPorMes: altasMes.rows,
      ingresosPorPlan: porPlan.rows,
      ingresosPorMetodo: porMetodo.rows,
      horasPico,
    });
  })
);

module.exports = router;
