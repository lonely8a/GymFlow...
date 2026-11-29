'use strict';
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const { corsOrigins } = require('./config');
const { errorHandler, HttpError } = require('./middleware/error');

const app = express();
app.set('trust proxy', 1); // Vercel está detrás de un proxy: necesario para el rate limit por IP
app.use(helmet());
app.use(
  cors({
    origin: (origin, cb) => (!origin || corsOrigins.includes(origin) ? cb(null, true) : cb(new HttpError(403, 'Origen no permitido'))),
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
  })
);
app.use(express.json({ limit: '100kb' }));

app.get('/api/health', (req, res) => res.json({ ok: true, servicio: 'gymflow-api', hora: new Date().toISOString() }));

app.use('/api/auth', require('./routes/auth'));
app.use('/api/socios', require('./routes/socios'));
app.use('/api/planes', require('./routes/planes'));
app.use('/api/membresias', require('./routes/membresias'));
app.use('/api/pagos', require('./routes/pagos'));
app.use('/api/acceso', require('./routes/acceso'));
app.use('/api/mi-cuenta', require('./routes/miCuenta'));
app.use('/api/agente', require('./routes/agente'));
app.use('/api/notificaciones', require('./routes/notificaciones'));
app.use('/api/reportes', require('./routes/reportes'));
app.use('/api/dashboard', require('./routes/dashboard'));
app.use('/api/cron', require('./routes/cron'));

app.use((req, res) => res.status(404).json({ error: 'Ruta no encontrada' }));
app.use(errorHandler);

module.exports = app;
