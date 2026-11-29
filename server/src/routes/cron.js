'use strict';
const express = require('express');
const crypto = require('crypto');
const { query } = require('../db');
const { cronSecret } = require('../config');
const { asyncHandler, HttpError } = require('../middleware/error');
const { hoyLima } = require('../lib/dominio');

const router = express.Router();

const fmt = (iso) => iso.split('-').reverse().join('/');

function mensaje(tipo, r) {
  const pago = `Puedes renovar por Yape (${r.yape_numero || 'consulta en recepción'}) o Plin (${r.plin_numero || 'consulta en recepción'}) y enviarnos tu código de operación.`;
  if (tipo === 'por_vencer') return `Hola ${r.nombres}, tu membresía ${r.plan} en ${r.gimnasio} vence el ${fmt(r.fecha_fin)} (en 3 días). ${pago}`;
  if (tipo === 'vence_hoy') return `Hola ${r.nombres}, tu membresía ${r.plan} en ${r.gimnasio} vence HOY. ${pago}`;
  return `Hola ${r.nombres}, tu membresía ${r.plan} en ${r.gimnasio} venció el ${fmt(r.fecha_fin)}. ${pago} ¡Te esperamos de vuelta!`;
}

const safeEq = (a, b) => {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

// Recordatorios automáticos (RF-07): 3 días antes, el día del vencimiento y 1 y 7 días después.
// Vercel Cron llama este endpoint con "Authorization: Bearer <CRON_SECRET>".
router.get(
  '/recordatorios',
  asyncHandler(async (req, res) => {
    const token = (req.headers.authorization || '').replace(/^Bearer /, '');
    if (!cronSecret || !safeEq(token, cronSecret)) throw new HttpError(401, 'No autorizado');

    const hoy = hoyLima();
    const { rows } = await query(
      `select v.gimnasio_id, v.socio_id, v.membresia_id, v.nombres, v.fecha_fin, v.dias_restantes,
              p.nombre as plan, g.nombre as gimnasio, g.yape_numero, g.plin_numero
         from v_socios_estado v
         join planes p on p.id = v.plan_id
         join gimnasios g on g.id = v.gimnasio_id
        where v.estado_socio = 'activo'
          and v.estado_membresia in ('vigente','vencida')
          and v.dias_restantes in (3, 0, -1, -7)
          and not exists (select 1 from membresias x where x.socio_id = v.socio_id and x.estado = 'pendiente')`
    );
    let creadas = 0;
    for (const r of rows) {
      const tipo = r.dias_restantes === 3 ? 'por_vencer' : r.dias_restantes === 0 ? 'vence_hoy' : 'vencida';
      const ins = await query(
        `insert into notificaciones (gimnasio_id, socio_id, membresia_id, tipo, canal, mensaje, fecha_ref)
         values ($1,$2,$3,$4,'whatsapp',$5,$6) on conflict do nothing`,
        [r.gimnasio_id, r.socio_id, r.membresia_id, tipo, mensaje(tipo, r), hoy]
      );
      creadas += ins.rowCount;
    }
    res.json({ fecha: hoy, evaluadas: rows.length, creadas });
  })
);

module.exports = router;
