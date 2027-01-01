import { sql } from 'drizzle-orm';
import { check, uniqueIndex } from 'drizzle-orm/pg-core';
import type { ColumnasDeDocumento } from './documentos.restricciones.js';

export type ColumnasDeSustituta = 'sustitutaSerie' | 'sustitutaNumero' | 'sustitutaAutorizacionFel' | 'sustitutaFecha';

type T = ColumnasDeDocumento;

/**
 * Lo que sigue ocupando su número y su autorización FEL: lo vigente, lo anulado en la SAT y lo que ella rechazó (su
 * número no se reutiliza). Lo anulado por error de captura o por no ser de la empresa no estorba al documento correcto.
 */
export const ocupaSuNumero = (t: T) =>
  sql`(${t.causaDeAnulacion} is null or ${t.causaDeAnulacion} in ('fel_anulada_en_la_sat', 'rechazada_por_la_sat'))`;

/** El período y la factura que sustituyó a la rechazada, cuando no son del mes de emisión (FEL-C18A). */
export const restriccionesDeOtroMes = (t: T) => [
  // Solo queda en un mes anterior al de su emisión (el de la entrega) la de una venta y una factura emitida (VCJ-9).
  check(
    'documentos_periodo_es_el_mes_de_emision',
    sql`${t.periodo} = date_trunc('month', ${t.fechaEmision})::date
      or ((${t.moduloDeOrigen} is not null or (${t.tipo} like 'factura%' and ${t.tipo} <> 'factura_especial_recibida'))
        and ${t.periodo} < date_trunc('month', ${t.fechaEmision})::date)`,
  ),
  check(
    'documentos_sustituta_completa',
    sql`num_nonnulls(${t.sustitutaSerie}, ${t.sustitutaNumero}, ${t.sustitutaAutorizacionFel}, ${t.sustitutaFecha}) = 0
      or (num_nonnulls(${t.sustitutaSerie}, ${t.sustitutaNumero}, ${t.sustitutaAutorizacionFel}, ${t.sustitutaFecha}) = 4
        and ${t.sustitutaFecha} >= ${t.fechaEmision})`,
  ),
  uniqueIndex('documentos_sustituta_unica')
    .on(t.empresaId, t.sustitutaAutorizacionFel)
    .where(sql`${t.sustitutaAutorizacionFel} is not null and ${ocupaSuNumero(t)}`),
];
