import { sql, type SQL } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { FilaDeReporte, FiltroDeReporte } from '../../aplicacion/dto/reporte.dto.js';
import { ORIGENES_DE_CARGO } from './costos-del-ciclo.tablas.js';

const aCamello = (clave: string): string => clave.replace(/_([a-z])/g, (_, letra: string) => letra.toUpperCase());

/** Las filas de una consulta como celdas de reporte (texto o nulos) con claves en camelCase, con la seguridad del operador. */
export async function filasDe(consulta: SQL): Promise<FilaDeReporte[]> {
  const { rows } = await transaccionEnCurso().execute<FilaDeReporte>(consulta);
  return rows.map((fila) => Object.fromEntries(Object.entries(fila).map(([clave, celda]) => [aCamello(clave), celda])));
}

/** El período de la consulta como una fila `p(desde, hasta)` que las demás partes unen. */
export const periodoDe = ({ desde, hasta }: FiltroDeReporte): SQL =>
  sql`p as (select ${desde}::date as desde, ${hasta}::date as hasta)`;

/** Los orígenes que forman el costo real del ciclo (constantes del código, no del usuario). */
export const ORIGENES_DE_CARGO_SQL: SQL = sql.raw(ORIGENES_DE_CARGO.map((origen) => `'${origen}'`).join(', '));
