'use strict';
/**
 * Lógica pura del portal del cliente y de la ficha de actividad del socio:
 * horas de ingreso con el QR (hora de Lima), hora habitual, constancia semanal
 * y progreso de la membresía. Sin acceso a base de datos para poder probarla con Jest.
 */
const { sumarDias, diferenciaDias } = require('./dominio');

const MS_LIMA = 5 * 3600000; // Perú: UTC-5 todo el año

/** Convierte un instante (Date o ISO) a fecha y hora de Lima: { fecha: 'YYYY-MM-DD', hora: 'HH:MM', h: 0-23 }. */
function aLima(valor) {
  const d = valor instanceof Date ? valor : new Date(valor);
  if (Number.isNaN(d.getTime())) throw new Error('Fecha y hora inválidas');
  const iso = new Date(d.getTime() - MS_LIMA).toISOString(); // 2026-12-16T18:42:10.000Z, ya en hora de Lima
  return { fecha: iso.slice(0, 10), hora: iso.slice(11, 16), h: Number(iso.slice(11, 13)) };
}

/** Lunes de la semana a la que pertenece la fecha (semanas de lunes a domingo). */
function inicioSemana(iso) {
  const dow = new Date(`${iso}T12:00:00Z`).getUTCDay(); // 0 = domingo
  return sumarDias(iso, -((dow + 6) % 7));
}

const par = (n) => String(n).padStart(2, '0');

/**
 * Resume las asistencias de un socio. `registros` = filas de asistencias con
 * { fecha_hora, resultado, motivo }. Cuenta "visitas" como días distintos con ingreso permitido.
 */
function resumenAsistencias(registros, hoy) {
  const todos = registros.map((r) => ({ ...r, ...aLima(r.fecha_hora), ts: new Date(r.fecha_hora).getTime() }));
  const ok = todos.filter((r) => r.resultado === 'permitido');

  // Primer ingreso de cada día (si volvió a escanear, cuenta el primero)
  const primeroDelDia = new Map();
  for (const r of ok) {
    const prev = primeroDelDia.get(r.fecha);
    if (!prev || r.ts < prev.ts) primeroDelDia.set(r.fecha, r);
  }
  const dias = [...primeroDelDia.values()];

  const mes = hoy.slice(0, 7);
  const visitasMes = dias.filter((d) => d.fecha.startsWith(mes)).length;

  const desde28 = sumarDias(hoy, -27);
  const promedioSemanal = Math.round((dias.filter((d) => d.fecha >= desde28 && d.fecha <= hoy).length / 4) * 10) / 10;

  // Hora habitual: franja de una hora en la que más veces hizo su primer ingreso (últimos 60 días)
  const desde60 = sumarDias(hoy, -59);
  const recientes = dias.filter((d) => d.fecha >= desde60);
  let horaHabitual = null;
  if (recientes.length >= 3) {
    const porHora = new Map();
    for (const d of recientes) porHora.set(d.h, (porHora.get(d.h) || 0) + 1);
    const [h, veces] = [...porHora.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0];
    horaHabitual = { desde: `${par(h)}:00`, hasta: `${par((h + 1) % 24)}:00`, veces, de: recientes.length };
  }

  // Constancia: semanas seguidas (lunes a domingo) con al menos un ingreso.
  // Si la semana actual aún no tiene ingresos, no se pierde la racha hasta que termine.
  const semanas = new Set(dias.map((d) => inicioSemana(d.fecha)));
  let w = inicioSemana(hoy);
  if (!semanas.has(w)) w = sumarDias(w, -7);
  let rachaSemanas = 0;
  while (semanas.has(w) && rachaSemanas < 104) {
    rachaSemanas++;
    w = sumarDias(w, -7);
  }

  const hoyReg = dias.find((d) => d.fecha === hoy);
  const ultima = [...dias].sort((a, b) => b.ts - a.ts)[0];
  const ultimoIntento = [...todos].sort((a, b) => b.ts - a.ts)[0];
  const desde30 = sumarDias(hoy, -29);

  return {
    ingresoHoy: hoyReg ? hoyReg.hora : null,
    ultimaVisita: ultima ? { fecha: ultima.fecha, hora: ultima.hora } : null,
    ultimoIntento: ultimoIntento
      ? { fecha: ultimoIntento.fecha, hora: ultimoIntento.hora, resultado: ultimoIntento.resultado, motivo: ultimoIntento.motivo || null }
      : null,
    visitasMes,
    promedioSemanal,
    horaHabitual,
    rachaSemanas,
    denegados30d: todos.filter((r) => r.resultado === 'denegado' && r.fecha >= desde30).length,
  };
}

/** Avance de la membresía: días totales, transcurridos, restantes y porcentaje (0-100). */
function progresoMembresia(inicio, fin, hoy) {
  if (!inicio || !fin) return null;
  const total = diferenciaDias(fin, inicio) + 1;
  const transcurridos = Math.min(total, Math.max(0, diferenciaDias(hoy, inicio) + 1));
  return {
    total,
    transcurridos,
    restantes: diferenciaDias(fin, hoy), // negativo si ya venció
    porcentaje: Math.round((transcurridos / total) * 100),
  };
}

/** Oculta parte del documento al mostrarlo en pantalla: 72••••78. */
function enmascararDocumento(doc) {
  const s = String(doc || '');
  if (s.length <= 4) return '•'.repeat(s.length);
  return s.slice(0, 2) + '•'.repeat(s.length - 4) + s.slice(-2);
}

module.exports = { aLima, inicioSemana, resumenAsistencias, progresoMembresia, enmascararDocumento };
