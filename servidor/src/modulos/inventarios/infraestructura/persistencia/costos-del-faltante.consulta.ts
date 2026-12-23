import { sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { CostoDeFaltante } from '../../aplicacion/puertos/soporte-y-factura.js';
import { aCentavosEnteros } from '../../dominio/decimales.js';
import { CORREGIDO_POR_COMPLETO, COSTO_QUE_FALTA, REPARTOS_VIGENTES } from './factura-pendiente.sql.js';

type Fila = { id: string; corregido: boolean; falta: string; repartos: string };

/** Lo que cuesta hoy lo que sigue faltando de cada línea de faltante con movimiento. */
export async function costosDeFaltantes(lineaIds: readonly string[]): Promise<Map<string, CostoDeFaltante>> {
  if (lineaIds.length === 0) return new Map();
  const ids = sql.join(
    lineaIds.map((id) => sql`${id}::uuid`),
    sql`, `,
  );
  const { rows } = await transaccionEnCurso().execute<Fila>(sql`
    select l.id, ${CORREGIDO_POR_COMPLETO} as corregido, ${COSTO_QUE_FALTA}::numeric(14,2) as falta,
      ${REPARTOS_VIGENTES}::numeric(14,2) as repartos
    from inventarios.lineas_de_ajuste l
    where l.id in (${ids}) and l.cantidad < 0 and l.movimiento_id is not null`);
  return new Map(
    rows.map((fila) => [
      fila.id,
      {
        corregidoPorCompleto: fila.corregido,
        costoQueFalta: aCentavosEnteros(fila.falta),
        repartosVigentes: aCentavosEnteros(fila.repartos),
      },
    ]),
  );
}
