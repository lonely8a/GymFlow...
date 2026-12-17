'use strict';
const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');
const { z } = require('zod');
const { query } = require('../db');
const { jwtSecret, jwtExpiresIn } = require('../config');
const { asyncHandler, HttpError } = require('../middleware/error');
const { authRequired } = require('../middleware/auth');

const router = express.Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Demasiados intentos. Espera 15 minutos.' },
});

// El DNI no es un secreto: se limita más que el login con contraseña para frenar la enumeración
const dniLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Demasiados intentos. Espera 15 minutos o consulta en recepción.' },
});

// Hash falso para igualar el tiempo de respuesta cuando el correo no existe
const DUMMY_HASH = bcrypt.hashSync('no-existe', 10);

router.post(
  '/login',
  loginLimiter,
  asyncHandler(async (req, res) => {
    const { email, password } = z
      .object({ email: z.string().email(), password: z.string().min(1) })
      .parse(req.body);

    const { rows } = await query(
      `select u.id, u.nombre, u.email, u.rol, u.password_hash, u.gimnasio_id, u.activo, s.id as socio_id
         from usuarios u left join socios s on s.usuario_id = u.id
        where lower(u.email) = lower($1)`,
      [email]
    );
    const u = rows[0];
    const ok = await bcrypt.compare(password, u ? u.password_hash : DUMMY_HASH);
    if (!u || !u.activo || !ok) throw new HttpError(401, 'Correo o contraseña incorrectos');

    const token = jwt.sign(
      { sub: u.id, rol: u.rol, gid: u.gimnasio_id, socio: u.socio_id, nombre: u.nombre },
      jwtSecret,
      { expiresIn: jwtExpiresIn }
    );
    res.json({ token, usuario: { id: u.id, nombre: u.nombre, email: u.email, rol: u.rol, socio_id: u.socio_id } });
  })
);

// Acceso del cliente (socio) solo con su DNI: ya está registrado en la base de datos.
// La sesión es de solo lectura sobre SUS datos (rol 'socio') y dura 4 horas.
router.post(
  '/login-socio',
  dniLimiter,
  asyncHandler(async (req, res) => {
    const { documento } = z
      .object({ documento: z.string().trim().regex(/^\d{8}$/, 'El DNI debe tener 8 dígitos') })
      .parse(req.body);

    const { rows } = await query(
      `select id, nombres, apellidos, gimnasio_id, estado
         from socios
        where tipo_documento = 'DNI' and nro_documento = $1
        order by (estado = 'activo') desc, created_at desc limit 1`,
      [documento]
    );
    const s = rows[0];
    if (!s || s.estado !== 'activo') {
      throw new HttpError(401, 'No encontramos un socio activo con ese DNI. Consulta en recepción.');
    }
    const nombre = `${s.nombres} ${s.apellidos}`;
    const token = jwt.sign({ sub: s.id, rol: 'socio', gid: s.gimnasio_id, socio: s.id, nombre, via: 'dni' }, jwtSecret, {
      expiresIn: '4h',
    });
    res.json({ token, usuario: { id: s.id, nombre, email: null, rol: 'socio', socio_id: s.id, acceso: 'dni' } });
  })
);

router.get(
  '/me',
  authRequired,
  asyncHandler(async (req, res) => {
    if (req.user.via === 'dni') {
      const r = await query(
        `select s.id, s.nombres || ' ' || s.apellidos as nombre, g.nombre as gimnasio
           from socios s join gimnasios g on g.id = s.gimnasio_id where s.id = $1 and s.estado = 'activo'`,
        [req.user.socioId]
      );
      if (!r.rows[0]) throw new HttpError(401, 'Sesión inválida');
      return res.json({ ...r.rows[0], email: null, rol: 'socio', socio_id: req.user.socioId, acceso: 'dni' });
    }
    const { rows } = await query(
      `select u.id, u.nombre, u.email, u.rol, g.nombre as gimnasio
         from usuarios u join gimnasios g on g.id = u.gimnasio_id where u.id = $1`,
      [req.user.id]
    );
    if (!rows[0]) throw new HttpError(401, 'Usuario no encontrado');
    res.json({ ...rows[0], socio_id: req.user.socioId });
  })
);

module.exports = router;
