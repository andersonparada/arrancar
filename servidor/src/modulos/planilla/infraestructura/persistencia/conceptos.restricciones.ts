import { sql } from 'drizzle-orm';
import { check, index, unique, uniqueIndex, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { nombreNormalizado } from '../../../core/base-datos/nombre-normalizado.js';
import { BASES_DE_PORCENTAJE, FORMAS_DE_CALCULO } from '../../dominio/datos-de-concepto.js';
import { NATURALEZAS, type TipoDeConcepto } from '../../dominio/naturalezas.js';

type Columnas = Record<
  | 'id'
  | 'empresaId'
  | 'codigo'
  | 'nombre'
  | 'nombreEnRecibo'
  | 'tipo'
  | 'naturaleza'
  | 'claveDeSistema'
  | 'formaDeCalculo'
  | 'referenciaDeProductividad'
  | 'valor'
  | 'baseDePorcentaje'
  | 'unidad'
  | 'formula'
  | 'formulaTexto'
  | 'afectacionesAjustadas'
  | 'motivoDeAjuste'
  | 'ordenEnRecibo',
  AnyPgColumn
>;

const TIPOS: readonly TipoDeConcepto[] = ['ingreso', 'descuento', 'aporte_patronal', 'provision'];

const lista = (valores: readonly string[]) => sql.raw(valores.map((valor) => `'${valor}'`).join(', '));

const naturalezasDe = (tipo: TipoDeConcepto) =>
  Object.entries(NATURALEZAS)
    .filter(([, definicion]) => definicion.tipo === tipo)
    .map(([naturaleza]) => naturaleza);

const largo = (columna: AnyPgColumn, minimo: number, maximo: number) =>
  sql`${columna} is null or char_length(${columna}) between ${sql.raw(String(minimo))} and ${sql.raw(String(maximo))}`;

/** Únicos (el código y el nombre en la empresa, una clave de sistema por empresa) y el destino de las llaves a conceptos. */
export function unicosDeConcepto(t: Columnas) {
  return [
    unique('conceptos_de_planilla_codigo_unico').on(t.empresaId, t.codigo),
    uniqueIndex('conceptos_de_planilla_nombre_unico').on(t.empresaId, nombreNormalizado(t.nombre)),
    uniqueIndex('conceptos_de_planilla_clave_unica')
      .on(t.empresaId, t.claveDeSistema)
      .where(sql`${t.claveDeSistema} is not null`),
    unique('conceptos_de_planilla_id_empresa_unico').on(t.id, t.empresaId),
    index('conceptos_de_planilla_orden_idx').on(t.empresaId, t.ordenEnRecibo),
  ];
}

/** Las reglas de forma; el dominio y Zod las repiten para dar mensajes claros. */
export function reglasDeConcepto(t: Columnas) {
  const coherenciaTipoNaturaleza = TIPOS.map(
    (tipo) => sql`(${t.tipo} = ${sql.raw(`'${tipo}'`)} and ${t.naturaleza} in (${lista(naturalezasDe(tipo))}))`,
  );
  return [
    check('conceptos_de_planilla_codigo_valido', sql`${t.codigo} ~ '^[A-Z0-9_]{1,16}$'`),
    check('conceptos_de_planilla_nombre_valido', sql`char_length(trim(${t.nombre})) between 1 and 80`),
    check('conceptos_de_planilla_nombre_en_recibo_valido', largo(t.nombreEnRecibo, 1, 40)),
    check('conceptos_de_planilla_tipo_y_naturaleza', sql.join(coherenciaTipoNaturaleza, sql` or `)),
    check('conceptos_de_planilla_forma_valida', sql`${t.formaDeCalculo} in (${lista(FORMAS_DE_CALCULO)})`),
    check(
      'conceptos_de_planilla_sistema_con_clave',
      sql`${t.formaDeCalculo} <> 'sistema' or ${t.claveDeSistema} is not null`,
    ),
    ...reglasDeLosDetalles(t),
    ...reglasDelAjuste(t),
  ];
}

function reglasDeLosDetalles(t: Columnas) {
  return [
    check(
      'conceptos_de_planilla_referencia_de_productividad',
      sql`(${t.naturaleza} = 'bonificacion_productividad_documentada') = (${t.referenciaDeProductividad} is not null)`,
    ),
    check('conceptos_de_planilla_referencia_valida', largo(t.referenciaDeProductividad, 10, 300)),
    check('conceptos_de_planilla_valor_valido', sql`${t.valor} is null or ${t.valor} >= 0`),
    check(
      'conceptos_de_planilla_base_de_porcentaje',
      sql`(${t.formaDeCalculo} = 'porcentaje') = (${t.baseDePorcentaje} is not null) and (${t.baseDePorcentaje} is null or ${t.baseDePorcentaje} in (${lista(BASES_DE_PORCENTAJE)}))`,
    ),
    check('conceptos_de_planilla_unidad', sql`(${t.formaDeCalculo} = 'por_unidad') = (${t.unidad} is not null)`),
    check('conceptos_de_planilla_unidad_valida', largo(t.unidad, 1, 30)),
    check(
      'conceptos_de_planilla_formula',
      sql`(${t.formaDeCalculo} = 'formula') = (${t.formula} is not null) and (${t.formula} is null) = (${t.formulaTexto} is null)`,
    ),
    check('conceptos_de_planilla_formula_texto_valido', largo(t.formulaTexto, 1, 300)),
    check('conceptos_de_planilla_orden_valido', sql`${t.ordenEnRecibo} between 0 and 32000`),
  ];
}

function reglasDelAjuste(t: Columnas) {
  return [
    check('conceptos_de_planilla_motivo_valido', largo(t.motivoDeAjuste, 10, 300)),
    check(
      'conceptos_de_planilla_ajuste_con_motivo',
      sql`${t.afectacionesAjustadas} = (${t.motivoDeAjuste} is not null)`,
    ),
    check(
      'conceptos_de_planilla_sistema_sin_ajuste',
      sql`not (${t.afectacionesAjustadas} and ${t.claveDeSistema} is not null)`,
    ),
  ];
}
