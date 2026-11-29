'use strict';
const { ZodError } = require('zod');

class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (err instanceof ZodError) {
    return res.status(400).json({
      error: 'Datos inválidos',
      details: err.issues.map((i) => ({ campo: i.path.join('.'), mensaje: i.message })),
    });
  }
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: err.message, details: err.details });
  }
  // Violaciones de unicidad de PostgreSQL
  if (err && err.code === '23505') {
    const msg = /pagos_codigo_uq/.test(err.constraint || '')
      ? 'Ese código de operación ya fue registrado en otro pago'
      : /usuarios_email_uq/.test(err.constraint || '')
      ? 'Ya existe un usuario con ese correo'
      : 'Ya existe un registro con esos datos';
    return res.status(409).json({ error: msg });
  }
  if (err && err.type === 'entity.parse.failed') return res.status(400).json({ error: 'JSON inválido' });
  console.error(err);
  return res.status(500).json({ error: 'Error interno del servidor' });
}

module.exports = { HttpError, asyncHandler, errorHandler };
