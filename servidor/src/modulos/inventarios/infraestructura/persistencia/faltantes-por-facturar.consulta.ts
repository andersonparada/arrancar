import { sql, type SQL } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { GrupoDeReferencias } from '../../dominio/cierre/hallazgos-del-cierre.js';
import { FACTURA_PENDIENTE, MERMA_POR_CONFIRMAR } from './factura-pendiente.sql.js';

/** Las líneas de ajuste que cumplen una condición, y los primeros ajustes que las tienen. */
async function lineasQue(condicion: SQL, ajustesQueSeNombran: number): Promise<GrupoDeReferencias> {
  const { rows } = await transaccionEnCurso().execute<{ numero: number; lineas: string }>(sql`
    select a.numero, count(*)::text as lineas
      from inventarios.lineas_de_ajuste l
      join inventarios.ajustes a on a.id = l.ajuste_id
     where ${condicion}
     group by a.id, a.numero
     order by a.numero`);
  return {
    cantidad: rows.reduce((total, { lineas }) => total + Number(lineas), 0),
    referencias: rows.slice(0, ajustesQueSeNombran).map(({ numero }) => `Ajuste n.º ${numero}`),
  };
}

/** Las líneas «Pendiente» de factura hasta el día `fin`. */
export const faltantesPorFacturar = (fin: string, ajustesQueSeNombran: number): Promise<GrupoDeReferencias> =>
  lineasQue(sql`a.fecha <= ${fin}::date and ${FACTURA_PENDIENTE}`, ajustesQueSeNombran);

/** La merma normal con el IVA por confirmar del mes que termina el día `fin`. */
export const mermasPorConfirmar = (fin: string, ajustesQueSeNombran: number): Promise<GrupoDeReferencias> =>
  lineasQue(
    sql`a.fecha between date_trunc('month', ${fin}::date) and ${fin}::date and ${MERMA_POR_CONFIRMAR}`,
    ajustesQueSeNombran,
  );
