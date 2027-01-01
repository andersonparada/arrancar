import { sql } from 'drizzle-orm';
import { check, date, foreignKey, index, numeric, text, unique, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { pagosDeDocumentos as pagosDeCompras } from '../../../libro-de-compras/infraestructura/persistencia/pagos-de-documentos.tablas.js';
import type { EstadoDeSalida } from '../../dominio/salidas/tipos-de-salida.js';
import { columnasDeAnulacion, largo, restriccionesDeAnulacion } from './compartido.js';
import { esquemaCuentasPorCobrar } from './esquema.tablas.js';

/**
 * Lo que un proveedor devolvió en efectivo de una compra ya pagada y vuelve al dinero guardado (LC-DP-9). Las crea y las
 * anula el Libro de compras por el mediador; nunca se borran.
 */
export const entradasDeValores = esquemaCuentasPorCobrar.table(
  'entradas_de_valores',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    fecha: date().notNull(),
    efectivo: numeric({ precision: 14, scale: 2 }).notNull(),
    pagoDeCompraId: uuid().notNull(),
    motivo: text().notNull(),
    estado: text().$type<EstadoDeSalida>().notNull().default('vigente'),
    fechaDeAnulacion: date(),
    ...columnasDeAnulacion(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    unique('entradas_de_valores_id_empresa_unico').on(t.id, t.empresaId),
    foreignKey({
      name: 'entradas_de_valores_pago_de_compra_fk',
      columns: [t.pagoDeCompraId, t.empresaId],
      foreignColumns: [pagosDeCompras.id, pagosDeCompras.empresaId],
    }),
    uniqueIndex('entradas_de_valores_pago_de_compra_unico')
      .on(t.pagoDeCompraId)
      .where(sql`${t.estado} = 'vigente'`),
    index('entradas_de_valores_fecha_idx').on(t.empresaId, t.fecha),
    check('entradas_de_valores_efectivo_positivo', sql`${t.efectivo} > 0`),
    check('entradas_de_valores_estado_valido', sql`${t.estado} in ('vigente', 'anulado')`),
    check(
      'entradas_de_valores_fecha_de_anulacion_coherente',
      sql`(${t.estado} = 'anulado') = (${t.fechaDeAnulacion} is not null)
        and (${t.fechaDeAnulacion} is null or ${t.fechaDeAnulacion} >= ${t.fecha})`,
    ),
    largo('entradas_de_valores_motivo_largo', t.motivo, 300),
    ...restriccionesDeAnulacion('entradas_de_valores', t, 'anulado'),
    politicaPorEmpresa(),
  ],
);
