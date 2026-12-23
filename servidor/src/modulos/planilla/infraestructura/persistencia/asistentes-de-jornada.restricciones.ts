import { sql } from 'drizzle-orm';
import { check, foreignKey, index, unique, uniqueIndex, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { enSql } from '../../../core/base-datos/restricciones.js';
import { FORMAS_DE_PAGO_DEL_ASISTENTE } from '../../dominio/cuadrillas/datos-de-jornada.js';
import { jornadasDeCuadrilla } from './jornadas-de-cuadrilla.tablas.js';
import { trabajadores } from './trabajadores.tablas.js';

type Columnas = Record<
  | 'id'
  | 'empresaId'
  | 'jornadaId'
  | 'localidadId'
  | 'grupoDePagoId'
  | 'trabajadorId'
  | 'jornales'
  | 'unidades'
  | 'sePagaPor'
  | 'vigente',
  AnyPgColumn
>;

function llavesDeAsistente(t: Columnas) {
  return [
    foreignKey({
      name: 'asistentes_de_jornada_jornada_fk',
      columns: [t.jornadaId, t.localidadId, t.grupoDePagoId, t.empresaId],
      foreignColumns: [
        jornadasDeCuadrilla.id,
        jornadasDeCuadrilla.localidadId,
        jornadasDeCuadrilla.grupoDePagoId,
        jornadasDeCuadrilla.empresaId,
      ],
    }),
    foreignKey({
      name: 'asistentes_de_jornada_trabajador_fk',
      columns: [t.trabajadorId, t.empresaId],
      foreignColumns: [trabajadores.id, trabajadores.empresaId],
    }),
  ];
}

export function reglasDeAsistente(t: Columnas) {
  return [
    unique('asistentes_de_jornada_origen_unico').on(t.id, t.jornadaId, t.trabajadorId, t.empresaId),
    uniqueIndex('asistentes_de_jornada_persona_unica')
      .on(t.jornadaId, t.trabajadorId)
      .where(sql`${t.vigente}`),
    ...llavesDeAsistente(t),
    index('asistentes_de_jornada_jornada_idx').on(t.jornadaId),
    index('asistentes_de_jornada_trabajador_idx').on(t.trabajadorId),
    check(
      'asistentes_de_jornada_cantidades_validas',
      sql`${t.jornales} in (0.5, 1) and (${t.unidades} is null or ${t.unidades} > 0)`,
    ),
    check(
      'asistentes_de_jornada_pago_valido',
      sql`${t.sePagaPor} in (${enSql(FORMAS_DE_PAGO_DEL_ASISTENTE)}) and (${t.sePagaPor} in ('dia', 'sueldo') or ${t.unidades} is not null)`,
    ),
  ];
}
