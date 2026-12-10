import { sql } from 'drizzle-orm';
import { check, index, unique, type AnyPgColumn } from 'drizzle-orm/pg-core';

/** Las columnas de `documentos` que usan las restricciones de moneda. */
type T = Record<
  | 'id'
  | 'empresaId'
  | 'proveedorId'
  | 'moneda'
  | 'tipoDeCambio'
  | 'fechaDelTipoDeCambio'
  | 'total'
  | 'retenciones'
  | 'totalEnQuetzales'
  | 'retencionesEnQuetzales',
  AnyPgColumn
>;

/**
 * La moneda del documento: en quetzales no hay cambio y los equivalentes son los montos; en otra moneda el tipo y su
 * fecha son obligatorios. La llave `(id, empresa, proveedor, moneda)` la usan las tablas hijas para no mezclar monedas.
 */
export const restriccionesDeMonedaDelDocumento = (t: T) => [
  check('documentos_tipo_de_cambio_positivo', sql`${t.tipoDeCambio} > 0`),
  check(
    'documentos_quetzales_sin_cambio',
    sql`${t.moneda} <> 'GTQ' or (${t.tipoDeCambio} = 1 and ${t.totalEnQuetzales} = ${t.total} and ${t.retencionesEnQuetzales} = ${t.retenciones})`,
  ),
  check('documentos_extranjera_con_fecha_de_tipo', sql`${t.moneda} = 'GTQ' or ${t.fechaDelTipoDeCambio} is not null`),
  unique('documentos_id_moneda_unico').on(t.id, t.empresaId, t.proveedorId, t.moneda),
  index('documentos_moneda_idx').on(t.empresaId, t.moneda),
];
