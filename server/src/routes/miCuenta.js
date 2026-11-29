'use strict';
const express = require('express');
const { query } = require('../db');
const { asyncHandler, HttpError } = require('../middleware/error');
const { authRequired, requireRole } = require('../middleware/auth');

const router = express.Router();
router.use(authRequired, requireRole('socio'));

// Portal del socio: su QR, su membresía y sus últimos pagos
router.get(
  '/',
  asyncHandler(async (req, res) => {
    if (!req.user.socioId) throw new HttpError(404, 'Tu usuario no está vinculado a un socio');
    const s = (await query(
      `select s.id, s.nombres, s.apellidos, s.codigo_qr, v.estado_membresia, v.fecha_fin, v.dias_restantes, p.nombre as plan
         from socios s join v_socios_estado v on v.socio_id = s.id left join planes p on p.id = v.plan_id
        where s.id = $1`,
      [req.user.socioId]
    )).rows[0];
    if (!s) throw new HttpError(404, 'Socio no encontrado');
    const pagos = (await query(
      `select p.fecha_pago, p.monto, p.metodo, p.estado from pagos p join membresias m on m.id=p.membresia_id
        where m.socio_id=$1 order by p.fecha_pago desc limit 5`,
      [req.user.socioId]
    )).rows;
    const gym = (await query(`select nombre, horario, direccion, yape_numero, plin_numero, telefono from gimnasios where id=$1`, [req.user.gid])).rows[0];
    res.json({ socio: s, pagos, gimnasio: gym });
  })
);

module.exports = router;
