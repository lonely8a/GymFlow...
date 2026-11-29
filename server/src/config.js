'use strict';

const required = (name) => {
  const v = process.env[name];
  if (!v && process.env.NODE_ENV !== 'test') throw new Error(`Falta la variable de entorno ${name}`);
  return v;
};

module.exports = {
  databaseUrl: required('DATABASE_URL'),
  jwtSecret: required('JWT_SECRET'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '8h',
  cronSecret: process.env.CRON_SECRET || '',
  corsOrigins: (process.env.CORS_ORIGIN || 'http://localhost:5173').split(',').map((s) => s.trim()),
  llm: {
    baseUrl: (process.env.LLM_BASE_URL || '').replace(/\/$/, ''),
    apiKey: process.env.LLM_API_KEY || '',
    model: process.env.LLM_MODEL || '',
  },
  port: Number(process.env.PORT || 3000),
};
