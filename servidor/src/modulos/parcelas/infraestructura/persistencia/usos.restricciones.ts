import { sql } from 'drizzle-orm';
import { check, foreignKey, index, unique, type AnyPgColumn, type ExtraConfigColumn } from 'drizzle-orm/pg-core';
import { contratos } from './contratos.tablas.js';
import { parcelas } from './parcelas.tablas.js';

type Columnas = Record<
  'id' | 'empresaId' | 'parcelaId' | 'uso' | 'detalle' | 'hasta' | 'licenciaInab' | 'contratoId' | 'observaciones',
  AnyPgColumn
> & { desde: ExtraConfigColumn };

/** Las llaves compuestas con la empresa y los índices. La exclusión de traslapes la crea la migración `--custom`. */
export function llavesEIndicesDeUso(t: Columnas) {
  return [
    unique('usos_id_empresa_unico').on(t.id, t.empresaId),
    foreignKey({
      name: 'usos_parcela_fk',
      columns: [t.parcelaId, t.empresaId],
      foreignColumns: [parcelas.id, parcelas.empresaId],
    }),
    foreignKey({
      name: 'usos_contrato_fk',
      columns: [t.contratoId, t.empresaId],
      foreignColumns: [contratos.id, contratos.empresaId],
    }),
    index('usos_parcela_idx').on(t.parcelaId, t.desde.desc()),
    index('usos_contrato_idx')
      .on(t.contratoId)
      .where(sql`${t.contratoId} is not null`),
  ];
}

/** Las reglas de forma; el dominio y Zod las repiten para dar mensajes claros. */
export function reglasDeUso(t: Columnas) {
  return [
    check(
      'usos_uso_valido',
      sql`${t.uso} in ('pastoreo', 'cultivo_anual', 'cultivo_permanente', 'plantacion_forestal', 'bosque', 'conservacion', 'infraestructura', 'cedida_a_terceros', 'sin_uso', 'otro')`,
    ),
    check('usos_detalle_valido', sql`${t.detalle} is null or char_length(trim(${t.detalle})) between 1 and 120`),
    check('usos_otro_con_detalle', sql`${t.uso} <> 'otro' or ${t.detalle} is not null`),
    check('usos_fechas_ordenadas', sql`${t.hasta} is null or ${t.hasta} >= ${t.desde}`),
    check(
      'usos_licencia_valida',
      sql`${t.licenciaInab} is null or char_length(trim(${t.licenciaInab})) between 1 and 60`,
    ),
    check(
      'usos_observaciones_validas',
      sql`${t.observaciones} is null or char_length(trim(${t.observaciones})) between 1 and 300`,
    ),
  ];
}
