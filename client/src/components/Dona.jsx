import { Cell, Pie, PieChart, ResponsiveContainer } from 'recharts';

export const PALETA = ['#4f46e5', '#0ea5e9', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#14b8a6', '#ec4899'];

// Porcentaje fuera del anillo, con línea guía y del mismo color que su porción
function Etiqueta({ x, y, textAnchor, percent, fill }) {
  if (percent < 0.04) return null; // evita amontonar etiquetas de porciones muy pequeñas
  return (
    <text x={x} y={y} textAnchor={textAnchor} dominantBaseline="central" fill={fill} fontSize={12} fontWeight={600}>
      {`${(percent * 100).toFixed(1)}%`}
    </text>
  );
}

/**
 * Gráfico de dona (organizador circular) con porcentajes, total al centro y leyenda.
 *  datos:    [{ nombre, valor, color?, id? }]
 *  formato:  cómo mostrar un valor en la leyenda (por defecto el número)
 *  onSelect: si se pasa, tocar una porción o su leyenda llama onSelect(id ?? nombre)
 *  activo:   id seleccionado (las demás porciones se atenúan)
 */
export default function Dona({ titulo, nota, datos, formato = (v) => v, centro, onSelect, activo, vacio = 'Sin datos para mostrar' }) {
  const items = datos.filter((d) => d.valor > 0).map((d, i) => ({ ...d, color: d.color || PALETA[i % PALETA.length], clave: d.id ?? d.nombre }));
  const total = items.reduce((a, d) => a + d.valor, 0);

  return (
    <div className="card">
      <h3 className="font-semibold">{titulo}</h3>
      {nota && <p className="text-xs text-slate-500">{nota}</p>}

      {total === 0 ? (
        <p className="py-16 text-center text-sm text-slate-400">{vacio}</p>
      ) : (
        <>
          <div className="relative mt-2" style={{ height: 260 }}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart margin={{ top: 20, right: 36, bottom: 20, left: 36 }}>
                <Pie
                  data={items}
                  dataKey="valor"
                  nameKey="nombre"
                  innerRadius="55%"
                  outerRadius="78%"
                  paddingAngle={items.length > 1 ? 2 : 0}
                  stroke="none"
                  label={Etiqueta}
                  labelLine={{ stroke: '#cbd5e1' }}
                  isAnimationActive={false}
                  onClick={onSelect ? (_, i) => onSelect(items[i].clave) : undefined}
                >
                  {items.map((d) => (
                    <Cell key={d.clave} fill={d.color} fillOpacity={activo && activo !== d.clave ? 0.3 : 1} cursor={onSelect ? 'pointer' : 'default'} />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
              <div className="text-2xl font-bold text-slate-900">{centro?.valor ?? formato(total)}</div>
              <div className="text-xs text-slate-500">{centro?.titulo ?? 'Total'}</div>
            </div>
          </div>

          <ul className="mt-3 grid grid-cols-1 gap-x-4 gap-y-1 text-sm sm:grid-cols-2">
            {items.map((d) => {
              const cuerpo = (
                <>
                  <span className="h-3 w-3 shrink-0 rounded-sm" style={{ background: d.color }} />
                  <span className="min-w-0 flex-1 truncate capitalize text-left">{d.nombre}</span>
                  <span className="font-semibold tabular-nums">{formato(d.valor)}</span>
                </>
              );
              return (
                <li key={d.clave}>
                  {onSelect ? (
                    <button type="button" onClick={() => onSelect(d.clave)} aria-pressed={activo === d.clave} className={`flex w-full items-center gap-2 rounded px-1.5 py-1 hover:bg-slate-50 ${activo === d.clave ? 'bg-slate-100' : ''}`}>{cuerpo}</button>
                  ) : (
                    <div className="flex items-center gap-2 px-1.5 py-1">{cuerpo}</div>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
