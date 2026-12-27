import { sql } from 'drizzle-orm';
import { check, foreignKey, uniqueIndex } from 'drizzle-orm/pg-core';
import { devolucionesDeVenta } from './devoluciones-de-venta.tablas.js';
import type { ColumnasDeDocumento as T } from './documentos-de-cartera.restricciones.js';

/** Lo propio de la rebaja interna de una venta sin factura que se devuelve (VCJ-14), en `documentos`. */
export const llaveDeLaRebaja = (t: T) =>
  foreignKey({
    name: 'documentos_devolucion_de_venta_fk',
    columns: [t.devolucionDeVentaId, t.empresaId],
    foreignColumns: [devolucionesDeVenta.id, devolucionesDeVenta.empresaId],
  });

export const unicoDeLaRebaja = (t: T) =>
  uniqueIndex('documentos_devolucion_de_venta_unico')
    .on(t.devolucionDeVentaId)
    .where(sql`${t.estado} = 'vigente' and ${t.devolucionDeVentaId} is not null`);

export const restriccionDeLaRebaja = (t: T) =>
  check(
    'documentos_rebaja_de_devolucion',
    sql`(${t.origen} = 'devolucion_de_venta') = (${t.devolucionDeVentaId} is not null)
      and (${t.origen} = 'devolucion_de_venta') = (${t.tipo} = 'rebaja_interna')
      and (${t.origen} <> 'devolucion_de_venta' or ${t.clase} = 'abono')`,
  );
