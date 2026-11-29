'use strict';
/**
 * Datos de DEMOSTRACIÓN para probar el sistema (dashboard, reportes, morosidad).
 * Uso:  npm run seed            (falla si ya hay datos)
 *       npm run seed -- --reset (BORRA todo y vuelve a sembrar)
 *
 * IMPORTANTE: son datos sintéticos. NO son las mediciones del pretest/postest de la tesis,
 * que deben provenir de la observación real en los centros piloto.
 */
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { pool, tx } = require('../src/db');
const { hoyLima, sumarDias, calcularVencimiento, diferenciaDias } = require('../src/lib/dominio');

// PRNG determinista para que el demo sea reproducible
let st = 20260101;
const rnd = () => ((st = (st + 0x6d2b79f5) | 0), (((t) => ((t = Math.imul(t ^ (t >>> 15), t | 1)), (t ^= t + Math.imul(t ^ (t >>> 7), t | 61)), ((t ^ (t >>> 14)) >>> 0) / 4294967296))(st)));
const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
const weighted = (items) => { let r = rnd() * items.reduce((a, i) => a + i[1], 0); for (const [v, w] of items) if ((r -= w) <= 0) return v; return items[0][0]; };
const uuid = () => crypto.randomUUID();
const at = (iso, h, m = 0) => new Date(`${iso}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00-05:00`);

const NOMBRES = ['Luis', 'Carlos', 'Jorge', 'Miguel', 'Percy', 'Edwin', 'Wilber', 'Rodrigo', 'Diego', 'Fabrizio', 'María', 'Rosa', 'Elena', 'Lucía', 'Karen', 'Yessenia', 'Milagros', 'Shirley', 'Daniela', 'Fiorella', 'Jhon', 'Brayan', 'Abel', 'Nelly', 'Katherine'];
const APELLIDOS = ['Quispe', 'Huamán', 'Mamani', 'Condori', 'Flores', 'Ccoa', 'Challco', 'Pillco', 'Valencia', 'Ochoa', 'Palomino', 'Ttito', 'Cusihuamán', 'Yupanqui', 'Rodríguez', 'Álvarez', 'Torres', 'Salas', 'Paucar', 'Zúñiga'];

async function bulk(c, table, cols, rows, chunk = 400) {
  for (let i = 0; i < rows.length; i += chunk) {
    const part = rows.slice(i, i + chunk);
    const ph = part.map((_, r) => `(${cols.map((__, k) => `$${r * cols.length + k + 1}`).join(',')})`).join(',');
    await c.query(`insert into ${table} (${cols.join(',')}) values ${ph}`, part.flat());
  }
}

