import { sql } from 'drizzle-orm';
import { check, date, foreignKey, index, numeric, text, unique, uuid } from 'drizzle-orm/pg-core';
import { politicaPorAlcance } from '../../../core/base-datos/alcance.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { enSql, textoRecortado } from '../../../core/base-datos/restricciones.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { ALCANCE_DE_LOCALIDADES } from '../../../empresas/infraestructura/persistencia/accesos-a-localidades.tablas.js';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import type { Propiedad } from '../../dominio/datos-del-animal.js';
import { ESPECIES, type Especie } from '../../dominio/especies.js';
import {
  ESTADOS_DE_LOTE,
  FINALIDADES_DE_LOTE,
  type EstadoDeLote,
  type FinalidadDeLote,
} from '../../dominio/finalidades-de-lote.js';
import type { ManejoDeLote } from '../../dominio/manejo-de-lote.js';
import { esquemaGanaderia } from './esquema.tablas.js';
import { reglasDeInstalacion, reglasDeManejo } from './lotes.restricciones.js';

/**
 * Los lotes de manejo de cada empresa; con metas es un plan de levante. Una sola especie por lote. Además de la
 * seguridad por empresa (RLS), cada usuario solo ve los lotes de las fincas que ve. `localidad_id` cambia solo cuando
 * el lote se traslada completo; el único `(id, empresa_id, localidad_id)` es la llave de `animales.lote_id`, que impide
 * que un animal esté en un lote de otra finca.
 */
export const lotes = esquemaGanaderia.table(
  'lotes',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    codigo: text().notNull(),
    nombre: text().notNull(),
    localidadId: uuid().notNull(),
    especie: text().$type<Especie>().notNull(),
    finalidad: text().$type<FinalidadDeLote>().notNull(),
    fechaDeInicio: date().notNull(),
    pesoMetaKg: numeric({ precision: 7, scale: 2 }),
    gdpMetaKg: numeric({ precision: 5, scale: 3 }),
    fechaObjetivo: date(),
    estado: text().$type<EstadoDeLote>().default('abierto').notNull(),
    fechaDeCierre: date(),
    observaciones: text(),
    manejo: text().$type<ManejoDeLote>().default('por_animal').notNull(),
    propiedad: text().$type<Propiedad>(),
    propietarioId: uuid().references(() => terceros.id),
    propietario: text(),
    porcentajePropio: numeric({ precision: 5, scale: 2 }),
    lineaGenetica: text(),
    /** Dónde está el lote, si la finca lleva instalaciones. */
    instalacionId: uuid(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    foreignKey({
      name: 'lotes_localidad_fk',
      columns: [t.localidadId, t.empresaId],
      foreignColumns: [localidades.id, localidades.empresaId],
    }),
    unique('lotes_de_ganado_codigo_unico').on(t.empresaId, t.codigo),
    unique('lotes_id_empresa_unico').on(t.id, t.empresaId),
    unique('lotes_id_empresa_localidad_unico').on(t.id, t.empresaId, t.localidadId),
    index('lotes_lista_idx').on(t.empresaId, t.localidadId, t.estado),
    check('lotes_codigo_forma', sql`${t.codigo} ~ '^[A-Z0-9-]{1,20}$'`),
    check('lotes_nombre_largo', sql`char_length(${t.nombre}) between 1 and 120 and ${t.nombre} = btrim(${t.nombre})`),
    check('lotes_especie_valida', sql`${t.especie} in (${enSql(ESPECIES)})`),
    check('lotes_finalidad_valida', sql`${t.finalidad} in (${enSql(FINALIDADES_DE_LOTE)})`),
    check('lotes_estado_valido', sql`${t.estado} in (${enSql(ESTADOS_DE_LOTE)})`),
    check('lotes_peso_meta_positivo', sql`${t.pesoMetaKg} is null or ${t.pesoMetaKg} > 0`),
    check('lotes_gdp_meta_rango', sql`${t.gdpMetaKg} is null or (${t.gdpMetaKg} > 0 and ${t.gdpMetaKg} < 5)`),
    check('lotes_objetivo_posterior', sql`${t.fechaObjetivo} is null or ${t.fechaObjetivo} > ${t.fechaDeInicio}`),
    check('lotes_cierre_con_estado', sql`(${t.estado} = 'cerrado') = (${t.fechaDeCierre} is not null)`),
    check('lotes_cierre_posterior', sql`${t.fechaDeCierre} is null or ${t.fechaDeCierre} >= ${t.fechaDeInicio}`),
    check('lotes_observaciones_largo', textoRecortado(t.observaciones, 500)),
    ...[...reglasDeManejo(t), ...reglasDeInstalacion(t)],
    politicaPorEmpresa(),
    politicaPorAlcance(ALCANCE_DE_LOCALIDADES, 'localidad_id'),
  ],
);
