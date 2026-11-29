'use strict';
const express = require('express');
const { z } = require('zod');
const { query, tx } = require('../db');
const { asyncHandler, HttpError } = require('../middleware/error');
const { authRequired, requireRole } = require('../middleware/auth');
const { validarCodigoOperacion } = require('../lib/dominio');
const { recalcularMembresia } = require('../lib/membresias');

const router = express.Router();
router.use(authRequired, requireRole('admin', 'recepcionista'));

const SELECT_PAGO = `
  select p.*, s.nombres, s.apellidos, s.nro_documento, s.tipo_documento, s.telefono,
         pl.nombre as plan, m.fecha_inicio, m.fecha_fin, m.precio_pactado,
         g.nombre as gimnasio, g.ruc as gimnasio_ruc, g.direccion as gimnasio_direccion,
         u.nombre as registrado_por_nombre
    from pagos p
    join membresias m on m.id = p.membresia_id
    join socios s on s.id = m.socio_id
    join planes pl on pl.id = m.plan_id
    join gimnasios g on g.id = p.gimnasio_id
    left join usuarios u on u.id = p.registrado_por`;

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const params = [req.user.gid];
    let where = 'p.gimnasio_id = $1';
    for (const [k, col] of [['estado', 'p.estado'], ['metodo', 'p.metodo']]) {
      if (req.query[k]) {
        params.push(req.query[k]);
        where += ` and ${col} = $${params.length}::${k === 'estado' ? 'estado_pago' : 'metodo_pago'}`;
      }
    }
    if (req.query.desde) { params.push(req.query.desde); where += ` and p.fecha_pago >= $${params.length}::date`; }
    if (req.query.hasta) { params.push(req.query.hasta); where += ` and p.fecha_pago < ($${params.length}::date + 1)`; }
    const { rows } = await query(`${SELECT_PAGO} where ${where} order by p.fecha_pago desc limit 500`, params);
    res.json(rows);
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const { rows } = await query(`${SELECT_PAGO} where p.id=$1 and p.gimnasio_id=$2`, [req.params.id, req.user.gid]);
    if (!rows[0]) throw new HttpError(404, 'Pago no encontrado');
    res.json(rows[0]);
  })
);

// Pago adicional (cuotas) sobre una membresía existente
router.post(
  '/',
  asyncHandler(async (req, res) => {
    const d = z
      .object({
        membresia_id: z.string().uuid(),
        metodo: z.enum(['yape', 'plin', 'transferencia', 'efectivo']),
        monto: z.number().positive(),
        codigo_operacion: z.string().trim().optional(),
        observacion: z.string().max(300).optional(),
      })
      .parse(req.body);
    if (!validarCodigoOperacion(d.metodo, d.codigo_operacion)) {
      throw new HttpError(400, 'Código de operación inválido para ' + d.metodo);
    }
    const out = await tx(async (c) => {
      const m = (await c.query(
        `select m.id, m.estado, m.precio_pactado,
                coalesce((select sum(monto) from pagos where membresia_id=m.id and estado<>'rechazado'),0) as comprometido
           from membresias m where m.id=$1 and m.gimnasio_id=$2 for update`,
        [d.membresia_id, req.user.gid]
      )).rows[0];
      if (!m) throw new HttpError(404, 'Membresía no encontrada');
      if (m.estado === 'cancelada') throw new HttpError(409, 'La membresía está cancelada');
      if (Number(m.comprometido) + d.monto > Number(m.precio_pactado) + 0.001) {
        throw new HttpError(400, 'El monto supera el saldo pendiente de la membresía');
      }
      const efectivo = d.metodo === 'efectivo';
      const pago = (await c.query(
        `insert into pagos (gimnasio_id,membresia_id,monto,metodo,codigo_operacion,estado,observacion,registrado_por,verificado_por,verificado_en)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) returning *`,
        [req.user.gid, d.membresia_id, d.monto, d.metodo, efectivo ? null : d.codigo_operacion,
         efectivo ? 'verificado' : 'pendiente', d.observacion || null, req.user.id,
         efectivo ? req.user.id : null, efectivo ? new Date() : null]
      )).rows[0];
      await recalcularMembresia(c, d.membresia_id);
      return pago;
    });
    res.status(201).json(out);
  })
);

// Verificación manual del comprobante Yape/Plin/transferencia (RF-04)
router.patch(
  '/:id/verificar',
  asyncHandler(async (req, res) => {
    const d = z
      .object({ accion: z.enum(['verificar', 'rechazar']), observacion: z.string().max(300).optional() })
      .parse(req.body);
    const out = await tx(async (c) => {
      const p = (await c.query(`select * from pagos where id=$1 and gimnasio_id=$2 for update`, [req.params.id, req.user.gid])).rows[0];
      if (!p) throw new HttpError(404, 'Pago no encontrado');
      if (p.estado !== 'pendiente') throw new HttpError(409, 'El pago ya fue procesado');
      if (d.accion === 'rechazar' && !d.observacion) throw new HttpError(400, 'Indica el motivo del rechazo');
      const upd = (await c.query(
        `update pagos set estado=$2, verificado_por=$3, verificado_en=now(), observacion=coalesce($4, observacion)
          where id=$1 returning *`,
        [p.id, d.accion === 'verificar' ? 'verificado' : 'rechazado', req.user.id, d.observacion || null]
      )).rows[0];
      await recalcularMembresia(c, p.membresia_id);
      return upd;
    });
    res.json(out);
  })
);

module.exports = router;
