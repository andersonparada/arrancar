import {
  boolean,
  char,
  date,
  foreignKey,
  index,
  integer,
  numeric,
  text,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';
import { politicaPorAlcance, politicaPorPadreConAlcance } from '../../../core/base-datos/alcance.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { monedas } from '../../../core/monedas/infraestructura/persistencia/monedas.tablas.js';
import { ALCANCE_DE_LOCALIDADES } from '../../../empresas/infraestructura/persistencia/accesos-a-localidades.tablas.js';
import { lineasDeDocumento } from '../../../libro-de-compras/infraestructura/persistencia/lineas-de-documento.tablas.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import type { EstadoDeRegistro } from '../../dominio/tipos-de-salida.js';
import { llavesDeCompra, reglasDeCompra } from './compras.restricciones.js';
import { esquemaGanaderia } from './esquema.tablas.js';

/**
 * Las compras de ganado (`diseno-ganaderia.md` §5.15): el encabezado de las altas por compra. `precio_total` es el
 * precio pactado con el vendedor, informativo: no es el costo (en GA-2 sale de la línea del libro). Nunca se borra: se
 * anula con su anulación completa. Cada usuario ve las compras de las fincas que ve.
 */
export const compras = esquemaGanaderia.table(
  'compras',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    numero: integer().notNull(),
    anioDeNumero: integer().notNull(),
    fecha: date().notNull(),
    localidadId: uuid().notNull(),
    proveedorId: uuid().references(() => terceros.id),
    proveedor: text().notNull(),
    cabezas: integer().notNull(),
    pesoTotalKg: numeric({ precision: 10, scale: 2 }),
    precioTotal: numeric({ precision: 14, scale: 2 }),
    moneda: char({ length: 3 }).references(() => monedas.codigo),
    precioIncluyeIva: boolean(),
    guiaDeMovilizacion: text(),
    fechaDeLaGuia: date(),
    estado: text().$type<EstadoDeRegistro>().default('vigente').notNull(),
    anuladoEn: timestamp({ withTimezone: true }),
    anuladoPor: uuid(),
    motivoDeAnulacion: text(),
    observaciones: text(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    ...llavesDeCompra(t),
    ...reglasDeCompra(t),
    unique('compras_numero_unico').on(t.empresaId, t.anioDeNumero, t.numero),
    unique('compras_id_empresa_unico').on(t.id, t.empresaId),
    index('compras_fecha_idx').on(t.empresaId, t.fecha.desc()),
    politicaPorEmpresa(),
    politicaPorAlcance(ALCANCE_DE_LOCALIDADES, 'localidad_id'),
  ],
);

/**
 * Las líneas del Libro de compras que alimentan una compra (GP-8). Una línea alimenta una sola compra; una compra
 * puede tener la del ganado y la del flete. Al anular la compra se borran, y el documento del libro queda libre.
 */
export const lineasDeCompras = esquemaGanaderia.table(
  'lineas_de_compras',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    compraId: uuid().notNull(),
    lineaDeDocumentoId: uuid().notNull(),
    documentoDeCompraId: uuid().notNull(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    foreignKey({
      name: 'lineas_de_compras_compra_fk',
      columns: [t.compraId, t.empresaId],
      foreignColumns: [compras.id, compras.empresaId],
    }).onDelete('cascade'),
    foreignKey({
      name: 'lineas_de_compras_linea_fk',
      columns: [t.lineaDeDocumentoId, t.documentoDeCompraId, t.empresaId],
      foreignColumns: [lineasDeDocumento.id, lineasDeDocumento.documentoId, lineasDeDocumento.empresaId],
    }),
    unique('lineas_de_compras_linea_unica').on(t.empresaId, t.lineaDeDocumentoId),
    index('lineas_de_compras_documento_idx').on(t.documentoDeCompraId),
    index('lineas_de_compras_compra_idx').on(t.compraId),
    politicaPorEmpresa(),
    politicaPorPadreConAlcance({ padre: 'ganaderia.compras', hija: 'lineas_de_compras', columna: 'compra_id' }),
  ],
);
