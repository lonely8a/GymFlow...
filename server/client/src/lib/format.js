export const soles = (n) => 'S/ ' + Number(n || 0).toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const fecha = (iso) => (iso ? String(iso).slice(0, 10).split('-').reverse().join('/') : '-');
export const fechaHora = (iso) => new Date(iso).toLocaleString('es-PE', { timeZone: 'America/Lima', dateStyle: 'short', timeStyle: 'short' });
export const hoyISO = () => new Date(Date.now() - 5 * 3600000).toISOString().slice(0, 10);
export const ESTADO_COLOR = {
  vigente: 'bg-emerald-100 text-emerald-800', vencida: 'bg-red-100 text-red-800', congelada: 'bg-sky-100 text-sky-800',
  sin_membresia: 'bg-slate-100 text-slate-600', baja: 'bg-slate-200 text-slate-500',
  pendiente: 'bg-amber-100 text-amber-800', verificado: 'bg-emerald-100 text-emerald-800', rechazado: 'bg-red-100 text-red-800',
  activa: 'bg-emerald-100 text-emerald-800', cancelada: 'bg-slate-200 text-slate-500',
  permitido: 'bg-emerald-100 text-emerald-800', denegado: 'bg-red-100 text-red-800',
  enviada: 'bg-emerald-100 text-emerald-800', leida: 'bg-slate-100 text-slate-600',
};
export const waLink = (tel, texto) => `https://wa.me/51${String(tel || '').replace(/\D/g, '')}?text=${encodeURIComponent(texto)}`;
