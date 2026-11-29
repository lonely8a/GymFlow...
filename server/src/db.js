'use strict';
const { Pool, types } = require('pg');

// DATE (oid 1082) como texto 'YYYY-MM-DD': evita desfases por zona horaria al convertir a Date.
types.setTypeParser(1082, (v) => v);
// NUMERIC (1700) como número para montos.
types.setTypeParser(1700, (v) => (v === null ? null : parseFloat(v)));
const { databaseUrl } = require('./config');

// Supabase exige SSL. En serverless usamos pocas conexiones por instancia
// y el "Transaction pooler" (puerto 6543) de Supabase hace el pooling real.
const pool = new Pool({
  connectionString: databaseUrl,
  ssl: { rejectUnauthorized: false },
  max: 3,
  idleTimeoutMillis: 10000,
  connectionTimeoutMillis: 8000,
});

const query = (text, params) => pool.query(text, params);

/** Ejecuta fn dentro de una transacción (propiedades ACID para cobros y membresías). */
async function tx(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const out = await fn(client);
    await client.query('COMMIT');
    return out;
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}

module.exports = { pool, query, tx };
