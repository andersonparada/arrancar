import { sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { LotePorActualizar } from '../../aplicacion/puertos/repositorio-de-costos.js';
import { PUESTO_AL_DIA, VALOR_DE_REPARTO_VIGENTE } from './costo-vigente.sql.js';
import { productosDeOrden } from './productos.tablas.js';

type Fila = Record<'articulo_id' | 'movimiento_id' | 'valor' | 'costo', string> & {
  clase: LotePorActualizar['productos'][number]['clase'];
};

/** Cada producto del lote con su peso en el reparto y lo que hoy cuesta, puestas al día incluidas. */
export async function productosConCosto(ordenId: string): Promise<LotePorActualizar['productos']> {
  const { rows } = await transaccionEnCurso().execute<Fila>(sql`
    select p.articulo_id, p.movimiento_id, p.clase, coalesce(${VALOR_DE_REPARTO_VIGENTE}, 0)::text as valor,
           (p.costo + ${PUESTO_AL_DIA})::text as costo
      from ${productosDeOrden} as p
     where p.orden_id = ${ordenId} and p.movimiento_id is not null
     order by p.orden`);
  return rows.map((fila) => ({
    ...{ articuloId: fila.articulo_id, movimientoDeEntradaId: fila.movimiento_id, clase: fila.clase },
    ...{ valorDeReparto: aCentavos(fila.valor), costo: aCentavos(fila.costo) },
  }));
}
