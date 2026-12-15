import { sql } from 'drizzle-orm';
import { boolean, check, foreignKey, index, numeric, text, unique, uuid, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { politicaPorAlcance } from '../../../core/base-datos/alcance.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { textoRecortado } from '../../../core/base-datos/restricciones.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { ALCANCE_DE_LOCALIDADES } from '../../../empresas/infraestructura/persistencia/accesos-a-localidades.tablas.js';
import { ALCANCE_DE_BODEGAS } from '../../../inventarios/infraestructura/persistencia/accesos-a-bodegas.tablas.js';
import { articulos } from '../../../inventarios/infraestructura/persistencia/articulos.tablas.js';
import { lotes } from '../../../inventarios/infraestructura/persistencia/lotes.tablas.js';
import { movimientos } from '../../../inventarios/infraestructura/persistencia/movimientos.tablas.js';
import type { MetodoDeMedicion } from '../../dominio/datos-de-cosecha.js';
import type { PapelDeProducto } from '../../dominio/productos-de-cultivo.js';
import { cosechas } from './cosechas.tablas.js';
import { esquemaCultivos } from './esquema.tablas.js';

const columnas = {
  id: idPrimario(),
  empresaId: uuid()
    .notNull()
    .references(() => empresas.id, { onDelete: 'cascade' }),
  cosechaId: uuid().notNull(),
  localidadId: uuid().notNull(),
  bodegaId: uuid().notNull(),
  articuloId: uuid().notNull(),
  papel: text().$type<PapelDeProducto>().notNull(),
  precioDeReferencia: numeric({ precision: 15, scale: 6 }),
  costosDeVentaEstimados: numeric({ precision: 5, scale: 2 }),
  cuentaEnProduccion: boolean().notNull().default(false),
  loteId: uuid(),
  cantidad: numeric({ precision: 14, scale: 4 }).notNull(),
  calidad: text(),
  costoUnitarioProvisional: numeric({ precision: 15, scale: 6 }).notNull(),
  costo: numeric({ precision: 14, scale: 2 }).notNull(),
  movimientoId: uuid().notNull(),
  metodoDeMedicion: text().$type<MetodoDeMedicion>().notNull().default('bascula'),
  volumenM3: numeric({ precision: 12, scale: 3 }),
  densidadTM3: numeric({ precision: 6, scale: 3 }),
  mermaNormalPct: numeric({ precision: 5, scale: 2 }),
  cantidadBruta: numeric({ precision: 14, scale: 4 }),
  humedadPct: numeric({ precision: 5, scale: 2 }),
  boletaDeBascula: text(),
  ...marcasDeTiempo,
  ...autoria,
};

type Columnas = Record<keyof typeof columnas, AnyPgColumn>;

const llaves = (t: Columnas) => [
  foreignKey({
    name: 'renglones_de_cosecha_cosecha_fk',
    columns: [t.cosechaId, t.empresaId, t.localidadId, t.bodegaId],
    foreignColumns: [cosechas.id, cosechas.empresaId, cosechas.localidadId, cosechas.bodegaId],
  }),
  foreignKey({
    name: 'renglones_de_cosecha_articulo_fk',
    columns: [t.articuloId, t.empresaId],
    foreignColumns: [articulos.id, articulos.empresaId],
  }),
  foreignKey({
    name: 'renglones_de_cosecha_lote_fk',
    columns: [t.loteId, t.empresaId],
    foreignColumns: [lotes.id, lotes.empresaId],
  }),
  foreignKey({
    name: 'renglones_de_cosecha_movimiento_fk',
    columns: [t.movimientoId, t.empresaId],
    foreignColumns: [movimientos.id, movimientos.empresaId],
  }),
];

const reglasDeLoMedido = (t: Columnas) => [
  check(
    'renglones_de_cosecha_metodo_valido',
    sql`${t.metodoDeMedicion} in ('bascula', 'volumen', 'conteo', 'estimado')`,
  ),
  check(
    'renglones_de_cosecha_volumen_completo',
    sql`(${t.metodoDeMedicion} = 'volumen') = (${t.volumenM3} is not null and ${t.densidadTM3} is not null) and (${t.volumenM3} is null) = (${t.densidadTM3} is null) and (${t.volumenM3} is null or ${t.volumenM3} > 0) and (${t.densidadTM3} is null or ${t.densidadTM3} between 0.1 and 2)`,
  ),
  check('renglones_de_cosecha_merma_valida', sql`${t.mermaNormalPct} is null or ${t.mermaNormalPct} between 0 and 90`),
  check('renglones_de_cosecha_bruta_valida', sql`${t.cantidadBruta} is null or ${t.cantidadBruta} >= ${t.cantidad}`),
  check('renglones_de_cosecha_humedad_valida', sql`${t.humedadPct} is null or ${t.humedadPct} between 0 and 100`),
  check('renglones_de_cosecha_boleta_valida', textoRecortado(t.boletaDeBascula, 40)),
];

const reglas = (t: Columnas) => [
  check('renglones_de_cosecha_papel_valido', sql`${t.papel} in ('principal', 'coproducto', 'subproducto')`),
  check('renglones_de_cosecha_cantidad_valida', sql`${t.cantidad} > 0`),
  check('renglones_de_cosecha_costo_valido', sql`${t.costo} >= 0 and ${t.costoUnitarioProvisional} >= 0`),
  check('renglones_de_cosecha_precio_valido', sql`${t.precioDeReferencia} is null or ${t.precioDeReferencia} > 0`),
  check('renglones_de_cosecha_calidad_valida', textoRecortado(t.calidad, 40)),
  ...reglasDeLoMedido(t),
];

/**
 * Los productos de una cosecha, uno por movimiento de entrada de Inventarios (`diseno-cultivos.md` §5.13). Copian el
 * papel, el precio de referencia y los costos de venta del producto en la fecha, y la localidad y la bodega del padre
 * con su llave compuesta: el alcance no depende de unir la cosecha (S-5, S-6). Solo se agregan.
 */
export const renglonesDeCosecha = esquemaCultivos.table('renglones_de_cosecha', columnas, (t) => [
  ...llaves(t),
  ...reglas(t),
  unique('renglones_de_cosecha_movimiento_unico').on(t.movimientoId),
  index('renglones_de_cosecha_cosecha_idx').on(t.cosechaId),
  index('renglones_de_cosecha_articulo_lote_idx').on(t.articuloId, t.loteId),
  politicaPorEmpresa(),
  politicaPorAlcance(ALCANCE_DE_LOCALIDADES, 'localidad_id'),
  politicaPorAlcance(ALCANCE_DE_BODEGAS, 'bodega_id'),
]);
