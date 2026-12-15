import { foreignKey, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { conceptos } from './conceptos.tablas.js';
import { descuentosProgramados } from './descuentos-programados.tablas.js';
import { novedades } from './novedades.tablas.js';
import { recibos } from './recibos.tablas.js';

type Columnas = Record<
  'empresaId' | 'reciboId' | 'localidadId' | 'grupoDePagoId' | 'conceptoId' | 'novedadId' | 'descuentoProgramadoId',
  AnyPgColumn
>;

/**
 * Las llaves de una línea: el recibo (con su localidad y grupo, para copiar el alcance, S4; borra en cascada solo en
 * borrador), el concepto y la novedad que la originó y el descuento programado que la originó (no se eliminan en uso).
 */
export function llavesDeLineaDeRecibo(t: Columnas) {
  return [
    foreignKey({
      name: 'lineas_de_recibo_recibo_fk',
      columns: [t.reciboId, t.localidadId, t.grupoDePagoId, t.empresaId],
      foreignColumns: [recibos.id, recibos.localidadId, recibos.grupoDePagoId, recibos.empresaId],
    }).onDelete('cascade'),
    foreignKey({
      name: 'lineas_de_recibo_concepto_fk',
      columns: [t.conceptoId, t.empresaId],
      foreignColumns: [conceptos.id, conceptos.empresaId],
    }),
    foreignKey({
      name: 'lineas_de_recibo_novedad_fk',
      columns: [t.novedadId, t.empresaId],
      foreignColumns: [novedades.id, novedades.empresaId],
    }),
    foreignKey({
      name: 'lineas_de_recibo_descuento_fk',
      columns: [t.descuentoProgramadoId, t.empresaId],
      foreignColumns: [descuentosProgramados.id, descuentosProgramados.empresaId],
    }),
  ];
}
