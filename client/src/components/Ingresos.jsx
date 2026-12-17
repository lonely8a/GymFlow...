import { useState } from 'react';
import { agruparPorDia, etiquetaDia, hora12 } from '../lib/fechas';
import { Chips, Stat, Timeline, TimelineItem, Vacio } from './ui';

/** Tarjetas de hábitos a partir de `resumen` (lo calcula el servidor con la hora de Lima). */
export function ResumenIngresos({ resumen: r }) {
  const h = r.horaHabitual;
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <Stat titulo="Visitas este mes" valor={r.visitasMes} nota="Días con ingreso" />
      <Stat titulo="Promedio semanal" valor={r.promedioSemanal} nota="Últimas 4 semanas" />
      <Stat titulo="Hora habitual" valor={h ? `${h.desde}–${h.hasta}` : '—'} nota={h ? `${h.veces} de ${h.de} visitas` : 'Faltan datos (mín. 3 visitas)'} />
      <Stat titulo="Constancia" valor={`${r.rachaSemanas} sem.`} nota="Semanas seguidas entrenando" tonoColor={r.rachaSemanas >= 3 ? 'ok' : undefined} />
    </div>
  );
}

/**
 * Historial de ingresos con QR agrupado por día, con la hora exacta de cada ingreso.
 * `ingresos` = [{ id, fecha, hora, resultado, motivo, sede, validacion_ms }] (más reciente primero).
 */
export function ListaIngresos({ ingresos, hoy, diasIniciales = 7 }) {
  const [filtro, setFiltro] = useState('todos');
  const [dias, setDias] = useState(diasIniciales);

  const filtrados = ingresos.filter((i) => filtro === 'todos' || i.resultado === filtro);
  const grupos = agruparPorDia(filtrados);
  const visibles = grupos.slice(0, dias);
  const cuenta = (res) => ingresos.filter((i) => i.resultado === res).length;

  return (
    <div>
      <div className="mb-4">
        <Chips
          value={filtro}
          onChange={setFiltro}
          items={[
            { id: 'todos', label: 'Todos', count: ingresos.length },
            { id: 'permitido', label: 'Permitidos', count: cuenta('permitido') },
            { id: 'denegado', label: 'Denegados', count: cuenta('denegado') },
          ]}
        />
      </div>

      {visibles.length === 0 && <Vacio>Aún no hay ingresos registrados con el QR.</Vacio>}

      <div className="space-y-5">
        {visibles.map(([fecha, filas]) => (
          <div key={fecha}>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
              {etiquetaDia(fecha, hoy)} <span className="font-normal normal-case text-slate-400">· {filas.length} {filas.length === 1 ? 'registro' : 'registros'}</span>
            </h3>
            <Timeline>
              {[...filas].reverse().map((i) => (
                <TimelineItem
                  key={i.id}
                  hora={hora12(i.hora)}
                  tonoColor={i.resultado === 'permitido' ? 'ok' : 'error'}
                  titulo={i.resultado === 'permitido' ? 'Ingreso con QR' : 'Ingreso denegado'}
                  detalle={[i.sede && `Sede ${i.sede}`, i.motivo, i.validacion_ms != null && `validado en ${i.validacion_ms} ms`].filter(Boolean).join(' · ')}
                />
              ))}
            </Timeline>
          </div>
        ))}
      </div>

      {grupos.length > dias && (
        <button type="button" className="btn-ghost mt-4 w-full" onClick={() => setDias(dias + 7)}>Ver días anteriores</button>
      )}
    </div>
  );
}
