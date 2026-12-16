import { sql } from 'drizzle-orm';
import { check, index, unique, uniqueIndex, type AnyPgColumn } from 'drizzle-orm/pg-core';

type Columnas = Record<
  | 'empresaId'
  | 'planillaId'
  | 'anio'
  | 'numero'
  | 'trabajadorId'
  | 'condicionId'
  | 'relacionId'
  | 'vigente'
  | 'sinDocumento'
  | 'afiliadoIgss'
  | 'cotizaIgss'
  | 'diasPagados'
  | 'diasLaborados'
  | 'devengado'
  | 'especie'
  | 'descuentos'
  | 'neto'
  | 'estadoDePago'
  | 'periodoDesde'
  | 'periodoHasta'
  | 'tipoDePlanilla',
  AnyPgColumn
>;

/** El correlativo, el destino de las llaves de las tablas hijas y los índices de las consultas y del control sin DPI. */
export function indicesDeRecibo(t: Columnas & Record<'id' | 'localidadId' | 'grupoDePagoId', AnyPgColumn>) {
  return [
    unique('recibos_numero_unico').on(t.empresaId, t.anio, t.numero),
    /** Destino de las llaves compuestas de líneas y costos: garantiza que copian el alcance del recibo (S4). */
    unique('recibos_alcance_unico').on(t.id, t.localidadId, t.grupoDePagoId, t.empresaId),
    index('recibos_planilla_idx').on(t.planillaId),
    index('recibos_trabajador_idx').on(t.trabajadorId),
    index('recibos_condicion_idx').on(t.condicionId),
    /** Las ventanas de promedio de una relación (finiquito, §23.4.4). */
    index('recibos_relacion_idx').on(t.relacionId, t.periodoHasta),
    /** Una relación se liquida una sola vez mientras su finiquito siga vigente (anular la planilla lo libera). */
    uniqueIndex('recibos_finiquito_por_relacion')
      .on(t.relacionId)
      .where(sql`${t.tipoDePlanilla} = 'finiquito' and ${t.vigente}`),
    index('recibos_sin_documento_idx')
      .on(t.trabajadorId)
      .where(sql`${t.sinDocumento}`),
  ];
}

/** Las reglas de forma de un recibo: la cuenta del neto y la cotización al IGSS. */
export function reglasDeRecibo(t: Columnas) {
  return [
    check(
      'recibos_neto_valido',
      sql`${t.neto} = ${t.devengado} - ${t.especie} - ${t.descuentos} and ${t.neto} >= 0 and ${t.especie} >= 0`,
    ),
    check('recibos_cotiza_si_esta_afiliado', sql`not ${t.cotizaIgss} or ${t.afiliadoIgss}`),
    check('recibos_dias_validos', sql`${t.diasPagados} >= 0 and ${t.diasLaborados} >= 0`),
    check('recibos_periodo_valido', sql`${t.periodoHasta} >= ${t.periodoDesde}`),
    /** El recibo de un finiquito es de un solo día: la fecha de fin de la relación (§23.4.4). */
    check(
      'recibos_finiquito_de_un_dia',
      sql`${t.tipoDePlanilla} <> 'finiquito' or ${t.periodoDesde} = ${t.periodoHasta}`,
    ),
    check('recibos_estado_de_pago_valido', sql`${t.estadoDePago} in ('pendiente', 'pagado', 'sin_pago')`),
    check(
      'recibos_tipo_de_planilla_valido',
      sql`${t.tipoDePlanilla} in ('ordinaria', 'complementaria', 'aguinaldo', 'bono_14', 'finiquito', 'vacaciones')`,
    ),
  ];
}
