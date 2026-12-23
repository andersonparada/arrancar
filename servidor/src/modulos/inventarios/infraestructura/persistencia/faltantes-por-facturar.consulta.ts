import { sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { GrupoDeReferencias } from '../../dominio/cierre/hallazgos-del-cierre.js';
import { FACTURA_PENDIENTE } from './factura-pendiente.sql.js';

/** Las líneas «Pendiente» de factura hasta el día `fin`, y los primeros ajustes que las tienen. */
export async function faltantesPorFacturar(fin: string, ajustesQueSeNombran: number): Promise<GrupoDeReferencias> {
  const { rows } = await transaccionEnCurso().execute<{ numero: number; lineas: string }>(sql`
    select a.numero, count(*)::text as lineas
      from inventarios.lineas_de_ajuste l
      join inventarios.ajustes a on a.id = l.ajuste_id
     where a.fecha <= ${fin}::date and ${FACTURA_PENDIENTE}
     group by a.id, a.numero
     order by a.numero`);
  return {
    cantidad: rows.reduce((total, { lineas }) => total + Number(lineas), 0),
    referencias: rows.slice(0, ajustesQueSeNombran).map(({ numero }) => `Ajuste n.º ${numero}`),
  };
}
