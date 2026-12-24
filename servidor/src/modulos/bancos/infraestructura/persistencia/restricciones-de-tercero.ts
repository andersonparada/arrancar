import { sql } from 'drizzle-orm';
import { check, index, type AnyPgColumn } from 'drizzle-orm/pg-core';

/**
 * El tercero solo cabe en un movimiento suelto: las notas de una transferencia y la carga inicial no lo llevan. No hay
 * restricción contra el origen de otro módulo: una nota con tercero se puede ligar después a un documento.
 */
export const restriccionesDeTerceroDeMovimientos = (t: {
  empresaId: AnyPgColumn;
  terceroId: AnyPgColumn;
  fecha: AnyPgColumn;
  transferenciaId: AnyPgColumn;
  saldoInicial: AnyPgColumn;
  parteDeApertura: AnyPgColumn;
}) => [
  index('movimientos_tercero_idx')
    .on(t.empresaId, t.terceroId, t.fecha)
    .where(sql`${t.terceroId} is not null`),
  check(
    'movimientos_tercero_solo_suelto',
    sql`${t.terceroId} is null
        or (${t.transferenciaId} is null and not ${t.saldoInicial} and ${t.parteDeApertura} is null)`,
  ),
];

/** La solicitud de una transferencia entre cuentas propias no lleva tercero. */
export const restriccionesDeTerceroDeSolicitudes = (t: {
  empresaId: AnyPgColumn;
  terceroId: AnyPgColumn;
  tipo: AnyPgColumn;
}) => [
  index('solicitudes_tercero_idx')
    .on(t.empresaId, t.terceroId)
    .where(sql`${t.terceroId} is not null`),
  check('solicitudes_tercero_segun_tipo', sql`${t.terceroId} is null or ${t.tipo} <> 'transferencia'`),
];