async function main() {
  const reset = process.argv.includes('--reset');
  const n = (await pool.query('select count(*)::int as n from gimnasios')).rows[0].n;
  if (n > 0 && !reset) throw new Error('Ya hay datos. Usa "npm run seed -- --reset" para borrar y volver a sembrar.');

  const hoy = hoyLima();
  const gid = uuid();
  const sedes = [['Wanchaq', 60], ['San Sebastián', 45], ['Santiago', 40]].map(([nombre, aforo]) => ({ id: uuid(), nombre, aforo }));
  const planes = [
    { id: uuid(), nombre: 'Mensual', dias: 30, precio: 90, w: 55 },
    { id: uuid(), nombre: 'Estudiante', dias: 30, precio: 70, w: 15 },
    { id: uuid(), nombre: 'Trimestral', dias: 90, precio: 240, w: 20 },
    { id: uuid(), nombre: 'Semestral', dias: 180, precio: 450, w: 7 },
    { id: uuid(), nombre: 'Anual', dias: 365, precio: 800, w: 3 },
  ];
  const credenciales = [
    ['admin@gymflow.pe', 'Admin2026!', 'admin', 'Administrador GymFlow'],
    ['recepcion@gymflow.pe', 'Recepcion2026!', 'recepcionista', 'Recepción Wanchaq'],
    ['socio@gymflow.pe', 'Socio2026!', 'socio', null],
  ];
  const hashes = await Promise.all(credenciales.map((c) => bcrypt.hash(c[1], 10)));

  const usuarios = [], socios = [], membresias = [], pagos = [], asistencias = [];
  const usados = new Set();
  const codigos = new Set();
  const codigo = (metodo) => {
    let c;
    do c = metodo === 'yape' ? String(Math.floor(1e7 + rnd() * 9e7)) : metodo === 'plin' ? String(Math.floor(1e8 + rnd() * 9e8)) : 'TRF' + Math.floor(1e5 + rnd() * 9e5);
    while (codigos.has(metodo + c));
    codigos.add(metodo + c);
    return c;
  };

  const adminId = uuid();
  const uids = [adminId, uuid(), uuid()];
  credenciales.forEach((c, i) => c[2] !== 'socio' && usuarios.push([uids[i], gid, c[3], c[0], hashes[i], c[2]]));

  const N = 140;
  for (let i = 0; i < N; i++) {
    let dni;
    do dni = String(Math.floor(4e7 + rnd() * 4.5e7)); while (usados.has(dni));
    usados.add(dni);
    const creado = sumarDias(hoy, -Math.floor(rnd() * 175) - 3);
    const s = { id: uuid(), sede: pick(sedes).id, dni, nombres: pick(NOMBRES), apellidos: `${pick(APELLIDOS)} ${pick(APELLIDOS)}`, creado, estado: 'activo' };
    socios.push(s);

    // Cadena de membresías: renovaciones con atraso ocasional y abandono (churn)
    let inicio = creado, ultimoFin = null;
    while (inicio <= hoy) {
      const plan = weighted(planes.map((p) => [p, p.w]));
      const fin = calcularVencimiento(inicio, plan.dias);
      const mid = uuid();
      membresias.push([mid, gid, s.id, plan.id, inicio, fin, 'activa', plan.precio, adminId, at(inicio, 9)]);
      const metodo = weighted([['yape', 45], ['plin', 20], ['efectivo', 20], ['transferencia', 15]]);
      pagos.push([uuid(), gid, mid, plan.precio, metodo, metodo === 'efectivo' ? null : codigo(metodo), 'verificado', uids[1], uids[1], at(inicio, 8 + Math.floor(rnd() * 12), Math.floor(rnd() * 60)), at(inicio, 20)]);

      // Asistencias dentro del periodo vigente hasta hoy
      const ultimoDia = fin < hoy ? fin : hoy;
      for (let d = inicio, k = 0; d <= ultimoDia && k < 400; d = sumarDias(d, 1), k++) {
        const dow = new Date(d + 'T12:00:00Z').getUTCDay();
        if (dow === 0 && rnd() < 0.7) continue;
        if (rnd() < (dow === 6 ? 0.3 : 0.42)) {
          const hora = weighted([[6, 10], [7, 14], [8, 9], [9, 5], [10, 4], [12, 5], [15, 4], [17, 12], [18, 18], [19, 16], [20, 9], [21, 4]]);
          asistencias.push([uuid(), gid, s.id, s.sede, at(d, hora, Math.floor(rnd() * 60)), 'permitido', null, 40 + Math.floor(rnd() * 120)]);
        }
      }
      ultimoFin = fin;
      if (rnd() < 0.14) break; // abandona
      inicio = sumarDias(fin, 1 + (rnd() < 0.18 ? 1 + Math.floor(rnd() * 9) : 0)); // renueva (a veces tarde)
    }
    // Quien dejó de venir hace más de 45 días se da de baja; el resto queda como moroso
    if (ultimoFin && diferenciaDias(hoy, ultimoFin) > 45) s.estado = 'baja';
    // Algunos morosos intentan ingresar y son denegados
    if (ultimoFin && ultimoFin < hoy && s.estado === 'activo' && rnd() < 0.5) {
      asistencias.push([uuid(), gid, s.id, s.sede, at(sumarDias(ultimoFin, 2), 18, 10), 'denegado', 'Membresía vencida', 90]);
    }
  }

  // Socios nuevos con pago Yape/Plin PENDIENTE de verificación (para la cola de verificación)
  for (let i = 0; i < 4; i++) {
    let dni;
    do dni = String(Math.floor(4e7 + rnd() * 4.5e7)); while (usados.has(dni));
    usados.add(dni);
    const plan = planes[i % 2], metodo = i % 2 ? 'plin' : 'yape';
    const s = { id: uuid(), sede: sedes[0].id, dni, nombres: pick(NOMBRES), apellidos: `${pick(APELLIDOS)} ${pick(APELLIDOS)}`, creado: hoy, estado: 'activo' };
    socios.push(s);
    const mid = uuid();
    membresias.push([mid, gid, s.id, plan.id, hoy, calcularVencimiento(hoy, plan.dias), 'pendiente', plan.precio, uids[1], new Date()]);
    pagos.push([uuid(), gid, mid, plan.precio, metodo, codigo(metodo), 'pendiente', uids[1], null, new Date(), null]);
  }

  await tx(async (c) => {
    if (reset) await c.query('truncate gimnasios restart identity cascade');
    await c.query(
      `insert into gimnasios (id,nombre,ruc,telefono,direccion,horario,yape_numero,plin_numero) values ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [gid, 'GymFlow Perú S.A.C.', '20100047218', '984000000', 'Av. de la Cultura 1234, Wanchaq, Cusco',
       'Lun-Vie 5:30 a.m. a 10:30 p.m.; Sáb 7:00 a.m. a 6:00 p.m.; Dom 8:00 a.m. a 12:00 m.', '987654321', '987654321']
    );
    await bulk(c, 'sedes', ['id', 'gimnasio_id', 'nombre', 'aforo'], sedes.map((s) => [s.id, gid, s.nombre, s.aforo]));
    await bulk(c, 'planes', ['id', 'gimnasio_id', 'nombre', 'duracion_dias', 'precio'], planes.map((p) => [p.id, gid, p.nombre, p.dias, p.precio]));

    // Cuenta de socio demo: se vincula al primer socio activo
    const demo = socios.find((s) => s.estado === 'activo');
    const demoUid = uids[2];
    usuarios.push([demoUid, gid, `${demo.nombres} ${demo.apellidos}`, credenciales[2][0], hashes[2], 'socio']);
    await bulk(c, 'usuarios', ['id', 'gimnasio_id', 'nombre', 'email', 'password_hash', 'rol'], usuarios);

    await bulk(c, 'socios', ['id', 'gimnasio_id', 'sede_id', 'usuario_id', 'tipo_documento', 'nro_documento', 'nombres', 'apellidos', 'telefono', 'estado', 'created_at'],
      socios.map((s) => [s.id, gid, s.sede, s === demo ? demoUid : null, 'DNI', s.dni, s.nombres, s.apellidos, '9' + String(Math.floor(1e7 + rnd() * 9e7)).padStart(8, '0'), s.estado, at(s.creado, 9)]));
    await bulk(c, 'membresias', ['id', 'gimnasio_id', 'socio_id', 'plan_id', 'fecha_inicio', 'fecha_fin', 'estado', 'precio_pactado', 'creado_por', 'created_at'], membresias);
    await bulk(c, 'pagos', ['id', 'gimnasio_id', 'membresia_id', 'monto', 'metodo', 'codigo_operacion', 'estado', 'registrado_por', 'verificado_por', 'fecha_pago', 'verificado_en'], pagos);
    await bulk(c, 'asistencias', ['id', 'gimnasio_id', 'socio_id', 'sede_id', 'fecha_hora', 'resultado', 'motivo', 'validacion_ms'], asistencias);
  });

  const activos = socios.filter((s) => s.estado === 'activo').length;
  console.log(`Sembrado: ${socios.length} socios (${activos} activos), ${membresias.length} membresías, ${pagos.length} pagos, ${asistencias.length} asistencias.`);
  console.log('\nCuentas de DEMO (cámbialas antes de presentar en producción):');
  credenciales.forEach((c) => console.log(`  ${c[2].padEnd(14)} ${c[0].padEnd(24)} ${c[1]}`));
  await pool.end();
}

main().catch((e) => { console.error(e.message); process.exit(1); });
