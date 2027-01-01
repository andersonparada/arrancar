import {
  boolean,
  date,
  integer,
  numeric,
  smallint,
  text,
  timestamp,
  uuid,
  type AnyPgColumn,
} from 'drizzle-orm/pg-core';
import { politicaPorAlcanceEnLasDos } from '../../../core/base-datos/alcance.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { ALCANCE_DE_BODEGAS } from '../../../inventarios/infraestructura/persistencia/accesos-a-bodegas.tablas.js';
import type { Rinde } from '../../dominio/receta.js';
import type { EstadoDeOrden } from '../../dominio/orden.js';
import { esquemaProduccion } from './esquema.tablas.js';
import { indicesDeOrden, llavesDeOrden, reglasDeOrden } from './ordenes.reglas.js';

const columnas = {
  id: idPrimario(),
  empresaId: uuid()
    .notNull()
    .references(() => empresas.id, { onDelete: 'cascade' }),
  anio: smallint().notNull(),
  numero: integer().notNull(),
  claveDeCaptura: uuid().notNull(),
  huellaDeCaptura: text().notNull(),
  versionId: uuid().notNull(),
  rinde: text().$type<Rinde>().notNull().default('un_producto'),
  fecha: date({ mode: 'string' }).notNull(),
  bodegaDeInsumosId: uuid().notNull(),
  bodegaDeProductoId: uuid().notNull(),
  cantidadPreparada: numeric({ precision: 14, scale: 4 }).notNull(),
  cantidadProducida: numeric({ precision: 14, scale: 4 }),
  cantidadDanada: numeric({ precision: 14, scale: 4 }).notNull().default('0'),
  manoDeObra: numeric({ precision: 14, scale: 2 }).notNull().default('0'),
  gastosIndirectos: numeric({ precision: 14, scale: 2 }).notNull().default('0'),
  costoDeInsumos: numeric({ precision: 14, scale: 2 }),
  costoTotal: numeric({ precision: 14, scale: 2 }),
  costoEsperado: numeric({ precision: 14, scale: 2 }),
  loteId: uuid(),
  venceEl: date({ mode: 'string' }),
  documentoDeSalidaId: uuid(),
  documentoDeEntradaId: uuid(),
  diferenciaConfirmada: boolean().notNull().default(false),
  notaDeDiferencia: text(),
  estado: text().$type<EstadoDeOrden>().notNull().default('terminada'),
  fechaDeAnulacion: date({ mode: 'string' }),
  anuladoEn: timestamp({ withTimezone: true }),
  anuladoPor: uuid(),
  motivoDeAnulacion: text(),
  ...marcasDeTiempo,
  ...autoria,
};

export type ColumnasDeOrden = Record<keyof typeof columnas, AnyPgColumn>;

/** Un lote hecho («Hice un lote»). Solo lo ve y lo escribe quien tiene asignadas sus dos bodegas. */
export const ordenes = esquemaProduccion.table('ordenes', columnas, (t) => [
  ...llavesDeOrden(t),
  ...indicesDeOrden(t),
  ...reglasDeOrden(t),
  politicaPorEmpresa(),
  politicaPorAlcanceEnLasDos(ALCANCE_DE_BODEGAS, 'bodega_de_insumos_id', 'bodega_de_producto_id'),
]);
