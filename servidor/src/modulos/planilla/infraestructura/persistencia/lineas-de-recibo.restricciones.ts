import { check, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

type Columnas = Record<
  'naturaleza' | 'periodoDePrestacion' | 'repartoPorFuente' | 'descuentoProgramadoId',
  AnyPgColumn
>;

/** Lo que una línea dice de su prestación (aguinaldo o Bono 14) y del reparto de un embargo del finiquito por fuente. */
export function reglasDeLaPrestacion(t: Columnas) {
  return [
    check(
      'lineas_de_recibo_periodo_de_prestacion_valido',
      sql`${t.periodoDePrestacion} is null or (${t.naturaleza} in ('aguinaldo', 'bono_14') and extract(day from ${t.periodoDePrestacion}) = 1 and extract(month from ${t.periodoDePrestacion}) = case ${t.naturaleza} when 'aguinaldo' then 12 else 7 end)`,
    ),
    check(
      'lineas_de_recibo_reparto_valido',
      sql`${t.repartoPorFuente} is null or (${t.descuentoProgramadoId} is not null and jsonb_typeof(${t.repartoPorFuente}) = 'object' and ${t.repartoPorFuente} ?& array['salarial', 'indemnizacion', 'aguinaldo', 'bono14'])`,
    ),
  ];
}

const ORIGENES_DE_LINEA = ['condicion', 'novedad', 'descuento_programado', 'sistema', 'ajuste_manual'] as const;
const ORIGENES = sql.raw(ORIGENES_DE_LINEA.map((origen) => `'${origen}'`).join(', '));

type ColumnasDelOrigen = Record<'origen' | 'origenAntesDelAjuste' | 'motivoDeAjuste', AnyPgColumn>;

/** De dónde sale la línea; la ajustada a mano lleva su motivo y recuerda el origen que tenía. */
export function reglasDelOrigen(t: ColumnasDelOrigen) {
  return [
    check('lineas_de_recibo_origen_valido', sql`${t.origen} in (${ORIGENES})`),
    check(
      'lineas_de_recibo_ajuste_con_motivo',
      sql`(${t.origen} = 'ajuste_manual') = (${t.motivoDeAjuste} is not null)`,
    ),
    check(
      'lineas_de_recibo_origen_anterior_valido',
      sql`${t.origenAntesDelAjuste} is null or (${t.origen} = 'ajuste_manual' and ${t.origenAntesDelAjuste} in (${ORIGENES}))`,
    ),
  ];
}

type ColumnasDelComplemento = Record<'naturaleza' | 'origen' | 'fecha' | 'tiempoPerdido' | 'monto', AnyPgColumn>;

/**
 * La fecha y el tiempo perdido son de los complementos (salario ordinario que pone el sistema o se ajustó a mano). La
 * bonificación de un goce de vacaciones también lleva fecha: dice a qué mes pertenece cada una de sus líneas.
 */
export function reglasDelComplemento(t: ColumnasDelComplemento) {
  return [
    check(
      'lineas_de_recibo_fecha_de_complemento',
      sql`${t.fecha} is null or (${t.naturaleza} in ('salario_ordinario', 'bonificacion_incentivo') and ${t.origen} in ('sistema', 'ajuste_manual'))`,
    ),
    check(
      'lineas_de_recibo_tiempo_perdido_de_complemento',
      sql`${t.tiempoPerdido} is null or (${t.fecha} is not null and ${t.tiempoPerdido} > 0 and ${t.tiempoPerdido} <= ${t.monto})`,
    ),
  ];
}

type ColumnasDeLaRetencion = Record<
  'descuentoProgramadoId' | 'montoEnDisputa' | 'beneficiarioAcreditadoId' | 'monto',
  AnyPgColumn
>;

/** Lo que solo tiene una línea de un descuento programado: a quién se acreditó y lo que está en disputa (PL-EMB). */
export function reglasDeLaRetencion(t: ColumnasDeLaRetencion) {
  return [
    check(
      'lineas_de_recibo_disputa_valida',
      sql`${t.montoEnDisputa} is null or (${t.descuentoProgramadoId} is not null and ${t.montoEnDisputa} between 0 and ${t.monto})`,
    ),
    check(
      'lineas_de_recibo_acreditado_de_un_descuento',
      sql`${t.beneficiarioAcreditadoId} is null or ${t.descuentoProgramadoId} is not null`,
    ),
  ];
}
