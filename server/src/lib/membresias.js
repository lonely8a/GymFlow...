'use strict';

/**
 * Activa la membresía cuando los pagos verificados cubren el precio pactado.
 * Si todos sus pagos fueron rechazados, la cancela. Se llama dentro de una transacción.
 */
async function recalcularMembresia(client, membresiaId) {
  const { rows } = await client.query(
    `select m.id, m.estado, m.precio_pactado,
            coalesce(sum(p.monto) filter (where p.estado = 'verificado'), 0)::numeric as verificado,
            count(*) filter (where p.estado in ('pendiente','verificado')) as vigentes
       from membresias m left join pagos p on p.membresia_id = m.id
      where m.id = $1 group by m.id`,
    [membresiaId]
  );
  const m = rows[0];
  if (!m || m.estado !== 'pendiente') return m;
  if (Number(m.verificado) >= Number(m.precio_pactado)) {
    await client.query(`update membresias set estado='activa' where id=$1`, [membresiaId]);
  } else if (Number(m.vigentes) === 0) {
    await client.query(`update membresias set estado='cancelada' where id=$1`, [membresiaId]);
  }
  return m;
}

module.exports = { recalcularMembresia };
