'use strict';
/**
 * Muestra DNI de socios reales de la base para probar el acceso de clientes.
 * Uso:  npm run demo:dni      (usa DATABASE_URL de server/.env)
 */
const { pool } = require('../src/db');

async function main() {
  const { rows } = await pool.query(
    `select * from (
       select s.nro_documento as dni, s.nombres || ' ' || s.apellidos as socio, v.estado_membresia as estado, v.fecha_fin,
              row_number() over (partition by v.estado_membresia order by s.created_at) as n
         from socios s join v_socios_estado v on v.socio_id = s.id
        where s.estado = 'activo' and s.tipo_documento = 'DNI'
     ) t where n <= 3 order by estado, n`
  );
  console.log('DNI de prueba para "Soy cliente" (hasta 3 por estado de membresía):\n');
  for (const r of rows) console.log(`  ${r.dni}  ${r.estado.padEnd(14)} ${r.socio}${r.fecha_fin ? '  (vence ' + r.fecha_fin + ')' : ''}`);
  await pool.end();
}
main().catch((e) => { console.error(e.message); process.exit(1); });
