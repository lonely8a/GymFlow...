'use strict';
const express = require('express');
const { z } = require('zod');
const { query } = require('../db');
const { asyncHandler, HttpError } = require('../middleware/error');
const { authRequired, requireRole } = require('../middleware/auth');

const router = express.Router();
router.use(authRequired, requireRole('admin', 'recepcionista'));

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const params = [req.user.gid];
    let where = 'n.gimnasio_id = $1';
    if (req.query.estado) { params.push(req.query.estado); where += ` and n.estado = $${params.length}`; }
    const { rows } = await query(
      `select n.*, s.nombres, s.apellidos, s.telefono
         from notificaciones n left join socios s on s.id = n.socio_id
        where ${where} order by n.created_at desc limit 200`,
      params
    );
    res.json(rows);
  })
);

router.patch(
  '/:id',
  asyncHandler(async (req, res) => {
    const { estado } = z.object({ estado: z.enum(['enviada', 'leida', 'pendiente']) }).parse(req.body);
    const { rows } = await query(
      `update notificaciones set estado=$3 where id=$1 and gimnasio_id=$2 returning *`,
      [req.params.id, req.user.gid, estado]
    );
    if (!rows[0]) throw new HttpError(404, 'Notificación no encontrada');
    res.json(rows[0]);
  })
);

module.exports = router;
