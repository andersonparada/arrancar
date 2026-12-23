import { sql } from 'drizzle-orm';
import { boolean, check, foreignKey, index, numeric, text, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { politicaPorAlcanceOSi } from '../../../core/base-datos/alcance.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { retencionesRecibidas } from '../../../libro-de-ventas/infraestructura/persistencia/retenciones-recibidas.tablas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { ALCANCE_DE_CAJAS } from './alcance-de-cajas.js';
import { cajas, type ClaseDeCaja } from './cajas.tablas.js';
import { usuarioActual } from './compartido.js';
import { esquemaCuentasPorCobrar } from './esquema.tablas.js';
import { ventas } from './ventas.tablas.js';

/** En la caja directa cada quien ve las retenciones de sus ventas (§24.8-M): `creado_por` no se puede actualizar. */
const LAS_PROPIAS_EN_LA_DIRECTA = `clase_de_caja = 'directa' and creado_por = ${usuarioActual}`;

/**
 * Retención recibida en una venta formal de contado, mixta o en caja (§24.8-C): el contado no tiene cargo, así que
 * `retenciones_aplicadas` no sirve. Una retención en caja baja el efectivo esperado del turno, por eso lleva su
 * permiso y su reporte. `retencion_recibida_id` apunta a `libro_de_ventas.retenciones_recibidas` con su empresa.
 * Nunca se borra: `vigente` pasa a falso al anular la venta. Con RLS por caja.
 */
export const retencionesDeVenta = esquemaCuentasPorCobrar.table(
  'retenciones_de_venta',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    ventaId: uuid().notNull(),
    cajaId: uuid().notNull(),
    claseDeCaja: text().$type<ClaseDeCaja>().notNull(),
    retencionRecibidaId: uuid().notNull(),
    monto: numeric({ precision: 14, scale: 2 }).notNull(),
    vigente: boolean().notNull().default(true),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    foreignKey({
      name: 'retenciones_de_venta_venta_fk',
      columns: [t.ventaId, t.cajaId, t.empresaId],
      foreignColumns: [ventas.id, ventas.cajaId, ventas.empresaId],
    }),
    foreignKey({
      name: 'retenciones_de_venta_caja_fk',
      columns: [t.cajaId, t.empresaId, t.claseDeCaja],
      foreignColumns: [cajas.id, cajas.empresaId, cajas.clase],
    }),
    foreignKey({
      name: 'retenciones_de_venta_retencion_fk',
      columns: [t.retencionRecibidaId, t.empresaId],
      foreignColumns: [retencionesRecibidas.id, retencionesRecibidas.empresaId],
    }),
    index('retenciones_de_venta_retencion_idx').on(t.retencionRecibidaId, t.empresaId),
    uniqueIndex('retenciones_de_venta_retencion_unica')
      .on(t.retencionRecibidaId)
      .where(sql`${t.vigente}`),
    index('retenciones_de_venta_venta_idx').on(t.ventaId),
    check('retenciones_de_venta_monto_positivo', sql`${t.monto} > 0`),
    politicaPorEmpresa(),
    politicaPorAlcanceOSi(ALCANCE_DE_CAJAS, 'caja_id', LAS_PROPIAS_EN_LA_DIRECTA),
  ],
);
