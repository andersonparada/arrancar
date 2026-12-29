import { sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { GrupoDeReferencias } from '../../dominio/cierre/hallazgos-del-cierre.js';

/** Las pérdidas de producción por aprobar con fecha hasta el día `fin`, para quien cierra (ve todas las bodegas). */
export async function perdidasPorAprobar(fin: string, referencias: number): Promise<GrupoDeReferencias> {
  const { rows } = await transaccionEnCurso().execute<{ numero: number }>(sql`
    select a.numero from inventarios.ajustes a
     where a.estado = 'por_aprobar' and a.origen = 'produccion' and a.fecha <= ${fin}::date
     order by a.numero`);
  return { cantidad: rows.length, referencias: rows.slice(0, referencias).map(({ numero }) => `Ajuste ${numero}`) };
}
