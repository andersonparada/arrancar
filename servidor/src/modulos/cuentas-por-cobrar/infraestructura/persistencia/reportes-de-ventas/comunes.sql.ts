import { sql, type SQL } from 'drizzle-orm';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';

/** Las filas de una consulta escrita en SQL, con la transacción (y la seguridad) en curso. */
export async function filasDe<Fila extends Record<string, unknown>>(consulta: SQL): Promise<Fila[]> {
  const { rows } = await transaccionEnCurso().execute<Fila>(consulta);
  return rows as Fila[];
}

/** El nombre completo de un usuario; nulo si no lo hay. */
export const nombreDeUsuario = (id: string) =>
  sql.raw(`(select nullif(trim(u.nombres || ' ' || u.apellidos), '') from core.usuarios u where u.id = ${id})`);

export const diaDeGuatemala = (columna: string) => sql.raw(`(${columna} at time zone 'America/Guatemala')::date`);

/** `and columna = valor`, o nada si no se filtra. */
export const siFiltra = (columna: string, valor: string | undefined) =>
  valor ? sql`and ${sql.raw(columna)} = ${valor}` : sql``;

/** El número de un documento de caja: `AAAA-N`, o `N` si la numeración no se reinicia. */
export const numeroDe = (alias: string) =>
  sql.raw(
    `case when ${alias}.anio_de_numero = 0 then ${alias}.numero::text else ${alias}.anio_de_numero || '-' || ${alias}.numero end`,
  );

export const centavos = (valor: unknown) => aCentavos(String(valor));
