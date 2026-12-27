import { sql, type AnyColumn, type SQL } from 'drizzle-orm';
import { enSql } from '../../../core/base-datos/restricciones.js';
import { ESPECIES_CON_NOMBRE } from '../../dominio/identificacion-del-animal.js';

/**
 * Con qué se reconoce a un animal en las listas y reportes: su arete y, en caballos, burros y mulas sin arete, su
 * nombre.
 */
export const areteONombre = (animal: { arete: AnyColumn; nombre: AnyColumn; especie: AnyColumn }): SQL<string | null> =>
  sql<
    string | null
  >`coalesce(${animal.arete}, case when ${animal.especie} in (${enSql(ESPECIES_CON_NOMBRE)}) then ${animal.nombre} end)`;
