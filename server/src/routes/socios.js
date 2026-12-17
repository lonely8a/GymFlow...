'use strict';
const express = require('express');
const bcrypt = require('bcryptjs');
const { z } = require('zod');
const { query, tx } = require('../db');
const { asyncHandler, HttpError } = require('../middleware/error');
const { authRequired, requireRole } = require('../middleware/auth');
const { validarDocumento, hoyLima } = require('../lib/dominio');
const { aLima, resumenAsistencias } = require('../lib/portal');

const router = express.Router();
router.use(authRequired, requireRole('admin', 'recepcionista'));

const socioSchema = z
  .object({
    tipo_documento: z.enum(['DNI', 'CE', 'RUC']),
    nro_documento: z.string().trim(),
    nombres: z.string().trim().min(2).max(80),
    apellidos: z.string().trim().min(2).max(80),
    telefono: z.string().trim().regex(/^9\d{8}$/, 'Celular peruano de 9 dígitos que empiece con 9').optional().or(z.literal('')),
    email: z.string().email().optional().or(z.literal('')),
    fecha_nacimiento: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal('')),
    sede_id: z.string().uuid().optional().or(z.literal('')),
    crear_cuenta: z.boolean().optional(),
  })
  .refine((d) => validarDocumento(d.tipo_documento, d.nro_documento), {
    path: ['nro_documento'],
    message: 'Número de documento inválido para el tipo seleccionado',
  });

const nul = (v) => (v === '' || v === undefined ? null : v);

// Listado con búsqueda y estado de membresía vigente
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const q = (req.query.q || '').toString().trim();
    const estado = (req.query.estado || '').toString();
    const params = [req.user.gid];
    let where = 'v.gimnasio_id = $1';
    if (q) {
      params.push(`%${q.toLowerCase()}%`);
      where += ` and (lower(v.nombres || ' ' || v.apellidos) like $${params.length} or v.nro_documento like $${params.length} or v.telefono like $${params.length})`;
    }
    if (estado) {
      params.push(estado);
      where += ` and v.estado_membresia = $${params.length}`;
    }
    const { rows } = await query(
      `select v.*, p.nombre as plan_nombre
         from v_socios_estado v left join planes p on p.id = v.plan_id
        where ${where} order by v.apellidos, v.nombres limit 500`,
      params
    );
    res.json(rows);
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const { rows } = await query(
      `select s.*, v.estado_membresia, v.fecha_fin, v.dias_restantes
         from socios s join v_socios_estado v on v.socio_id = s.id
        where s.id = $1 and s.gimnasio_id = $2`,
      [req.params.id, req.user.gid]
    );
    if (!rows[0]) throw new HttpError(404, 'Socio no encontrado');
    const hist = await query(
      `select m.id, m.fecha_inicio, m.fecha_fin, m.estado, m.precio_pactado, p.nombre as plan
         from membresias m join planes p on p.id = m.plan_id
        where m.socio_id = $1 order by m.fecha_inicio desc`,
      [req.params.id]
    );
    res.json({ ...rows[0], membresias: hist.rows });
  })
);

// Actividad del socio para la ficha: a qué hora ingresa con su QR, hábitos y pagos recientes
router.get(
  '/:id/actividad',
  asyncHandler(async (req, res) => {
    const id = z.string().uuid().parse(req.params.id);
    const existe = await query(`select 1 from socios where id = $1 and gimnasio_id = $2`, [id, req.user.gid]);
    if (!existe.rowCount) throw new HttpError(404, 'Socio no encontrado');
    const [asist, pagos] = await Promise.all([
      query(
        `select a.id, a.fecha_hora, a.resultado, a.motivo, a.validacion_ms, se.nombre as sede
           from asistencias a left join sedes se on se.id = a.sede_id
          where a.socio_id = $1 and a.fecha_hora >= now() - interval '90 days'
          order by a.fecha_hora desc limit 150`,
        [id]
      ),
      query(
        `select p.id, p.fecha_pago, p.monto, p.metodo, p.estado, p.codigo_operacion, pl.nombre as plan
           from pagos p join membresias m on m.id = p.membresia_id join planes pl on pl.id = m.plan_id
          where m.socio_id = $1 and p.gimnasio_id = $2 order by p.fecha_pago desc limit 10`,
        [id, req.user.gid]
      ),
    ]);
    res.json({
      resumen: resumenAsistencias(asist.rows, hoyLima()),
      ingresos: asist.rows.map((a) => ({ ...a, ...aLima(a.fecha_hora) })),
      pagos: pagos.rows,
    });
  })
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const d = socioSchema.parse(req.body);
    const socio = await tx(async (c) => {
      let usuarioId = null;
      let passwordTemporal = null;
      if (d.crear_cuenta) {
        if (!d.email) throw new HttpError(400, 'Para crear la cuenta del socio se requiere correo');
        passwordTemporal = d.nro_documento; // el socio debe cambiarla; se muestra una sola vez
        const hash = await bcrypt.hash(passwordTemporal, 10);
        const u = await c.query(
          `insert into usuarios (gimnasio_id, nombre, email, password_hash, rol)
           values ($1,$2,$3,$4,'socio') returning id`,
          [req.user.gid, `${d.nombres} ${d.apellidos}`, d.email, hash]
        );
        usuarioId = u.rows[0].id;
      }
      const { rows } = await c.query(
        `insert into socios (gimnasio_id, sede_id, usuario_id, tipo_documento, nro_documento, nombres, apellidos, telefono, email, fecha_nacimiento)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) returning *`,
        [req.user.gid, nul(d.sede_id), usuarioId, d.tipo_documento, d.nro_documento, d.nombres, d.apellidos,
         nul(d.telefono), nul(d.email), nul(d.fecha_nacimiento)]
      );
      return { ...rows[0], password_temporal: passwordTemporal };
    });
    res.status(201).json(socio);
  })
);

router.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const d = socioSchema.parse(req.body);
    const { rows } = await query(
      `update socios set tipo_documento=$3, nro_documento=$4, nombres=$5, apellidos=$6,
              telefono=$7, email=$8, fecha_nacimiento=$9, sede_id=$10
        where id=$1 and gimnasio_id=$2 returning *`,
      [req.params.id, req.user.gid, d.tipo_documento, d.nro_documento, d.nombres, d.apellidos,
       nul(d.telefono), nul(d.email), nul(d.fecha_nacimiento), nul(d.sede_id)]
    );
    if (!rows[0]) throw new HttpError(404, 'Socio no encontrado');
    res.json(rows[0]);
  })
);

// Baja lógica (conserva historial de pagos y asistencias para auditoría)
router.delete(
  '/:id',
  requireRole('admin'),
  asyncHandler(async (req, res) => {
    const { rowCount } = await query(
      `update socios set estado='baja' where id=$1 and gimnasio_id=$2`,
      [req.params.id, req.user.gid]
    );
    if (!rowCount) throw new HttpError(404, 'Socio no encontrado');
    res.status(204).end();
  })
);

// Reactivar socio dado de baja
router.post(
  '/:id/reactivar',
  requireRole('admin'),
  asyncHandler(async (req, res) => {
    const { rowCount } = await query(
      `update socios set estado='activo' where id=$1 and gimnasio_id=$2`,
      [req.params.id, req.user.gid]
    );
    if (!rowCount) throw new HttpError(404, 'Socio no encontrado');
    res.status(204).end();
  })
);

module.exports = router;
