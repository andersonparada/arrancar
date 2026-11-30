import { sql } from 'drizzle-orm';
import { boolean, check, date, foreignKey, index, numeric, text, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { archivos } from '../../../core/archivos/infraestructura/persistencia/archivos.tablas.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { usuarios } from '../../../core/identidad/infraestructura/persistencia/usuarios.tablas.js';
import { columnasDeAnulacion, largo, lista, restriccionesDeAnulacion } from './compartido.js';
import { esquemaCuentasPorCobrar } from './esquema.tablas.js';

/**
 * Qué usa la empresa de Ventas y cobros (§24.3): caja, crédito, cartera y control de existencias. Una sola fila por
 * empresa, que la crea el disparador `preparar_empresa` (nunca la aplicación: sin `insert` ni `delete`); `update` solo
 * en las cuatro funciones. Sin valores por omisión en la tabla: los fija el disparador. No son variables de
 * configuración porque esas se cambian sin regla, sin candado y sin auditoría (§24.8-K). El crédito exige la cartera.
 */
export const funcionesDeEmpresa = esquemaCuentasPorCobrar.table(
  'funciones_de_empresa',
  {
    empresaId: uuid()
      .primaryKey()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    caja: boolean().notNull(),
    credito: boolean().notNull(),
    cartera: boolean().notNull(),
    controlDeExistencias: boolean().notNull(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    check('funciones_de_empresa_credito_exige_cartera', sql`not ${t.credito} or ${t.cartera}`),
    politicaPorEmpresa(),
  ],
);

export const TIPOS_DE_INVENTARIO_PERIODICO = ['cambio_de_control', 'cierre'] as const;
export type TipoDeInventarioPeriodico = (typeof TIPOS_DE_INVENTARIO_PERIODICO)[number];

/**
 * Conteo valuado de lo que la empresa vende sin llevar kardex (§24.8-D): al apagar el control de existencias con
 * mercadería y al cierre del período. Sin `delete`: se anula con motivo.
 */
export const inventariosPeriodicos = esquemaCuentasPorCobrar.table(
  'inventarios_periodicos',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    fecha: date().notNull(),
    tipo: text().$type<TipoDeInventarioPeriodico>().notNull(),
    valor: numeric({ precision: 14, scale: 2 }).notNull(),
    detalleArchivoId: uuid(),
    contadoPor: uuid()
      .notNull()
      .references(() => usuarios.id),
    autorizadoPor: uuid()
      .notNull()
      .references(() => usuarios.id),
    motivo: text().notNull(),
    estado: text().$type<'vigente' | 'anulada'>().notNull().default('vigente'),
    ...columnasDeAnulacion(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    foreignKey({
      name: 'inventarios_periodicos_detalle_fk',
      columns: [t.detalleArchivoId, t.empresaId],
      foreignColumns: [archivos.id, archivos.empresaId],
    }),
    uniqueIndex('inventarios_periodicos_fecha_tipo_unico')
      .on(t.empresaId, t.fecha, t.tipo)
      .where(sql`${t.estado} = 'vigente'`),
    index('inventarios_periodicos_detalle_idx')
      .on(t.detalleArchivoId)
      .where(sql`${t.detalleArchivoId} is not null`),
    check('inventarios_periodicos_tipo_valido', sql`${t.tipo} in (${lista(TIPOS_DE_INVENTARIO_PERIODICO)})`),
    check('inventarios_periodicos_valor_no_negativo', sql`${t.valor} >= 0`),
    check('inventarios_periodicos_estado_valido', sql`${t.estado} in ('vigente', 'anulada')`),
    largo('inventarios_periodicos_motivo_largo', t.motivo, 500),
    ...restriccionesDeAnulacion('inventarios_periodicos', t),
    politicaPorEmpresa(),
  ],
);
