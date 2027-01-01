import { sql } from 'drizzle-orm';
import { check, foreignKey, text, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { archivos } from '../../../core/archivos/infraestructura/persistencia/archivos.tablas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { usuarios } from '../../../core/identidad/infraestructura/persistencia/usuarios.tablas.js';
import { autorizacionesDeCaja } from './autorizaciones-de-caja.tablas.js';
import { certificacionesFel } from './certificaciones-fel.tablas.js';
import { esquemaCuentasPorCobrar } from './esquema.tablas.js';
import { ventas } from './ventas.tablas.js';

/**
 * La venta cuya factura rechazó la SAT y que se cerró con motivo (FEL-C18A): queda para siempre sin factura válida y su
 * IVA sigue declarado. Solo se agrega.
 */
export const cierresSinFactura = esquemaCuentasPorCobrar.table(
  'cierres_sin_factura',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    ventaId: uuid().notNull(),
    /** La certificación rechazada que se queda sin sustituir. */
    certificacionId: uuid().notNull(),
    motivo: text().notNull(),
    /** La constancia (PDF o foto) con que se sostiene el cierre. */
    constanciaArchivoId: uuid().notNull(),
    autorizadaPor: uuid()
      .notNull()
      .references(() => usuarios.id),
    autorizacionId: uuid().notNull(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    foreignKey({
      name: 'cierres_sin_factura_venta_fk',
      columns: [t.ventaId, t.empresaId],
      foreignColumns: [ventas.id, ventas.empresaId],
    }).onDelete('cascade'),
    foreignKey({
      name: 'cierres_sin_factura_certificacion_fk',
      columns: [t.certificacionId, t.empresaId],
      foreignColumns: [certificacionesFel.id, certificacionesFel.empresaId],
    }),
    foreignKey({
      name: 'cierres_sin_factura_constancia_fk',
      columns: [t.constanciaArchivoId, t.empresaId],
      foreignColumns: [archivos.id, archivos.empresaId],
    }),
    foreignKey({
      name: 'cierres_sin_factura_autorizacion_fk',
      columns: [t.autorizacionId, t.empresaId],
      foreignColumns: [autorizacionesDeCaja.id, autorizacionesDeCaja.empresaId],
    }),
    uniqueIndex('cierres_sin_factura_venta_unica').on(t.ventaId),
    check('cierres_sin_factura_motivo_valido', sql`length(trim(${t.motivo})) between 1 and 300`),
    politicaPorEmpresa(),
  ],
);
