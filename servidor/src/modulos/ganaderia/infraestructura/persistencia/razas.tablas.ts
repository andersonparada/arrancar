import { sql } from 'drizzle-orm';
import { boolean, check, primaryKey, text, unique, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { nombreNormalizado } from '../../../core/base-datos/nombre-normalizado.js';
import { enSql, textoRecortado } from '../../../core/base-datos/restricciones.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { ESPECIES, type Especie } from '../../dominio/especies.js';
import { esquemaGanaderia } from './esquema.tablas.js';

/**
 * Las razas de cada empresa, por especie; la seguridad por empresa (RLS) oculta las de otras. El nombre no repite
 * dentro de la misma especie aunque cambien mayúsculas o tildes.
 */
export const razas = esquemaGanaderia.table(
  'razas',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    nombre: text().notNull(),
    especie: text().$type<Especie>().notNull(),
    activo: boolean().default(true).notNull(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    uniqueIndex('razas_nombre_unico').on(t.empresaId, t.especie, nombreNormalizado(t.nombre)),
    // Destino de la llave compuesta de los animales.
    unique('razas_id_empresa_unico').on(t.id, t.empresaId),
    check('razas_nombre_largo', textoRecortado(t.nombre, 60)),
    check('razas_especie_valida', sql`${t.especie} in (${enSql(ESPECIES)})`),
    politicaPorEmpresa(),
  ],
);

/** A qué especies ya se les dio su lista sugerida: aunque la empresa las borre todas, no vuelven. */
export const razasSembradas = esquemaGanaderia.table(
  'razas_sembradas',
  {
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    especie: text().$type<Especie>().notNull(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    primaryKey({ columns: [t.empresaId, t.especie] }),
    check('razas_sembradas_especie_valida', sql`${t.especie} in (${enSql(ESPECIES)})`),
    politicaPorEmpresa(),
  ],
);
