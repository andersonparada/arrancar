import { sql } from 'drizzle-orm';
import { check, foreignKey, index, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { politicaPorPadreConAlcance } from '../../../core/base-datos/alcance.js';
import { politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { animales } from './animales.tablas.js';

type ColumnasDeHistorial = Record<'empresaId' | 'animalId', AnyPgColumn>;

/**
 * Lo que comparten las tablas que cuelgan de un animal: la llave compuesta con la empresa (se borran con el animal
 * registrado por error) y la seguridad por empresa y por la finca del animal (la política de padre, para que una
 * consulta que no pase por `animales` tampoco lea otra finca).
 */
export function colgandoDelAnimal(tabla: string, t: ColumnasDeHistorial) {
  return [
    foreignKey({
      name: `${tabla}_animal_fk`,
      columns: [t.animalId, t.empresaId],
      foreignColumns: [animales.id, animales.empresaId],
    }).onDelete('cascade'),
    politicaPorEmpresa(),
    politicaPorPadreConAlcance({ padre: 'ganaderia.animales', hija: tabla, columna: 'animal_id' }),
  ];
}

type ColumnasDeVigencia = ColumnasDeHistorial & Record<'desde' | 'hasta', AnyPgColumn>;

/** El período de un historial: `hasta` nulo es «vigente»; los períodos de un animal no se traslapan (migración `--custom`). */
export function conVigencia(tabla: string, t: ColumnasDeVigencia) {
  return [
    ...colgandoDelAnimal(tabla, t),
    check(`${tabla}_vigencia`, sql`${t.hasta} is null or ${t.hasta} >= ${t.desde}`),
    index(`${tabla}_animal_idx`).on(t.animalId, t.desde),
  ];
}
