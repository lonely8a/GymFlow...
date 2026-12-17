'use strict';
const express = require('express');
const rateLimit = require('express-rate-limit');
const { z } = require('zod');
const { query, tx } = require('../db');
const { asyncHandler, HttpError } = require('../middleware/error');
const { authRequired, requireRole } = require('../middleware/auth');
const { construirContexto, responder } = require('../lib/agente');

const router = express.Router();
router.use(authRequired);

// Protege la cuota gratuita del proveedor de IA
const limiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 12,
  keyGenerator: (req) => req.user.id,
  standardHeaders: true,
  legacyHeaders: false,
  validate: false,
  message: { error: 'Estás enviando mensajes muy rápido. Espera un momento.' },
});

router.post(
  '/mensajes',
  limiter,
  asyncHandler(async (req, res) => {
    const d = z
      .object({ conversacion_id: z.string().uuid().optional(), texto: z.string().trim().min(1).max(500) })
      .parse(req.body);

    // Conversación propia (o nueva). Con acceso por DNI no hay fila en "usuarios": se identifica por socio_id.
    const porDni = req.user.via === 'dni';
    const usuarioId = porDni ? null : req.user.id;
    let convId = d.conversacion_id;
    if (convId) {
      const c = (await query(
        `select id from conversaciones where id=$1 and gimnasio_id=$2 and ${porDni ? 'socio_id' : 'usuario_id'}=$3`,
        [convId, req.user.gid, porDni ? req.user.socioId : req.user.id]
      )).rows[0];
      if (!c) throw new HttpError(404, 'Conversación no encontrada');
    } else {
      convId = (await query(
        `insert into conversaciones (gimnasio_id, socio_id, usuario_id) values ($1,$2,$3) returning id`,
        [req.user.gid, req.user.socioId, usuarioId]
      )).rows[0].id;
    }
    await query(`insert into mensajes (conversacion_id, rol, contenido) values ($1,'usuario',$2)`, [convId, d.texto]);

    const hist = (await query(`select rol, contenido from mensajes where conversacion_id=$1 order by created_at`, [convId])).rows;
    const ctx = await construirContexto(req.user.gid, req.user.socioId);
    const r = await responder(hist, ctx);

    await tx(async (c) => {
      await c.query(`insert into mensajes (conversacion_id, rol, contenido) values ($1,'agente',$2)`, [convId, r.texto]);
      if (r.derivar) {
        await c.query(`update conversaciones set estado='derivada' where id=$1`, [convId]);
        await c.query(
          `insert into notificaciones (gimnasio_id, socio_id, tipo, canal, mensaje) values ($1,$2,'derivacion','app',$3)`,
          [req.user.gid, req.user.socioId, `Consulta derivada por el agente: "${d.texto.slice(0, 200)}"`]
        );
      } else {
        await c.query(`update conversaciones set estado='resuelta' where id=$1 and estado='abierta'`, [convId]);
      }
    });
    res.json({ conversacion_id: convId, respuesta: r.texto, derivada: r.derivar, motor: r.motor });
  })
);

router.get(
  '/conversaciones/:id/mensajes',
  asyncHandler(async (req, res) => {
    const porDni = req.user.via === 'dni';
    const own = req.user.rol === 'socio' ? ` and c.${porDni ? 'socio_id' : 'usuario_id'} = $3` : '';
    const params = [req.params.id, req.user.gid];
    if (own) params.push(porDni ? req.user.socioId : req.user.id);
    const { rows } = await query(
      `select m.rol, m.contenido, m.created_at from mensajes m join conversaciones c on c.id=m.conversacion_id
        where m.conversacion_id=$1 and c.gimnasio_id=$2${own} order by m.created_at`,
      params
    );
    res.json(rows);
  })
);

// Métricas del agente (tesis: precisión y tasa de resolución autónoma)
router.get(
  '/metricas',
  requireRole('admin', 'recepcionista'),
  asyncHandler(async (req, res) => {
    const { rows } = await query(
      `select count(*)::int as total,
              count(*) filter (where estado='resuelta')::int as resueltas,
              count(*) filter (where estado='derivada')::int as derivadas
         from conversaciones where gimnasio_id=$1`,
      [req.user.gid]
    );
    const m = rows[0];
    res.json({ ...m, tasa_resolucion_autonoma: m.total ? Math.round((m.resueltas / m.total) * 1000) / 10 : 0 });
  })
);

module.exports = router;
