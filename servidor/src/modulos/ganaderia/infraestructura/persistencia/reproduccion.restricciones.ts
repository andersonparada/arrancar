import { foreignKey, type AnyPgColumn, type PgPolicy } from 'drizzle-orm/pg-core';
import type { ForeignKeyBuilder } from 'drizzle-orm/pg-core';
import { politicaPorPadreConAlcance } from '../../../core/base-datos/alcance.js';
import { politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { animales } from './animales.tablas.js';

type ColumnasDeLaHembra = Record<'empresaId', AnyPgColumn> & Record<string, AnyPgColumn>;

/**
 * Lo que comparten las tablas de reproducción que cuelgan de una hembra (`columna` es `hembraId` o `madreId`): la llave
 * compuesta con la empresa (se borran con el animal registrado por error) y la seguridad por empresa y por la finca de
 * la hembra (política de padre: una consulta que no pase por `animales` tampoco lee otra finca).
 */
export function colgandoDeLaHembra(
  tabla: string,
  columna: 'hembraId' | 'madreId',
  t: ColumnasDeLaHembra,
): (ForeignKeyBuilder | PgPolicy)[] {
  const enSnake = columna === 'hembraId' ? 'hembra_id' : 'madre_id';
  return [
    foreignKey({
      name: `${tabla}_${enSnake}_fk`,
      columns: [t[columna] as AnyPgColumn, t.empresaId],
      foreignColumns: [animales.id, animales.empresaId],
    }).onDelete('cascade'),
    politicaPorEmpresa(),
    politicaPorPadreConAlcance({ padre: 'ganaderia.animales', hija: tabla, columna: enSnake }),
  ];
}
