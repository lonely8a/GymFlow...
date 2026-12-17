'use strict';
const jwt = require('jsonwebtoken');
const { jwtSecret } = require('../config');
const { HttpError } = require('./error');

/** Verifica el JWT del encabezado Authorization: Bearer <token> (RF-01). */
function authRequired(req, res, next) {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : null;
  if (!token) return next(new HttpError(401, 'No autenticado'));
  try {
    const p = jwt.verify(token, jwtSecret);
    req.user = { id: p.sub, rol: p.rol, gid: p.gid, socioId: p.socio || null, nombre: p.nombre, via: p.via || 'password' };
    next();
  } catch {
    next(new HttpError(401, 'Sesión inválida o expirada'));
  }
}

/** Control de acceso por rol (RBAC). */
const requireRole = (...roles) => (req, res, next) =>
  roles.includes(req.user.rol) ? next() : next(new HttpError(403, 'No tienes permiso para esta acción'));

module.exports = { authRequired, requireRole };
