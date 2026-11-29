'use strict';
const express = require('express');
const { z } = require('zod');
const { query, tx } = require('../db');
const { asyncHandler, HttpError } = require('../middleware/error');
const { authRequired, requireRole } = require('../middleware/auth');
const { calcularVencimiento, inicioRenovacion, hoyLima, sumarDias, diferenciaDias, validarCodigoOperacion } = require('../lib/dominio');
const { recalcularMembresia } = require('../lib/membresias');

const router = express.Router();
router.use(authRequired, requireRole('admin', 'recepcionista'));

const crearSchema = z.object({
  socio_id: z.string().uuid(),
  plan_id: z.string().uuid(),
  fecha_inicio: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  pago: z
    .object({
      metodo: z.enum(['yape', 'plin', 'transferencia', 'efectivo']),
      monto: z.number().positive().optional(),
      codigo_operacion: z.string().trim().optional(),
    })
    .optional(),
});

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const estado = (req.query.estado || '').toString();
    const params = [req.user.gid];
    let extra = '';
    if (estado) {
      params.push(estado);
      extra = ` and m.estado = $${params.length}`;
    }
    const { rows } = await query(
      `select m.*, s.nombres, s.apellidos, s.nro_documento, p.nombre as plan,
              coalesce((select sum(monto) from pagos x where x.membresia_id=m.id and x.estado='verificado'),0) as pagado
         from membresias m
         join socios s on s.id = m.socio_id join planes p on p.id = m.plan_id
        where m.gimnasio_id = $1 ${extra}
        order by m.created_at desc limit 300`,
      params
    );
    res.json(rows);
  })
);

// Alta o renovación de membresía, con su primer pago (RF-03 + RF-04)
router.post(
  '/',
  asyncHandler(async (req, res) => {
    const d = crearSchema.parse(req.body);
    const hoy = hoyLima();

    const out = await tx(async (c) => {
      const s = await c.query(`select id, estado from socios where id=$1 and gimnasio_id=$2`, [d.socio_id, req.user.gid]);
      if (!s.rows[0]) throw new HttpError(404, 'Socio no encontrado');
      if (s.rows[0].estado !== 'activo') throw new HttpError(409, 'El socio está dado de baja');

      const pl = await c.query(`select * from planes where id=$1 and gimnasio_id=$2 and activo`, [d.plan_id, req.user.gid]);
      const plan = pl.rows[0];
      if (!plan) throw new HttpError(404, 'Plan no encontrado o inactivo');

      const pend = await c.query(`select 1 from membresias where socio_id=$1 and estado='pendiente'`, [d.socio_id]);
      if (pend.rowCount) throw new HttpError(409, 'El socio ya tiene una membresía pendiente de pago');

      const cur = await c.query(
        `select max(fecha_fin) as fin from membresias where socio_id=$1 and estado in ('activa','congelada')`,
        [d.socio_id]
      );
      const inicio = d.fecha_inicio || inicioRenovacion(hoy, cur.rows[0].fin || null);
      const fin = calcularVencimiento(inicio, plan.duracion_dias);

      const m = (
        await c.query(
          `insert into membresias (gimnasio_id,socio_id,plan_id,fecha_inicio,fecha_fin,precio_pactado,creado_por)
           values ($1,$2,$3,$4,$5,$6,$7) returning *`,
          [req.user.gid, d.socio_id, d.plan_id, inicio, fin, plan.precio, req.user.id]
        )
      ).rows[0];

      let pago = null;
      if (d.pago) {
        const monto = d.pago.monto ?? Number(plan.precio);
        if (monto > Number(plan.precio)) throw new HttpError(400, 'El monto excede el precio del plan');
        if (!validarCodigoOperacion(d.pago.metodo, d.pago.codigo_operacion)) {
          throw new HttpError(400, 'Código de operación inválido para ' + d.pago.metodo);
        }
        const efectivo = d.pago.metodo === 'efectivo';
        pago = (
          await c.query(
            `insert into pagos (gimnasio_id,membresia_id,monto,metodo,codigo_operacion,estado,registrado_por,verificado_por,verificado_en)
             values ($1,$2,$3,$4,$5,$6,$7,$8,$9) returning *`,
            [req.user.gid, m.id, monto, d.pago.metodo, efectivo ? null : d.pago.codigo_operacion,
             efectivo ? 'verificado' : 'pendiente', req.user.id, efectivo ? req.user.id : null, efectivo ? new Date() : null]
          )
        ).rows[0];
        await recalcularMembresia(c, m.id);
      }
      const fresh = (await c.query(`select * from membresias where id=$1`, [m.id])).rows[0];
      return { membresia: fresh, pago };
    });
    res.status(201).json(out);
  })
);

// Congelar: pausa la membresía vigente (p. ej. viaje o lesión)
router.post(
  '/:id/congelar',
  asyncHandler(async (req, res) => {
    const { rows } = await query(
      `update membresias set estado='congelada', congelada_desde=$3
        where id=$1 and gimnasio_id=$2 and estado='activa' and fecha_fin >= $3 and fecha_inicio <= $3 returning *`,
      [req.params.id, req.user.gid, hoyLima()]
    );
    if (!rows[0]) throw new HttpError(409, 'Solo se puede congelar una membresía activa y vigente');
    res.json(rows[0]);
  })
);

// Descongelar: extiende el vencimiento por los días congelados
router.post(
  '/:id/descongelar',
  asyncHandler(async (req, res) => {
    const hoy = hoyLima();
    const out = await tx(async (c) => {
      const m = (await c.query(
        `select * from membresias where id=$1 and gimnasio_id=$2 and estado='congelada' for update`,
        [req.params.id, req.user.gid]
      )).rows[0];
      if (!m) throw new HttpError(409, 'La membresía no está congelada');
      const desde = m.congelada_desde;
      const dias = Math.max(0, diferenciaDias(hoy, desde));
      const nuevoFin = sumarDias(m.fecha_fin, dias);
      return (await c.query(
        `update membresias set estado='activa', congelada_desde=null, fecha_fin=$2 where id=$1 returning *`,
        [m.id, nuevoFin]
      )).rows[0];
    });
    res.json(out);
  })
);

router.post(
  '/:id/cancelar',
  requireRole('admin'),
  asyncHandler(async (req, res) => {
    const { rows } = await query(
      `update membresias set estado='cancelada' where id=$1 and gimnasio_id=$2 and estado <> 'cancelada' returning *`,
      [req.params.id, req.user.gid]
    );
    if (!rows[0]) throw new HttpError(404, 'Membresía no encontrada');
    res.json(rows[0]);
  })
);

module.exports = router;
