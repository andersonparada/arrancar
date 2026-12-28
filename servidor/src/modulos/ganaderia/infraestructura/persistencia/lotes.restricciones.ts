import { sql } from 'drizzle-orm';
import { check, foreignKey, index, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { enSql, textoRecortado } from '../../../core/base-datos/restricciones.js';
import { PROPIEDADES } from '../../dominio/datos-del-animal.js';
import { MANEJOS_DE_LOTE } from '../../dominio/manejo-de-lote.js';
import { instalaciones } from './instalaciones.tablas.js';

/** Las columnas de `lotes` que usan las reglas de su manejo. */
type Columnas = Record<
  'especie' | 'manejo' | 'propiedad' | 'propietario' | 'porcentajePropio' | 'lineaGenetica',
  AnyPgColumn
>;

/** Cómo se llevan las cabezas y de quién son: solo los lotes por cabezas llevan propiedad. */
export const reglasDeManejo = (t: Columnas) => [
  check('lotes_manejo_valido', sql`${t.manejo} in (${enSql(MANEJOS_DE_LOTE)})`),
  check(
    'lotes_manejo_de_la_especie',
    sql`case when ${t.manejo} = 'por_cabezas' then ${t.especie} in ('porcino', 'ovino', 'caprino', 'ave') else ${t.especie} <> 'ave' end`,
  ),
  check('lotes_propiedad_con_cabezas', sql`(${t.manejo} = 'por_cabezas') = (${t.propiedad} is not null)`),
  check('lotes_propiedad_valida', sql`${t.propiedad} is null or ${t.propiedad} in (${enSql(PROPIEDADES)})`),
  check(
    'lotes_propietario',
    sql`(coalesce(${t.propiedad}, 'propio') = 'propio') = (${t.propietario} is null) and (${t.propietario} is null or char_length(${t.propietario}) between 1 and 150)`,
  ),
  check(
    'lotes_porcentaje',
    sql`(${t.propiedad} is not distinct from 'en_sociedad') = (${t.porcentajePropio} is not null) and (${t.porcentajePropio} is null or (${t.porcentajePropio} > 0 and ${t.porcentajePropio} < 100))`,
  ),
  check('lotes_linea_genetica_largo', textoRecortado(t.lineaGenetica, 80)),
];

/** La instalación es de la finca del lote (llave compuesta): al cambiar de finca, se vacía. */
export const reglasDeInstalacion = (t: Record<'instalacionId' | 'empresaId' | 'localidadId', AnyPgColumn>) => [
  foreignKey({
    name: 'lotes_instalacion_fk',
    columns: [t.instalacionId, t.empresaId, t.localidadId],
    foreignColumns: [instalaciones.id, instalaciones.empresaId, instalaciones.localidadId],
  }),
  index('lotes_instalacion_idx').on(t.instalacionId),
];
