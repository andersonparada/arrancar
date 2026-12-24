import { sql, type SQL } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { ALCANCE_DE_LOCALIDADES } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import { ALCANCE_DE_GRUPOS } from './alcance-de-grupos.js';
import type { FilaDeReporte, FiltroDeReporte } from '../../aplicacion/dto/reporte.dto.js';

/** Solo cuentan las planillas ya aprobadas o pagadas. */
export const PLANILLA_CERRADA = sql.raw(`pl.estado in ('aprobada', 'pagada')`);

/** Los recibos con su planilla, bajo los alias `r` y `pl`. */
export const RECIBOS_Y_PLANILLAS = sql.raw(`planilla.recibos r join planilla.planillas pl on pl.id = r.planilla_id`);

/** El trabajador de un recibo y su tercero, bajo los alias `t` y `te`. */
export const TRABAJADOR_Y_TERCERO = sql.raw(
  `join planilla.trabajadores t on t.id = r.trabajador_id join terceros.terceros te on te.id = t.tercero_id`,
);

/** El número de la planilla como se muestra: `3-2026`. */
export const NUMERO_DE_PLANILLA = sql.raw(`concat_ws('-', pl.numero, nullif(pl.anio, 0))`);

/** Los recibos vigentes de planillas cerradas cuya fecha (la columna que se indica) cae en el período. */
export const recibosVigentesEn = (columna: string, { desde, hasta }: FiltroDeReporte): SQL =>
  sql`r.vigente and ${PLANILLA_CERRADA} and ${sql.raw(columna)} between ${desde}::date and ${hasta}::date`;

/** La suma de los montos de las líneas de recibo (`l`) de esas naturalezas; nunca es nula. */
export const sumaDeLineas = (...naturalezas: string[]): SQL =>
  sql.raw(`coalesce(sum(l.monto) filter (where l.naturaleza in (${naturalezas.map((n) => `'${n}'`).join(', ')})), 0)`);

const aCamelCase = (clave: string): string => clave.replace(/_([a-z0-9])/g, (_, letra: string) => letra.toUpperCase());

/** Ejecuta la consulta en la transacción en curso (con la empresa y el alcance del usuario) y entrega filas en camelCase. */
export async function leerFilas(consulta: SQL): Promise<FilaDeReporte[]> {
  const respuesta = await transaccionEnCurso().execute<Record<string, string | number | null>>(consulta);
  return respuesta.rows.map((fila) =>
    Object.fromEntries(Object.entries(fila).map(([clave, valor]) => [aCamelCase(clave), valor])),
  );
}

/**
 * ¿El usuario ve la empresa entera? Solo si tiene alcance total sobre las localidades y sobre los grupos de pago
 * (`app.alcance_total`); es lo que decide si un total es «parcial», nunca la comparación de cifras.
 */
export async function veLaEmpresaEntera(): Promise<boolean> {
  const [fila] = await leerFilas(sql`
    select string_to_array(coalesce(current_setting('app.alcance_total', true), ''), ',')
      @> array[${ALCANCE_DE_LOCALIDADES.recurso}, ${ALCANCE_DE_GRUPOS.recurso}]::text[] as entera`);
  return String(fila?.['entera']) === 'true';
}
