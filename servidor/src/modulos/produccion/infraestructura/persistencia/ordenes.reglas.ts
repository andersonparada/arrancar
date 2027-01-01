import { sql } from 'drizzle-orm';
import { check, foreignKey, index, unique } from 'drizzle-orm/pg-core';
import {
  fechaDeAnulacionPosterior,
  restriccionesDeAnulacion,
  textoRecortado,
} from '../../../core/base-datos/restricciones.js';
import { bodegas } from '../../../inventarios/infraestructura/persistencia/bodegas.tablas.js';
import { documentos } from '../../../inventarios/infraestructura/persistencia/documentos.tablas.js';
import { lotes } from '../../../inventarios/infraestructura/persistencia/lotes.tablas.js';
import type { ColumnasDeOrden } from './ordenes.tablas.js';
import { versiones } from './versiones.tablas.js';

const llavesDeInventarios = (t: ColumnasDeOrden) => [
  foreignKey({
    name: 'ordenes_bodega_de_insumos_fk',
    columns: [t.bodegaDeInsumosId, t.empresaId],
    foreignColumns: [bodegas.id, bodegas.empresaId],
  }),
  foreignKey({
    name: 'ordenes_bodega_de_producto_fk',
    columns: [t.bodegaDeProductoId, t.empresaId],
    foreignColumns: [bodegas.id, bodegas.empresaId],
  }),
  foreignKey({
    name: 'ordenes_lote_fk',
    columns: [t.loteId, t.empresaId],
    foreignColumns: [lotes.id, lotes.empresaId],
  }),
];

const llavesDeDocumentos = (t: ColumnasDeOrden) => [
  foreignKey({
    name: 'ordenes_salida_fk',
    columns: [t.documentoDeSalidaId, t.empresaId],
    foreignColumns: [documentos.id, documentos.empresaId],
  }),
  foreignKey({
    name: 'ordenes_entrada_fk',
    columns: [t.documentoDeEntradaId, t.empresaId],
    foreignColumns: [documentos.id, documentos.empresaId],
  }),
];

export const llavesDeOrden = (t: ColumnasDeOrden) => [
  // Sin cascada: una receta con lotes no se puede eliminar.
  foreignKey({
    name: 'ordenes_version_fk',
    columns: [t.versionId, t.empresaId],
    foreignColumns: [versiones.id, versiones.empresaId],
  }),
  ...llavesDeInventarios(t),
  ...llavesDeDocumentos(t),
];

export const indicesDeOrden = (t: ColumnasDeOrden) => [
  unique('ordenes_id_empresa_unico').on(t.id, t.empresaId),
  unique('ordenes_numero_unico').on(t.empresaId, t.anio, t.numero),
  unique('ordenes_clave_unica').on(t.empresaId, t.claveDeCaptura),
  unique('ordenes_salida_unica').on(t.documentoDeSalidaId),
  unique('ordenes_entrada_unica').on(t.documentoDeEntradaId),
  index('ordenes_fecha_idx').on(t.empresaId, t.fecha, t.estado),
  index('ordenes_version_idx').on(t.versionId),
  index('ordenes_bodega_de_insumos_idx').on(t.bodegaDeInsumosId),
  index('ordenes_bodega_de_producto_idx').on(t.bodegaDeProductoId),
];

/** Si se perdió todo, no hay entrada y nada va al costo. */
const nadaAlCosto = (t: ColumnasDeOrden) => sql`${t.documentoDeSalidaId} is null and ${t.documentoDeEntradaId} is null
  and ${t.loteId} is null and ${t.manoDeObra} = 0 and ${t.gastosIndirectos} = 0 and ${t.costoTotal} = 0`;

const deUnProducto = (t: ColumnasDeOrden) => sql`${t.cantidadProducida} is not null
  and case when ${t.cantidadProducida} + ${t.cantidadDanada} > 0
    then ${t.documentoDeSalidaId} is not null and ${t.documentoDeEntradaId} is not null
    else ${nadaAlCosto(t)}
  end`;

/** Con varios productos, lo de cada uno (cantidad, lote y vencimiento) va en `productos_de_orden`. */
const deVarios = (t: ColumnasDeOrden) => sql`${t.cantidadProducida} is null and ${t.cantidadDanada} = 0
  and ${t.loteId} is null and ${t.venceEl} is null
  and ((${t.documentoDeSalidaId} is not null and ${t.documentoDeEntradaId} is not null) or (${nadaAlCosto(t)}))`;

/** Una orden terminada en la que salió algo tiene costo y entrada. */
const terminadaCompleta = (t: ColumnasDeOrden) => sql`${t.estado} = 'abierta' or (
  ${t.costoDeInsumos} is not null and ${t.costoTotal} is not null
  and case when ${t.rinde} = 'un_producto' then ${deUnProducto(t)} else ${deVarios(t)} end
)`;

export const reglasDeOrden = (t: ColumnasDeOrden) => [
  check('ordenes_estado_valido', sql`${t.estado} in ('abierta', 'terminada', 'anulada')`),
  check('ordenes_rinde_valido', sql`${t.rinde} in ('un_producto', 'varios')`),
  check('ordenes_numero_valido', sql`${t.numero} > 0`),
  check(
    'ordenes_cantidades_validas',
    sql`${t.cantidadPreparada} > 0 and ${t.cantidadProducida} >= 0 and ${t.cantidadDanada} >= 0`,
  ),
  check('ordenes_gastos_validos', sql`${t.manoDeObra} >= 0 and ${t.gastosIndirectos} >= 0 and ${t.costoTotal} >= 0`),
  check('ordenes_terminada_completa', terminadaCompleta(t)),
  check('ordenes_nota_valida', textoRecortado(t.notaDeDiferencia, 300)),
  ...restriccionesDeAnulacion('ordenes', t, 'anulada'),
  fechaDeAnulacionPosterior('ordenes', t),
];
