'use strict';
const express = require('express');
const { z } = require('zod');
const { query } = require('../db');
const { asyncHandler, HttpError } = require('../middleware/error');
const { authRequired, requireRole } = require('../middleware/auth');

const router = express.Router();
router.use(authRequired);

const planSchema = z.object({
  nombre: z.string().trim().min(2).max(60),
  descripcion: z.string().trim().max(300).optional().or(z.literal('')),
  duracion_dias: z.number().int().min(1).max(730),
  precio: z.number().min(0).max(100000),
  activo: z.boolean().optional(),
});

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const soloActivos = req.query.todos !== '1';
    const { rows } = await query(
      `select * from planes where gimnasio_id=$1 ${soloActivos ? 'and activo' : ''} order by precio`,
      [req.user.gid]
    );
    res.json(rows);
  })
);

router.post(
  '/',
  requireRole('admin'),
  asyncHandler(async (req, res) => {
    const d = planSchema.parse(req.body);
    const { rows } = await query(
      `insert into planes (gimnasio_id,nombre,descripcion,duracion_dias,precio) values ($1,$2,$3,$4,$5) returning *`,
      [req.user.gid, d.nombre, d.descripcion || null, d.duracion_dias, d.precio]
    );
    res.status(201).json(rows[0]);
  })
);

router.put(
  '/:id',
  requireRole('admin'),
  asyncHandler(async (req, res) => {
    const d = planSchema.parse(req.body);
    const { rows } = await query(
      `update planes set nombre=$3, descripcion=$4, duracion_dias=$5, precio=$6, activo=coalesce($7, activo)
        where id=$1 and gimnasio_id=$2 returning *`,
      [req.params.id, req.user.gid, d.nombre, d.descripcion || null, d.duracion_dias, d.precio, d.activo ?? null]
    );
    if (!rows[0]) throw new HttpError(404, 'Plan no encontrado');
    res.json(rows[0]);
  })
);

// Los planes con membresías se desactivan en lugar de borrarse
router.delete(
  '/:id',
  requireRole('admin'),
  asyncHandler(async (req, res) => {
    const { rowCount } = await query(`update planes set activo=false where id=$1 and gimnasio_id=$2`, [
      req.params.id,
      req.user.gid,
    ]);
    if (!rowCount) throw new HttpError(404, 'Plan no encontrado');
    res.status(204).end();
  })
);

module.exports = router;
