'use strict';
/**
 * Reglas de negocio puras (sin base de datos). Son las funciones que la tesis
 * somete a pruebas unitarias: vencimiento, validación de documentos,
 * validación de códigos de operación y cálculo de morosidad.
 */

const MS_DIA = 86400000;

function parseFecha(iso) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) throw new Error('Fecha inválida, se espera YYYY-MM-DD');
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) {
    throw new Error('Fecha inválida');
  }
  return dt;
}

function formatFecha(dt) {
  return dt.toISOString().slice(0, 10);
}

/** Fecha de hoy en Lima (UTC-5, Perú no usa horario de verano) como YYYY-MM-DD. */
function hoyLima(ahora = new Date()) {
  return formatFecha(new Date(ahora.getTime() - 5 * 3600000));
}

function sumarDias(iso, dias) {
  return formatFecha(new Date(parseFecha(iso).getTime() + dias * MS_DIA));
}

function diferenciaDias(isoA, isoB) {
  return Math.round((parseFecha(isoA).getTime() - parseFecha(isoB).getTime()) / MS_DIA);
}

/** El día de inicio cuenta: un plan de 30 días iniciado el 1 vence el 30. */
function calcularVencimiento(fechaInicio, duracionDias) {
  if (!Number.isInteger(duracionDias) || duracionDias < 1) {
    throw new Error('La duración debe ser un entero positivo');
  }
  return sumarDias(fechaInicio, duracionDias - 1);
}

/** Inicio de una renovación: continúa tras la membresía vigente o empieza hoy. */
function inicioRenovacion(hoy, fechaFinActual) {
  if (fechaFinActual && fechaFinActual >= hoy) return sumarDias(fechaFinActual, 1);
  return hoy;
}

function digitoRUC(base10) {
  const pesos = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];
  const suma = base10.split('').reduce((acc, d, i) => acc + Number(d) * pesos[i], 0);
  const r = 11 - (suma % 11);
  return r === 10 ? 0 : r === 11 ? 1 : r;
}

/** Valida DNI (8 dígitos), CE (9-12 alfanuméricos) y RUC (11 dígitos con dígito verificador). */
function validarDocumento(tipo, numero) {
  const n = String(numero || '').trim();
  switch (tipo) {
    case 'DNI':
      return /^\d{8}$/.test(n);
    case 'CE':
      return /^[A-Za-z0-9]{9,12}$/.test(n);
    case 'RUC':
      return /^(10|15|16|17|20)\d{9}$/.test(n) && digitoRUC(n.slice(0, 10)) === Number(n[10]);
    default:
      return false;
  }
}

/**
 * Formato esperado del código de operación según el medio de pago.
 * Es una validación heurística (los formatos reales los define cada entidad);
 * ajustar los patrones si Yape/Plin cambian su formato.
 */
function validarCodigoOperacion(metodo, codigo) {
  if (metodo === 'efectivo') return codigo == null || codigo === '';
  const c = String(codigo || '').trim();
  switch (metodo) {
    case 'yape':
      return /^\d{8}$/.test(c);
    case 'plin':
      return /^\d{6,12}$/.test(c);
    case 'transferencia':
      return /^[A-Za-z0-9]{6,20}$/.test(c);
    default:
      return false;
  }
}

/** Estado efectivo de una membresía en una fecha dada. */
function estadoMembresia(m, hoy) {
  if (!m) return 'sin_membresia';
  if (m.estado === 'congelada') return 'congelada';
  if (m.estado !== 'activa') return m.estado;
  if (m.fecha_inicio > hoy) return 'vigente'; // renovación ya pagada, empieza luego
  return m.fecha_fin < hoy ? 'vencida' : 'vigente';
}

/** Tasa de morosidad (%) = socios con membresía vencida / socios con alguna membresía. */
function tasaMorosidad(vencidos, conMembresia) {
  if (!conMembresia) return 0;
  return Math.round((vencidos / conMembresia) * 1000) / 10;
}

/** Normaliza texto para detectar intenciones (sin tildes, minúsculas). */
function normalizar(texto) {
  return String(texto || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim();
}

module.exports = {
  hoyLima,
  sumarDias,
  diferenciaDias,
  calcularVencimiento,
  inicioRenovacion,
  validarDocumento,
  validarCodigoOperacion,
  estadoMembresia,
  tasaMorosidad,
  normalizar,
};
