import { sql } from 'drizzle-orm';
import { check, foreignKey, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { descuentosProgramados } from './descuentos-programados.tablas.js';
import { retirosDeEfectivo } from './retiros-de-efectivo.tablas.js';

type Columnas = Record<
  | 'empresaId'
  | 'descuentoId'
  | 'localidadId'
  | 'grupoDePagoId'
  | 'forma'
  | 'retiroId'
  | 'entregadoEn'
  | 'entregadoPor'
  | 'constancia'
  | 'vigente'
  | 'deshechaEn'
  | 'deshechaPor'
  | 'motivoDeDeshacer',
  AnyPgColumn
>;

/** La del descuento sigue su localidad y su grupo (`on update cascade`), como la de los abonos. */
export const llavesDeEntrega = (t: Columnas) => [
  foreignKey({
    name: 'entregas_de_anticipos_descuento_fk',
    columns: [t.descuentoId, t.localidadId, t.grupoDePagoId, t.empresaId],
    foreignColumns: [
      descuentosProgramados.id,
      descuentosProgramados.localidadId,
      descuentosProgramados.grupoDePagoId,
      descuentosProgramados.empresaId,
    ],
  }).onUpdate('cascade'),
  foreignKey({
    name: 'entregas_de_anticipos_retiro_fk',
    columns: [t.retiroId, t.empresaId],
    foreignColumns: [retirosDeEfectivo.id, retirosDeEfectivo.empresaId],
  }),
];

/** La forma con su retiro y la entrega completa: constancia, quién y cuándo, o nada. */
export const reglasDeEntrega = (t: Columnas) => [
  check('entregas_de_anticipos_forma_valida', sql`${t.forma} in ('efectivo_sin_banco', 'efectivo_de_retiro')`),
  check(
    'entregas_de_anticipos_retiro_segun_la_forma',
    sql`(${t.forma} = 'efectivo_de_retiro') = (${t.retiroId} is not null)`,
  ),
  check(
    'entregas_de_anticipos_constancia_valida',
    sql`${t.constancia} is null or ${t.constancia} in ('firma', 'huella')`,
  ),
  check(
    'entregas_de_anticipos_entrega_completa',
    sql`(${t.entregadoEn} is null) = (${t.constancia} is null) and (${t.entregadoEn} is null) = (${t.entregadoPor} is null)`,
  ),
  check(
    'entregas_de_anticipos_sin_banco_entregada',
    sql`${t.forma} <> 'efectivo_sin_banco' or ${t.entregadoEn} is not null`,
  ),
  reglaDeDeshecha(t),
];

/** Deshacer una entrega: van la fecha, quién y el motivo, o nada, y solo en una de retiro, entregada y sin vigencia. */
const reglaDeDeshecha = (t: Columnas) =>
  check(
    'entregas_de_anticipos_deshecha_completa',
    sql`(${t.deshechaEn} is null and ${t.deshechaPor} is null and ${t.motivoDeDeshacer} is null)
      or (${t.deshechaEn} is not null and ${t.deshechaPor} is not null and ${t.motivoDeDeshacer} is not null
        and ${t.forma} = 'efectivo_de_retiro' and ${t.entregadoEn} is not null and not ${t.vigente}
        and char_length(${t.motivoDeDeshacer}) between 10 and 300)`,
  );
