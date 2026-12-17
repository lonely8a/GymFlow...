'use strict';
const express = require('express');
const { z } = require('zod');
const { query } = require('../db');
const { asyncHandler } = require('../middleware/error');
const { authRequired, requireRole } = require('../middleware/auth');
const { hoyLima } = require('../lib/dominio');

const router = express.Router();
router.use(authRequired, requireRole('admin', 'recepcionista'));

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Valida un QR (o, como respaldo, el número de documento) y registra la asistencia (RF-05)
router.post(
  '/validar',
  asyncHandler(async (req, res) => {
    const t0 = process.hrtime.bigint();
    const d = z
      .object({ codigo: z.string().trim().max(64).optional(), documento: z.string().trim().max(20).optional(), sede_id: z.string().uuid().optional() })
      .refine((x) => x.codigo || x.documento, 'Envía el código QR o el documento')
      .parse(req.body);
    const hoy = hoyLima();

    let socio = null;
    if (d.codigo && UUID.test(d.codigo)) {
      socio = (await query(`select * from socios where codigo_qr=$1 and gimnasio_id=$2`, [d.codigo, req.user.gid])).rows[0];
    } else if (d.documento) {
      socio = (await query(`select * from socios where nro_documento=$1 and gimnasio_id=$2`, [d.documento, req.user.gid])).rows[0];
    }

    let permitido = false;
    let motivo = 'Código QR no registrado';
    let membresia = null;

    if (socio) {
      if (socio.estado === 'baja') {
        motivo = 'Socio dado de baja';
      } else {
        const act = (await query(
          `select m.fecha_fin, p.nombre as plan from membresias m join planes p on p.id=m.plan_id
            where m.socio_id=$1 and m.estado='activa' and m.fecha_inicio <= $2 and m.fecha_fin >= $2
            order by m.fecha_fin desc limit 1`,
          [socio.id, hoy]
        )).rows[0];
        if (act) {
          permitido = true;
          motivo = null;
          membresia = act;
        } else {
          const est = (await query(`select estado_membresia from v_socios_estado where socio_id=$1`, [socio.id])).rows[0];
          motivo =
            est?.estado_membresia === 'congelada' ? 'Membresía congelada'
            : est?.estado_membresia === 'sin_membresia' ? 'Sin membresía'
            : 'Membresía vencida';
        }
      }
    }

    // Evita duplicar el registro si el mismo socio vuelve a escanear en menos de 2 minutos
    let duplicado = false;
    if (socio && permitido) {
      duplicado = (await query(
        `select 1 from asistencias where socio_id=$1 and resultado='permitido' and fecha_hora > now() - interval '2 minutes'`,
        [socio.id]
      )).rowCount > 0;
    }
    const ms = Number((process.hrtime.bigint() - t0) / 1000000n);
    if (!duplicado) {
      await query(
        `insert into asistencias (gimnasio_id, socio_id, sede_id, resultado, motivo, validacion_ms) values ($1,$2,$3,$4,$5,$6)`,
        [req.user.gid, socio?.id || null, d.sede_id || socio?.sede_id || null, permitido ? 'permitido' : 'denegado', motivo, ms]
      );
    }
    res.json({
      permitido,
      motivo,
      duplicado,
      validacion_ms: ms,
      socio: socio ? { id: socio.id, nombre: `${socio.nombres} ${socio.apellidos}`, documento: socio.nro_documento } : null,
      membresia,
    });
  })
);

// Contadores de hoy para el panel de la recepción
router.get(
  '/hoy',
  asyncHandler(async (req, res) => {
    const hoy = hoyLima();
    const [tot, horas] = await Promise.all([
      query(
        `select count(*) filter (where resultado='permitido')::int as permitidos,
                count(*) filter (where resultado='denegado')::int as denegados,
                count(distinct socio_id) filter (where resultado='permitido')::int as unicos,
                max(fecha_hora) filter (where resultado='permitido') as ultimo,
                avg(validacion_ms)::int as validacion_prom_ms
           from asistencias
          where gimnasio_id = $1 and (fecha_hora at time zone 'America/Lima')::date = $2::date`,
        [req.user.gid, hoy]
      ),
      query(
        `select extract(hour from fecha_hora at time zone 'America/Lima')::int as hora, count(*)::int as total
           from asistencias
          where gimnasio_id = $1 and resultado = 'permitido' and (fecha_hora at time zone 'America/Lima')::date = $2::date
          group by 1`,
        [req.user.gid, hoy]
      ),
    ]);
    const m = Object.fromEntries(horas.rows.map((r) => [r.hora, r.total]));
    res.json({
      ...tot.rows[0],
      porHora: Array.from({ length: 18 }, (_, i) => ({ hora: `${String(i + 5).padStart(2, '0')}h`, total: m[i + 5] || 0 })),
    });
  })
);

router.get(
  '/recientes',
  asyncHandler(async (req, res) => {
    const { rows } = await query(
      `select a.id, a.fecha_hora, a.resultado, a.motivo, a.validacion_ms,
              s.nombres || ' ' || s.apellidos as socio
         from asistencias a left join socios s on s.id = a.socio_id
        where a.gimnasio_id=$1 order by a.fecha_hora desc limit 25`,
      [req.user.gid]
    );
    res.json(rows);
  })
);

module.exports = router;
