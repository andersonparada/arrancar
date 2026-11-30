import { sql } from 'drizzle-orm';
import { check } from 'drizzle-orm/pg-core';
import { TIPOS_DE_NOTA } from '../../dominio/tipos-de-documento.js';
import type { ColumnasDeDocumento } from './documentos.restricciones.js';

type T = ColumnasDeDocumento;

const lista = (valores: readonly string[]) => sql.raw(valores.map((valor) => `'${valor}'`).join(', '));

/** Montos: signos, el período, la moneda y que los totales cuadren. El signo de una nota lo da su tipo, no el monto. */
export const restriccionesDeMontos = (t: T) => [
  check('documentos_total_positivo', sql`${t.total} > 0`),
  check(
    'documentos_columnas_no_negativas',
    sql`${t.gravadoBienes} >= 0 and ${t.gravadoServicios} >= 0 and ${t.exento} >= 0 and ${t.exportacion} >= 0 and ${t.iva} >= 0 and ${t.otrosImpuestos} >= 0`,
  ),
  check(
    'documentos_totales_cuadran',
    sql`${t.total} = ${t.gravadoBienes} + ${t.gravadoServicios} + ${t.exento} + ${t.exportacion} + ${t.iva} + ${t.otrosImpuestos}`,
  ),
  check('documentos_periodo_es_el_mes_de_emision', sql`${t.periodo} = date_trunc('month', ${t.fechaEmision})::date`),
  check('documentos_total_en_moneda_positivo', sql`${t.totalEnMoneda} > 0`),
  check(
    'documentos_quetzales_sin_cambio',
    sql`${t.moneda} <> 'GTQ' or (${t.tipoDeCambio} = 1 and ${t.totalEnMoneda} = ${t.total} and ${t.fechaDelTipoDeCambio} is null)`,
  ),
  check(
    'documentos_extranjera_con_tipo',
    sql`${t.moneda} = 'GTQ' or (${t.tipoDeCambio} > 0 and ${t.fechaDelTipoDeCambio} is not null)`,
  ),
];

/** Las notas corrigen una factura del libro o una anterior (nunca las dos); lo demás no corrige nada. */
export const restriccionesDeNotas = (t: T) => [
  check(
    'documentos_nota_con_factura',
    sql`(${t.tipo} in (${lista(TIPOS_DE_NOTA)})) = (${t.documentoAfectadoId} is not null or ${t.facturaAnteriorNumero} is not null)`,
  ),
  check(
    'documentos_una_sola_factura_corregida',
    sql`${t.documentoAfectadoId} is null or ${t.facturaAnteriorNumero} is null`,
  ),
  check(
    'documentos_factura_anterior_completa',
    sql`(${t.facturaAnteriorNumero} is null) = (${t.facturaAnteriorFecha} is null) and (${t.facturaAnteriorSerie} is null or ${t.facturaAnteriorNumero} is not null)`,
  ),
];
