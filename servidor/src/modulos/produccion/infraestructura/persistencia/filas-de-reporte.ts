import { sql, type SQL } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { PeriodoDeReporte } from '../../aplicacion/puertos/consultas-de-reportes.js';

export async function filasDe<Fila>(consulta: SQL): Promise<Fila[]> {
  const { rows } = await transaccionEnCurso().execute(consulta);
  return rows as Fila[];
}

/** Los lotes `o` terminados en el período. */
export const terminadosEn = ({ desde, hasta }: PeriodoDeReporte) =>
  sql`o.estado = 'terminada' and o.fecha between ${desde}::date and ${hasta}::date`;
