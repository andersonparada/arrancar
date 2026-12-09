import { sql } from 'drizzle-orm';
import { boolean, check, date, foreignKey, index, text, unique, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { politicaPorAlcance } from '../../../core/base-datos/alcance.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { enSql, textoRecortado } from '../../../core/base-datos/restricciones.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { ALCANCE_DE_LOCALIDADES } from '../../../empresas/infraestructura/persistencia/accesos-a-localidades.tablas.js';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import { TENENCIAS_DE_ESTABLECIMIENTO, type TenenciaDeEstablecimiento } from '../../dominio/establecimiento.js';
import { ESPECIES, type Especie } from '../../dominio/especies.js';
import { esquemaGanaderia } from './esquema.tablas.js';

/**
 * Los datos sanitarios de cada finca de la empresa (CUE, inscripción en el MAGA, tenencia y titular). Una localidad
 * sin fila también puede tener animales. Además de la seguridad por empresa (RLS), cada usuario solo ve los
 * establecimientos de las localidades que ve.
 */
export const establecimientos = esquemaGanaderia.table(
  'establecimientos',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    localidadId: uuid().notNull(),
    cue: text(),
    inscritoEnMaga: boolean().default(false).notNull(),
    fechaDeInscripcion: date(),
    georreferenciadoAnteSat: boolean().default(false).notNull(),
    tenencia: text().$type<TenenciaDeEstablecimiento>().default('propia').notNull(),
    titularId: uuid().references(() => terceros.id),
    titular: text(),
    especies: text().array().$type<Especie[]>().notNull(),
    observaciones: text(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    foreignKey({
      name: 'establecimientos_localidad_fk',
      columns: [t.localidadId, t.empresaId],
      foreignColumns: [localidades.id, localidades.empresaId],
    }),
    unique('establecimientos_localidad_unico').on(t.empresaId, t.localidadId),
    uniqueIndex('establecimientos_cue_unico')
      .on(t.empresaId, t.cue)
      .where(sql`${t.cue} is not null`),
    index('establecimientos_titular_idx')
      .on(t.titularId)
      .where(sql`${t.titularId} is not null`),
    check('establecimientos_cue_forma', sql`${t.cue} is null or ${t.cue} ~ '^[0-9]{13}$'`),
    check('establecimientos_inscripcion', sql`(${t.inscritoEnMaga}) = (${t.fechaDeInscripcion} is not null)`),
    check('establecimientos_tenencia_valida', sql`${t.tenencia} in (${enSql(TENENCIAS_DE_ESTABLECIMIENTO)})`),
    check('establecimientos_titular_si_no_es_propia', sql`${t.tenencia} = 'propia' or ${t.titular} is not null`),
    check('establecimientos_titular_largo', textoRecortado(t.titular, 150)),
    check('establecimientos_observaciones_largo', textoRecortado(t.observaciones, 500)),
    check('establecimientos_especies_validas', sql`${t.especies} <@ array[${enSql(ESPECIES)}]::text[]`),
    politicaPorEmpresa(),
    politicaPorAlcance(ALCANCE_DE_LOCALIDADES, 'localidad_id'),
  ],
);
