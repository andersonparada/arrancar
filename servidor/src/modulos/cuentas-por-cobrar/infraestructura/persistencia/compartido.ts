import { sql } from 'drizzle-orm';
import { char, check, numeric, text, timestamp, uuid, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { usuarioDeLaTransaccion } from '../../../core/base-datos/columnas.js';
import { MEDIOS_DE_REGRESO } from '../../dominio/medios-de-regreso.js';
import { monedas } from '../../../core/monedas/infraestructura/persistencia/monedas.tablas.js';

/** Las columnas de una tabla que una función de restricciones necesita, por su nombre en TypeScript. */
export type Cols<N extends string> = Record<N, AnyPgColumn>;

/** Valores de una lista cerrada, para `in (…)` dentro de un `check`. */
export const lista = (valores: readonly string[]) => sql.raw(valores.map((valor) => `'${valor}'`).join(', '));

/** Condición SQL: el usuario de la transacción (para las políticas que miran al autor del registro). */
export const usuarioActual = `(select ${usuarioDeLaTransaccion})`;

/** Las columnas de la anulación completa (§9): cuándo, quién y por qué. El `estado` lo declara cada tabla. */
export const columnasDeAnulacion = () => ({
  anuladoEn: timestamp({ withTimezone: true }),
  anuladoPor: uuid(),
  motivoDeAnulacion: text(),
});

/** `(estado = <anulada>) = (los tres no nulos)` y el largo del motivo (1 a 300). Por omisión el estado es `anulada`. */
export const restriccionesDeAnulacion = (
  prefijo: string,
  t: Cols<'estado' | 'anuladoEn' | 'anuladoPor' | 'motivoDeAnulacion'>,
  valorAnulado = 'anulada',
) => [
  check(
    `${prefijo}_anulacion_completa`,
    sql`(${t.estado} = ${sql.raw(`'${valorAnulado.replace(/[^a-z_]/g, '')}'`)}) = (num_nonnulls(${t.anuladoEn}, ${t.anuladoPor}, ${t.motivoDeAnulacion}) = 3)`,
  ),
  check(
    `${prefijo}_motivo_de_anulacion_largo`,
    sql`${t.motivoDeAnulacion} is null or char_length(btrim(${t.motivoDeAnulacion})) between 1 and 300`,
  ),
];

/** Largo de un texto obligatorio (1 a `maximo` caracteres sin contar los espacios de las puntas). */
export const largo = (nombre: string, columna: AnyPgColumn, maximo: number) =>
  check(nombre, sql`char_length(btrim(${columna})) between 1 and ${sql.raw(String(maximo))}`);

/** Largo de un texto opcional. */
export const largoOpcional = (nombre: string, columna: AnyPgColumn, maximo: number) =>
  check(nombre, sql`${columna} is null or char_length(btrim(${columna})) between 1 and ${sql.raw(String(maximo))}`);

/** Moneda y tipo de cambio de un registro de cartera, desde el primer día (§6.12 de cartera; el dominio solo admite GTQ). */
export const columnasDeMoneda = () => ({
  moneda: char({ length: 3 })
    .notNull()
    .default('GTQ')
    .references(() => monedas.codigo),
  tipoDeCambio: numeric({ precision: 16, scale: 8 }).notNull().default('1'),
});

/** Solo quetzales por ahora (`solo_quetzales_por_ahora`): hasta que Multimoneda llegue a la cartera. */
export const soloQuetzales = (nombre: string, t: Cols<'moneda' | 'tipoDeCambio'>) =>
  check(nombre, sql`${t.moneda} = 'GTQ' and ${t.tipoDeCambio} = 1`);

/** Con qué se regresó el dinero de una venta sin caja: uno de los medios, o nulo. */
export const checkDeDevueltoCon = (nombre: string, columna: AnyPgColumn) =>
  check(nombre, sql`${columna} is null or ${columna} in (${lista(MEDIOS_DE_REGRESO)})`);
