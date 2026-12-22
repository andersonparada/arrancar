import { sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';

/** Lo que la planilla del período de cada vale ya tomó, por descuento (centavos); el que nada tomó no aparece. */
export async function tomadoEnElPeriodoDeLosVales(
  planillaId: string,
  trabajadorIds: string[],
): Promise<Map<string, number>> {
  const ids = sql.join(
    trabajadorIds.map((id) => sql`${id}::uuid`),
    sql`, `,
  );
  const { rows } = await transaccionEnCurso().execute<{ descuento_id: string; tomado: string }>(
    sql`select * from planilla.tomado_en_el_periodo_de_los_vales(${planillaId}::uuid, array[${ids}]::uuid[])`,
  );
  return new Map(rows.map((fila) => [fila.descuento_id, aCentavos(fila.tomado)]));
}
