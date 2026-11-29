'use strict';
const express = require('express');
const { query } = require('../db');
const { asyncHandler } = require('../middleware/error');
const { authRequired, requireRole } = require('../middleware/auth');
const { hoyLima, sumarDias, tasaMorosidad } = require('../lib/dominio');

const router = express.Router();
router.use(authRequired, requireRole('admin', 'recepcionista'));

// El frontend exporta a PDF / XLSX / CSV (jsPDF + SheetJS) a partir de este JSON (RF-08, RF-09)
function rango(req) {
  const hasta = /^\d{4}-\d{2}-\d{2}$/.test(req.query.hasta || '') ? req.query.hasta : hoyLima();
  const desde = /^\d{4}-\d{2}-\d{2}$/.test(req.query.desde || '') ? req.query.desde : sumarDias(hasta, -29);
  return { desde, hasta };
}

router.get(
  '/morosidad',
  asyncHandler(async (req, res) => {
    const { rows } = await query(
      `select v.nombres || ' ' || v.apellidos as socio, v.tipo_documento || ' ' || v.nro_documento as documento,
              coalesce(v.telefono,'') as telefono, p.nombre as plan, v.fecha_fin as vencio,
              (-v.dias_restantes)::int as dias_vencido, p.precio as monto_adeudado
         from v_socios_estado v join planes p on p.id = v.plan_id
        where v.gimnasio_id = $1 and v.estado_socio='activo' and v.estado_membresia = 'vencida'
        order by v.dias_restantes`,
      [req.user.gid]
    );
    const tot = (await query(
      `select count(*) filter (where estado_membresia='vencida')::int as vencidos,
              count(*) filter (where estado_membresia in ('vigente','vencida','congelada'))::int as base
         from v_socios_estado where gimnasio_id=$1 and estado_socio='activo'`,
      [req.user.gid]
    )).rows[0];
    res.json({
      titulo: 'Reporte de morosidad',
      columnas: [
        ['socio', 'Socio'], ['documento', 'Documento'], ['telefono', 'Teléfono'], ['plan', 'Plan'],
        ['vencio', 'Venció'], ['dias_vencido', 'Días vencido'], ['monto_adeudado', 'Monto (S/)'],
      ],
      filas: rows,
      resumen: {
        'Socios morosos': tot.vencidos,
        'Tasa de morosidad (%)': tasaMorosidad(tot.vencidos, tot.base),
        'Monto por recuperar (S/)': rows.reduce((a, r) => a + Number(r.monto_adeudado), 0),
      },
    });
  })
);

router.get(
  '/ingresos',
  asyncHandler(async (req, res) => {
    const { desde, hasta } = rango(req);
    const { rows } = await query(
      `select to_char(p.fecha_pago at time zone 'America/Lima','YYYY-MM-DD HH24:MI') as fecha,
              s.nombres || ' ' || s.apellidos as socio, pl.nombre as plan, p.metodo,
              coalesce(p.codigo_operacion,'-') as codigo, p.monto
         from pagos p join membresias m on m.id=p.membresia_id join socios s on s.id=m.socio_id join planes pl on pl.id=m.plan_id
        where p.gimnasio_id=$1 and p.estado='verificado'
          and (p.fecha_pago at time zone 'America/Lima')::date between $2::date and $3::date
        order by p.fecha_pago`,
      [req.user.gid, desde, hasta]
    );
    const por = (k) => rows.reduce((o, r) => ((o[r[k]] = (o[r[k]] || 0) + Number(r.monto)), o), {});
    const resumen = { 'Total ingresos (S/)': rows.reduce((a, r) => a + Number(r.monto), 0), 'Pagos verificados': rows.length };
    for (const [k, v] of Object.entries(por('metodo'))) resumen[`Método ${k} (S/)`] = v;
    res.json({
      titulo: `Reporte de ingresos ${desde} a ${hasta}`,
      columnas: [['fecha', 'Fecha'], ['socio', 'Socio'], ['plan', 'Plan'], ['metodo', 'Método'], ['codigo', 'Cód. operación'], ['monto', 'Monto (S/)']],
      filas: rows,
      resumen,
    });
  })
);

router.get(
  '/asistencia',
  asyncHandler(async (req, res) => {
    const { desde, hasta } = rango(req);
    const { rows } = await query(
      `select lpad(extract(hour from a.fecha_hora at time zone 'America/Lima')::int::text, 2, '0') || ':00' as franja,
              count(*) filter (where a.resultado='permitido')::int as ingresos,
              count(*) filter (where a.resultado='denegado')::int as denegados
         from asistencias a
        where a.gimnasio_id=$1 and (a.fecha_hora at time zone 'America/Lima')::date between $2::date and $3::date
        group by 1 order by 1`,
      [req.user.gid, desde, hasta]
    );
    const total = rows.reduce((a, r) => a + r.ingresos, 0);
    const pico = rows.slice().sort((a, b) => b.ingresos - a.ingresos)[0];
    res.json({
      titulo: `Reporte de asistencia ${desde} a ${hasta}`,
      columnas: [['franja', 'Franja horaria'], ['ingresos', 'Ingresos'], ['denegados', 'Accesos denegados']],
      filas: rows,
      resumen: { 'Total de ingresos': total, 'Hora pico': pico ? pico.franja : '-' },
    });
  })
);

module.exports = router;
