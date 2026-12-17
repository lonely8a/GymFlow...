'use strict';
const express = require('express');
const { query } = require('../db');
const { asyncHandler, HttpError } = require('../middleware/error');
const { authRequired, requireRole } = require('../middleware/auth');
const { hoyLima } = require('../lib/dominio');
const { aLima, resumenAsistencias, progresoMembresia, enmascararDocumento } = require('../lib/portal');

const router = express.Router();
router.use(authRequired, requireRole('socio'));

// Portal del cliente: su QR, su membresía, a qué hora ingresó con el QR y sus pagos.
// Solo devuelve datos del propio socio (el id sale del token, nunca del cliente).
router.get(
  '/',
  asyncHandler(async (req, res) => {
    if (!req.user.socioId) throw new HttpError(404, 'Tu usuario no está vinculado a un socio');
    const sid = req.user.socioId;
    const hoy = hoyLima();

    const s = (await query(
      `select s.id, s.nombres, s.apellidos, s.nro_documento, s.codigo_qr, s.created_at, se.nombre as sede,
              v.estado_socio, v.estado_membresia, v.fecha_inicio, v.fecha_fin, v.dias_restantes,
              p.nombre as plan, p.duracion_dias, p.precio
         from socios s
         join v_socios_estado v on v.socio_id = s.id
         left join planes p on p.id = v.plan_id
         left join sedes se on se.id = s.sede_id
        where s.id = $1 and s.gimnasio_id = $2`,
      [sid, req.user.gid]
    )).rows[0];
    if (!s) throw new HttpError(404, 'Socio no encontrado');
    if (s.estado_socio === 'baja' && req.user.via === 'dni') throw new HttpError(401, 'Sesión inválida');

    const [asist, pagos, gym, planes] = await Promise.all([
      query(
        `select a.id, a.fecha_hora, a.resultado, a.motivo, a.validacion_ms, se.nombre as sede
           from asistencias a left join sedes se on se.id = a.sede_id
          where a.socio_id = $1 and a.fecha_hora >= now() - interval '90 days'
          order by a.fecha_hora desc limit 150`,
        [sid]
      ),
      query(
        `select p.fecha_pago, p.monto, p.metodo, p.estado, pl.nombre as plan
           from pagos p join membresias m on m.id = p.membresia_id join planes pl on pl.id = m.plan_id
          where m.socio_id = $1 order by p.fecha_pago desc limit 6`,
        [sid]
      ),
      query(`select nombre, horario, direccion, yape_numero, plin_numero, telefono from gimnasios where id = $1`, [req.user.gid]),
      query(`select nombre, precio, duracion_dias from planes where gimnasio_id = $1 and activo order by precio`, [req.user.gid]),
    ]);

    const ingresos = asist.rows.map((a) => ({ ...a, ...aLima(a.fecha_hora) }));
    res.json({
      hoy,
      socio: {
        id: s.id,
        nombres: s.nombres,
        apellidos: s.apellidos,
        documento: enmascararDocumento(s.nro_documento),
        codigo_qr: s.codigo_qr,
        codigo_corto: s.codigo_qr.slice(0, 8).toUpperCase(),
        sede: s.sede,
        miembro_desde: aLima(s.created_at).fecha,
        estado_membresia: s.estado_membresia,
      },
      membresia: {
        estado: s.estado_membresia,
        plan: s.plan,
        precio: s.precio,
        fecha_inicio: s.fecha_inicio,
        fecha_fin: s.fecha_fin,
        dias_restantes: s.dias_restantes,
        progreso: progresoMembresia(s.fecha_inicio, s.fecha_fin, hoy),
      },
      resumen: resumenAsistencias(asist.rows, hoy),
      ingresos,
      pagos: pagos.rows,
      planes: planes.rows,
      gimnasio: gym.rows[0],
    });
  })
);

module.exports = router;
