import { useEffect, useMemo, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { api } from '../lib/api';
import { fecha, fechaHora, soles } from '../lib/format';
import { DIAS_CORTO, hora12, semanasCalendario } from '../lib/fechas';
import { Aviso, Badge, ProgressBar, Seccion, Tabs, Timeline, TimelineItem, Vacio } from '../components/ui';
import { ListaIngresos, ResumenIngresos } from '../components/Ingresos';

const TABS = [
  { id: 'qr', label: 'Mi QR' },
  { id: 'ingresos', label: 'Mis ingresos' },
  { id: 'membresia', label: 'Membresía y pagos' },
];

/* ------------------------------ Banner de hoy ------------------------------ */
function EstadoHoy({ d }) {
  const { resumen: r, membresia: m } = d;
  const vigente = m.estado === 'vigente';
  let color = 'bg-slate-50 text-slate-700 ring-slate-200', icono = '🕒', titulo, texto;

  if (!vigente) {
    color = 'bg-amber-50 text-amber-900 ring-amber-200'; icono = '⚠️';
    titulo = m.estado === 'congelada' ? 'Tu membresía está congelada' : m.estado === 'vencida' ? 'Tu membresía está vencida' : 'Aún no tienes una membresía activa';
    texto = 'Con este estado el QR no te permitirá ingresar. Renueva y avisa en recepción.';
  } else if (r.ingresoHoy) {
    color = 'bg-emerald-50 text-emerald-900 ring-emerald-200'; icono = '✅';
    titulo = `Hoy ingresaste a las ${hora12(r.ingresoHoy)}`;
    texto = 'Tu ingreso quedó registrado con tu QR. ¡Buen entrenamiento!';
  } else {
    titulo = 'Aún no registras ingreso hoy';
    texto = r.horaHabitual ? `Sueles entrar entre las ${hora12(r.horaHabitual.desde)} y las ${hora12(r.horaHabitual.hasta)}.` : 'Muestra tu QR en la entrada para registrar tu ingreso.';
  }
  return (
    <div className={`mb-5 flex items-start gap-3 rounded-xl p-4 ring-1 ${color}`}>
      <span className="text-2xl" aria-hidden>{icono}</span>
      <div><div className="font-semibold">{titulo}</div><div className="text-sm opacity-80">{texto}</div></div>
    </div>
  );
}

/* --------------------------------- Pestaña QR -------------------------------- */
function TabQR({ d, ampliar }) {
  const { socio: s, membresia: m, gimnasio: g, resumen: r } = d;
  const ok = m.estado === 'vigente';
  return (
    <div className="grid gap-5 md:grid-cols-2">
      <div className="card text-center">
        <p className="mb-3 text-sm text-slate-500">Muestra este código en la entrada</p>
        <button type="button" onClick={ampliar} className={`mx-auto inline-block rounded-xl p-4 ring-4 ${ok ? 'ring-emerald-300' : 'ring-red-300'}`} aria-label="Ampliar código QR">
          <QRCodeSVG value={s.codigo_qr} size={200} />
        </button>
        <div className="mt-3 font-mono text-sm tracking-widest text-slate-600">{s.codigo_corto}</div>
        <div className="mt-3"><Badge valor={m.estado} /></div>
        <button type="button" className="btn-ghost mt-4" onClick={ampliar}>Ampliar para escanear</button>
      </div>

      <div className="space-y-5">
        <Seccion titulo="Cómo ingresar" className="!mb-0">
          <Timeline>
            <TimelineItem tonoColor="info" titulo="Abre esta pantalla en tu celular" detalle="Sube el brillo para que el lector lea mejor." />
            <TimelineItem tonoColor="info" titulo="Acerca el QR al lector de la entrada" detalle="El sistema valida tu membresía en menos de un segundo." />
            <TimelineItem tonoColor={ok ? 'ok' : 'error'} titulo={ok ? 'Pasa cuando salga el aviso verde' : 'Si sale rojo, renueva tu membresía'} detalle="Cada ingreso queda guardado con su hora en “Mis ingresos”." />
          </Timeline>
        </Seccion>
        <div className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
          <div className="font-medium text-slate-800">{g.nombre}</div>
          <div>{g.horario}</div>
          {g.direccion && <div className="mt-1 text-xs text-slate-500">{g.direccion}</div>}
          {r.ultimaVisita && <div className="mt-2 text-xs text-slate-500">Última visita: {fecha(r.ultimaVisita.fecha)} a las {hora12(r.ultimaVisita.hora)}</div>}
        </div>
      </div>
    </div>
  );
}

/* ------------------------- Calendario de asistencia ------------------------- */
function CalendarioAsistencia({ ingresos, hoy }) {
  const porDia = useMemo(() => {
    const m = new Map();
    for (const i of ingresos) {
      if (!m.has(i.fecha)) m.set(i.fecha, { ok: [], no: [] });
      (i.resultado === 'permitido' ? m.get(i.fecha).ok : m.get(i.fecha).no).push(i.hora);
    }
    return m;
  }, [ingresos]);
  const semanas = useMemo(() => semanasCalendario(hoy, 5), [hoy]);

  return (
    <div>
      <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-medium text-slate-400">
        {DIAS_CORTO.map((x, i) => <div key={i}>{x}</div>)}
      </div>
      <div className="mt-1 space-y-1.5">
        {semanas.map((sem) => (
          <div key={sem[0]} className="grid grid-cols-7 gap-1.5">
            {sem.map((f) => {
              const reg = porDia.get(f);
              const futuro = f > hoy;
              const horas = reg ? [...reg.ok].sort() : [];
              const titulo = reg ? `${fecha(f)}: ${[...horas.map((h) => `ingreso ${hora12(h)}`), ...reg.no.map((h) => `denegado ${hora12(h)}`)].join(', ')}` : fecha(f);
              let estilo = 'bg-slate-50 text-slate-400';
              if (futuro) estilo = 'bg-white text-slate-300 ring-1 ring-slate-100';
              else if (horas.length) estilo = 'bg-emerald-100 text-emerald-900';
              else if (reg) estilo = 'bg-red-100 text-red-800';
              return (
                <div key={f} title={titulo} className={`flex aspect-square flex-col items-center justify-center rounded-lg text-xs ${estilo} ${f === hoy ? 'ring-2 ring-brand-600' : ''}`}>
                  <span className="font-semibold">{Number(f.slice(8))}</span>
                  {horas[0] && <span className="hidden text-[10px] leading-none sm:block">{horas[0]}</span>}
                </div>
              );
            })}
          </div>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-4 text-xs text-slate-500">
        <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-emerald-100" /> Ingresaste (hora de entrada)</span>
        <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-red-100" /> Ingreso denegado</span>
        <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded ring-2 ring-brand-600" /> Hoy</span>
      </div>
    </div>
  );
}

/* ------------------------------ Pestaña ingresos ----------------------------- */
function TabIngresos({ d }) {
  const r = d.resumen;
  return (
    <div>
      {r.horaHabitual && (
        <div className="mb-5 rounded-xl bg-brand-50 p-4 text-sm text-brand-900">
          Sueles ingresar entre las <b>{hora12(r.horaHabitual.desde)}</b> y las <b>{hora12(r.horaHabitual.hasta)}</b> ({r.horaHabitual.veces} de tus últimas {r.horaHabitual.de} visitas).
        </div>
      )}
      <ResumenIngresos resumen={r} />
      <Seccion titulo="Calendario de las últimas 5 semanas" descripcion="Pasa el cursor (o toca un día) para ver la hora de cada ingreso" className="mt-6">
        <div className="card"><CalendarioAsistencia ingresos={d.ingresos} hoy={d.hoy} /></div>
      </Seccion>
      <Seccion titulo="Historial de ingresos con QR" descripcion="Hora exacta en la que tu QR fue validado en la entrada (hora de Perú)">
        <div className="card"><ListaIngresos ingresos={d.ingresos} hoy={d.hoy} /></div>
      </Seccion>
    </div>
  );
}

/* ----------------------------- Pestaña membresía ----------------------------- */
function TabMembresia({ d }) {
  const { membresia: m, pagos, planes, gimnasio: g } = d;
  const vigente = m.estado === 'vigente';
  const prog = m.progreso;
  const numeroPago = g.yape_numero || g.plin_numero;
  const tono = !prog ? 'info' : vigente ? (prog.restantes <= 7 ? 'aviso' : 'ok') : 'error';

  return (
    <div className="space-y-5">
      <div className="card">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-medium uppercase tracking-wide text-slate-500">Plan actual</div>
            <div className="text-xl font-bold">{m.plan || 'Sin plan'}</div>
          </div>
          <Badge valor={m.estado} />
        </div>
        {prog ? (
          <>
            <ProgressBar
              valor={prog.transcurridos}
              max={prog.total}
              tonoColor={tono}
              etiqueta={`Día ${prog.transcurridos} de ${prog.total}`}
              derecha={vigente ? `${prog.restantes} ${prog.restantes === 1 ? 'día restante' : 'días restantes'}` : `Venció hace ${Math.abs(prog.restantes)} días`}
            />
            <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
              <div><dt className="text-xs text-slate-500">Inicio</dt><dd className="font-medium">{fecha(m.fecha_inicio)}</dd></div>
              <div><dt className="text-xs text-slate-500">Vence</dt><dd className="font-medium">{fecha(m.fecha_fin)}</dd></div>
              {m.precio != null && <div><dt className="text-xs text-slate-500">Precio del plan</dt><dd className="font-medium">{soles(m.precio)}</dd></div>}
            </dl>
          </>
        ) : <Vacio>No tienes una membresía registrada.</Vacio>}
      </div>

      {(!vigente || (prog && prog.restantes <= 7)) && (
        <Seccion titulo="Renovar mi membresía" descripcion="Paga por Yape o Plin y envía el código de operación en recepción">
          <div className="card">
            <ul className="divide-y text-sm">
              {planes.map((p) => (
                <li key={p.nombre} className="flex items-center justify-between py-2">
                  <span>{p.nombre} <span className="text-xs text-slate-400">· {p.duracion_dias} días</span></span>
                  <b>{soles(p.precio)}</b>
                </li>
              ))}
            </ul>
            <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
              Yape / Plin al <b>{numeroPago || 'número de recepción'}</b>. Guarda el código de operación: lo necesitará recepción para activar tu plan.
            </p>
          </div>
        </Seccion>
      )}

      <Seccion titulo="Mis últimos pagos">
        <div className="card divide-y p-0">
          {pagos.map((p, i) => (
            <div key={i} className="flex flex-wrap items-center justify-between gap-1 px-4 py-2.5 text-sm">
              <span>{fechaHora(p.fecha_pago)} · <span className="capitalize">{p.metodo}</span> <span className="text-slate-400">· {p.plan}</span></span>
              <span className="flex items-center gap-2">{soles(p.monto)} <Badge valor={p.estado} /></span>
            </div>
          ))}
          {pagos.length === 0 && <p className="p-4 text-center text-sm text-slate-400">Sin pagos registrados</p>}
        </div>
      </Seccion>
    </div>
  );
}

/* ---------------------------------- Página ---------------------------------- */
export default function MiCuenta() {
  const [d, setD] = useState(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('qr');
  const [grande, setGrande] = useState(false);

  useEffect(() => { api('/mi-cuenta').then(setD).catch((e) => setError(e.message)); }, []);
  useEffect(() => {
    if (!grande) return undefined;
    const esc = (e) => e.key === 'Escape' && setGrande(false);
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [grande]);

  if (error) return <Aviso>{error}</Aviso>;
  if (!d) return <p className="text-slate-500">Cargando tu información…</p>;
  const { socio: s } = d;
  const iniciales = `${s.nombres[0] || ''}${s.apellidos[0] || ''}`.toUpperCase();

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-5 flex items-center gap-4">
        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-brand-600 text-lg font-bold text-white">{iniciales}</div>
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-bold text-slate-900">Hola, {s.nombres.split(' ')[0]}</h1>
          <p className="text-sm text-slate-500">DNI {s.documento}{s.sede && ` · Sede ${s.sede}`} · Socio desde {fecha(s.miembro_desde)}</p>
        </div>
      </div>

      <EstadoHoy d={d} />
      <Tabs items={TABS} value={tab} onChange={setTab} className="mb-5" />
      {tab === 'qr' && <TabQR d={d} ampliar={() => setGrande(true)} />}
      {tab === 'ingresos' && <TabIngresos d={d} />}
      {tab === 'membresia' && <TabMembresia d={d} />}

      {grande && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-white p-6" onClick={() => setGrande(false)} role="dialog" aria-label="Código QR ampliado">
          <QRCodeSVG value={s.codigo_qr} size={Math.min(320, window.innerWidth - 64)} />
          <div className="mt-4 font-mono tracking-widest text-slate-600">{s.codigo_corto}</div>
          <div className="mt-1 text-sm text-slate-500">{s.nombres} {s.apellidos}</div>
          <button type="button" className="btn-ghost mt-6">Cerrar</button>
        </div>
      )}
    </div>
  );
}
