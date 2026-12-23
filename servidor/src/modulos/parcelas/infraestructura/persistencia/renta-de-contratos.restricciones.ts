import { sql } from 'drizzle-orm';
import { check, foreignKey, index, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { textoRecortado } from '../../../core/base-datos/restricciones.js';
import { articulos } from '../../../inventarios/infraestructura/persistencia/articulos.tablas.js';
import { unidades } from '../../../inventarios/infraestructura/persistencia/unidades.tablas.js';

type Columnas = Record<
  | 'clase'
  | 'formaDeRenta'
  | 'periodicidad'
  | 'montoPorPeriodo'
  | 'moneda'
  | 'montoIncluyeIva'
  | 'cantidadPorPeriodo'
  | 'unidadDeEspecie'
  | 'porcentajeDeCosecha'
  | 'producto'
  | 'diaDeVencimiento'
  | 'mesesDeRentaAnticipada'
  | 'empresaId'
  | 'articuloId'
  | 'unidadDeEspecieId',
  AnyPgColumn
>;

/** `forma = valor`, pero falso (y no nulo) cuando no hay forma de renta: así el `check` no se salta sin renta. */
const esLaForma = (forma: AnyPgColumn, valor: string) => sql`coalesce(${forma} = ${sql.raw(`'${valor}'`)}, false)`;

/** Las listas y la coherencia con la clase (el comodato es gratuito). */
function reglasDeLaForma(t: Columnas) {
  return [
    check(
      'contratos_forma_de_renta_valida',
      sql`${t.formaDeRenta} is null or ${t.formaDeRenta} in ('dinero', 'especie_cantidad', 'especie_porcentaje')`,
    ),
    check(
      'contratos_periodicidad_valida',
      sql`${t.periodicidad} is null or ${t.periodicidad} in ('mensual', 'bimestral', 'trimestral', 'semestral', 'anual', 'por_cosecha', 'unica')`,
    ),
    check('contratos_comodato_sin_renta', sql`${t.clase} <> 'comodato' or ${t.formaDeRenta} is null`),
    check('contratos_periodicidad_con_renta', sql`(${t.formaDeRenta} is null) = (${t.periodicidad} is null)`),
  ];
}

/** La renta se escribe completa según su forma. */
function reglasDeLosDatos(t: Columnas) {
  return [
    check(
      'contratos_renta_en_dinero_completa',
      sql`${esLaForma(t.formaDeRenta, 'dinero')} = (${t.montoPorPeriodo} is not null) and (${t.montoPorPeriodo} is not null) = (${t.moneda} is not null) and (${t.moneda} is not null) = (${t.montoIncluyeIva} is not null) and (${t.montoPorPeriodo} is null or ${t.montoPorPeriodo} > 0)`,
    ),
    check(
      'contratos_renta_en_cantidad_completa',
      sql`${esLaForma(t.formaDeRenta, 'especie_cantidad')} = (${t.cantidadPorPeriodo} is not null) and (${t.cantidadPorPeriodo} is not null) = (${t.unidadDeEspecie} is not null) and (${t.cantidadPorPeriodo} is null or ${t.cantidadPorPeriodo} > 0) and ${textoRecortado(t.unidadDeEspecie, 30)}`,
    ),
    check(
      'contratos_renta_en_porcentaje_completa',
      sql`${esLaForma(t.formaDeRenta, 'especie_porcentaje')} = (${t.porcentajeDeCosecha} is not null) and (${t.porcentajeDeCosecha} is null or (${t.porcentajeDeCosecha} > 0 and ${t.porcentajeDeCosecha} <= 100))`,
    ),
    check(
      'contratos_producto_de_la_especie',
      sql`coalesce(${t.formaDeRenta} in ('especie_cantidad', 'especie_porcentaje'), false) = (${t.producto} is not null) and ${textoRecortado(t.producto, 80)}`,
    ),
    check(
      'contratos_dia_de_vencimiento_valido',
      sql`${t.diaDeVencimiento} is null or (${t.formaDeRenta} is not null and ${t.diaDeVencimiento} between 1 and 31)`,
    ),
    check('contratos_meses_anticipados_validos', sql`${t.mesesDeRentaAnticipada} >= 0`),
  ];
}

/**
 * El artículo y la unidad de Inventarios (`usaTablasDe`): la llave compuesta impide apuntar a los de otra empresa, y
 * `no action` impide eliminar lo que un contrato usa.
 */
function llavesDeInventarios(t: Columnas) {
  return [
    foreignKey({
      name: 'contratos_articulo_fk',
      columns: [t.articuloId, t.empresaId],
      foreignColumns: [articulos.id, articulos.empresaId],
    }),
    foreignKey({
      name: 'contratos_unidad_de_especie_fk',
      columns: [t.unidadDeEspecieId, t.empresaId],
      foreignColumns: [unidades.id, unidades.empresaId],
    }),
    index('contratos_articulo_idx')
      .on(t.articuloId)
      .where(sql`${t.articuloId} is not null`),
    index('contratos_unidad_de_especie_idx')
      .on(t.unidadDeEspecieId)
      .where(sql`${t.unidadDeEspecieId} is not null`),
  ];
}

function reglasDeInventarios(t: Columnas) {
  return [
    check(
      'contratos_articulo_de_la_especie',
      sql`${t.articuloId} is null or coalesce(${t.formaDeRenta} in ('especie_cantidad', 'especie_porcentaje'), false)`,
    ),
    check(
      'contratos_unidad_de_la_especie',
      sql`${t.unidadDeEspecieId} is null or ${esLaForma(t.formaDeRenta, 'especie_cantidad')}`,
    ),
  ];
}

export const reglasDeRentaDeContrato = (t: Columnas) => [
  ...reglasDeLaForma(t),
  ...reglasDeLosDatos(t),
  ...llavesDeInventarios(t),
  ...reglasDeInventarios(t),
];
