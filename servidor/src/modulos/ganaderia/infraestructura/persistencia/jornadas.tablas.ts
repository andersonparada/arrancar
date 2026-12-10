import { sql } from 'drizzle-orm';
import { boolean, check, date, foreignKey, index, text, unique, uuid } from 'drizzle-orm/pg-core';
import { politicaPorAlcance } from '../../../core/base-datos/alcance.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { enSql, textoRecortado } from '../../../core/base-datos/restricciones.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { ALCANCE_DE_LOCALIDADES } from '../../../empresas/infraestructura/persistencia/accesos-a-localidades.tablas.js';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import { ACTIVIDADES_DE_JORNADA, type ActividadDeJornada } from '../../dominio/jornada.js';
import { esquemaGanaderia } from './esquema.tablas.js';
import { lotes } from './lotes.tablas.js';

/**
 * Una jornada agrupa los eventos que se capturan en serie (manga, vacunación, palpación) para revisarlos o
 * eliminarlos juntos. Cada evento (pesaje, aplicación…) le pone su llave en el paso que lo crea.
 */
export const jornadas = esquemaGanaderia.table(
  'jornadas',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    fecha: date().notNull(),
    localidadId: uuid().notNull(),
    loteId: uuid(),
    actividad: text().$type<ActividadDeJornada>().notNull(),
    responsable: text().notNull(),
    observaciones: text(),
    cerrada: boolean().default(false).notNull(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    foreignKey({
      name: 'jornadas_localidad_fk',
      columns: [t.localidadId, t.empresaId],
      foreignColumns: [localidades.id, localidades.empresaId],
    }),
    foreignKey({
      name: 'jornadas_lote_fk',
      columns: [t.loteId, t.empresaId],
      foreignColumns: [lotes.id, lotes.empresaId],
    }),
    unique('jornadas_id_empresa_unico').on(t.id, t.empresaId),
    index('jornadas_fecha_idx').on(t.empresaId, t.localidadId, t.fecha.desc()),
    check('jornadas_actividad_valida', sql`${t.actividad} in (${enSql(ACTIVIDADES_DE_JORNADA)})`),
    check(
      'jornadas_responsable_largo',
      sql`char_length(${t.responsable}) between 1 and 120 and ${t.responsable} = btrim(${t.responsable})`,
    ),
    check('jornadas_observaciones_largo', textoRecortado(t.observaciones, 500)),
    politicaPorEmpresa(),
    politicaPorAlcance(ALCANCE_DE_LOCALIDADES, 'localidad_id'),
  ],
);
