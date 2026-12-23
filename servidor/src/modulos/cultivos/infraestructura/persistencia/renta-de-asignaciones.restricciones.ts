import { sql } from 'drizzle-orm';
import { check, foreignKey, index, uniqueIndex, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { textoRecortado } from '../../../core/base-datos/restricciones.js';
import { articulos } from '../../../inventarios/infraestructura/persistencia/articulos.tablas.js';
import { unidades } from '../../../inventarios/infraestructura/persistencia/unidades.tablas.js';
import { contratos } from '../../../parcelas/infraestructura/persistencia/contratos.tablas.js';

type ColumnasDeRenta = Record<
  | 'origen'
  | 'estado'
  | 'empresaId'
  | 'localidadId'
  | 'cicloId'
  | 'contratoId'
  | 'mes'
  | 'cantidad'
  | 'articuloId'
  | 'valorUnitario'
  | 'formaDeRenta'
  | 'periodicidad'
  | 'porcentajeDeCosecha'
  | 'unidad'
  | 'unidadId'
  | 'unaVezPorCiclo',
  AnyPgColumn
>;

/** Las llaves: el contrato es de Parcelas y el artículo y la unidad de Inventarios (`usaTablasDe`, `no action`). */
const llavesDeRenta = (t: ColumnasDeRenta) => [
  foreignKey({
    name: 'asignaciones_contrato_fk',
    columns: [t.contratoId, t.empresaId, t.localidadId],
    foreignColumns: [contratos.id, contratos.empresaId, contratos.localidadId],
  }),
  foreignKey({
    name: 'asignaciones_articulo_fk',
    columns: [t.articuloId, t.empresaId],
    foreignColumns: [articulos.id, articulos.empresaId],
  }),
  foreignKey({
    name: 'asignaciones_unidad_fk',
    columns: [t.unidadId, t.empresaId],
    foreignColumns: [unidades.id, unidades.empresaId],
  }),
];

/** Una renta lleva sus datos y, si está vigente, lo pactado; lo demás no lleva nada. `coalesce`: un nulo no pasa. */
const datosDeRenta = (t: ColumnasDeRenta) =>
  check(
    'asignaciones_datos_de_renta',
    sql`coalesce(${t.origen} = 'renta_en_especie' and ${t.contratoId} is not null and ${t.mes} is not null
        and extract(day from ${t.mes}) = 1 and ${t.cantidad} > 0 and ${t.articuloId} is not null and ${t.valorUnitario} > 0
        and (${t.estado} = 'anulada' or (${t.formaDeRenta} is not null and ${t.periodicidad} is not null and ${t.unidad} is not null)), false)
      or (${t.origen} <> 'renta_en_especie' and ${t.contratoId} is null and ${t.mes} is null and ${t.cantidad} is null
        and ${t.articuloId} is null and ${t.valorUnitario} is null and ${t.formaDeRenta} is null
        and ${t.periodicidad} is null and ${t.unidad} is null and ${t.unidadId} is null)`,
  );

/** Las reglas sobre lo pactado que la renta copia del contrato. */
const reglasDelPacto = (t: ColumnasDeRenta) => [
  check(
    'asignaciones_forma_de_renta_valida',
    sql`${t.formaDeRenta} is null or ${t.formaDeRenta} in ('especie_cantidad', 'especie_porcentaje')`,
  ),
  check(
    'asignaciones_periodicidad_valida',
    sql`${t.periodicidad} is null or ${t.periodicidad} in ('mensual', 'bimestral', 'trimestral', 'semestral', 'anual', 'por_cosecha', 'unica')`,
  ),
  check(
    'asignaciones_porcentaje_de_la_renta',
    sql`coalesce(${t.formaDeRenta} = 'especie_porcentaje', false) = (${t.porcentajeDeCosecha} is not null)
        and (${t.porcentajeDeCosecha} is null or (${t.porcentajeDeCosecha} > 0 and ${t.porcentajeDeCosecha} <= 100))`,
  ),
  check('asignaciones_unidad_valida', textoRecortado(t.unidad, 40)),
  check(
    'asignaciones_ciclo_de_la_renta',
    sql`${t.estado} = 'anulada' or ${t.cicloId} is not null
        or not coalesce(${t.formaDeRenta} = 'especie_porcentaje' or ${t.periodicidad} = 'por_cosecha', false)`,
  ),
  check(
    'asignaciones_una_vez_por_ciclo_valida',
    sql`not ${t.unaVezPorCiclo} or (${t.cicloId} is not null and coalesce(${t.formaDeRenta} = 'especie_porcentaje', false))`,
  ),
];

const indicesDeRenta = (t: ColumnasDeRenta) => [
  uniqueIndex('asignaciones_renta_unica')
    .on(t.contratoId, t.mes, sql`coalesce(${t.cicloId}, ${t.localidadId})`)
    .where(sql`${t.estado} = 'vigente' and ${t.origen} = 'renta_en_especie'`),
  uniqueIndex('asignaciones_una_vez_por_ciclo')
    .on(t.contratoId, t.cicloId)
    .where(sql`${t.estado} = 'vigente' and ${t.unaVezPorCiclo}`),
  // Para lo devengado de un contrato y para su llave al eliminarlo (cuenta también las anuladas).
  index('asignaciones_contrato_idx')
    .on(t.contratoId, t.mes)
    .where(sql`${t.contratoId} is not null`),
  index('asignaciones_articulo_idx')
    .on(t.articuloId)
    .where(sql`${t.articuloId} is not null`),
  index('asignaciones_unidad_idx')
    .on(t.unidadId)
    .where(sql`${t.unidadId} is not null`),
];

/**
 * Llaves, reglas e índices de la renta en especie de `cultivos.asignaciones` (`diseno-cultivos.md` §5.11 y CU-5de): la
 * llave compuesta con la localidad obliga a que el destino sea de la misma localidad del contrato.
 */
export const restriccionesDeRentaEnEspecie = (t: ColumnasDeRenta) => [
  ...llavesDeRenta(t),
  datosDeRenta(t),
  ...reglasDelPacto(t),
  ...indicesDeRenta(t),
];
