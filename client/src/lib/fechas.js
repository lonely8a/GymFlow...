// Utilidades de fecha en hora de Lima (UTC-5, sin horario de verano) para el cliente.
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DIAS_LARGO = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
export const DIAS_CORTO = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

export const sumarDias = (iso, n) => {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

/** Lunes de la semana de la fecha. */
export const inicioSemana = (iso) => sumarDias(iso, -((new Date(`${iso}T12:00:00Z`).getUTCDay() + 6) % 7));

/** Matriz de n semanas (lunes a domingo) que termina en la semana de `hoy`. */
export const semanasCalendario = (hoy, n = 5) => {
  const ini = sumarDias(inicioSemana(hoy), -7 * (n - 1));
  return Array.from({ length: n }, (_, w) => Array.from({ length: 7 }, (__, d) => sumarDias(ini, w * 7 + d)));
};

/** Fecha y hora de Lima de un instante ISO: { fecha: 'YYYY-MM-DD', hora: 'HH:MM' }. */
export const aLima = (iso) => {
  const s = new Date(new Date(iso).getTime() - 5 * 3600000).toISOString();
  return { fecha: s.slice(0, 10), hora: s.slice(11, 16) };
};

/** '18:42' → '6:42 p. m.' */
export const hora12 = (hhmm) => {
  if (!hhmm) return '-';
  const [h, m] = hhmm.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'a. m.' : 'p. m.'}`;
};

/** 'Hoy', 'Ayer' o 'miércoles 16 de diciembre'. */
export const etiquetaDia = (iso, hoy) => {
  if (iso === hoy) return 'Hoy';
  if (iso === sumarDias(hoy, -1)) return 'Ayer';
  const d = new Date(`${iso}T12:00:00Z`);
  return `${DIAS_LARGO[(d.getUTCDay() + 6) % 7]} ${d.getUTCDate()} de ${MESES[d.getUTCMonth()]}`;
};

/** Agrupa filas con campo `fecha` en [[fecha, filas]] respetando el orden recibido. */
export const agruparPorDia = (filas) => {
  const mapa = new Map();
  for (const f of filas) {
    if (!mapa.has(f.fecha)) mapa.set(f.fecha, []);
    mapa.get(f.fecha).push(f);
  }
  return [...mapa.entries()];
};
