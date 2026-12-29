import { sql } from 'drizzle-orm';
import { boolean, check, index, smallint, text, unique, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { nombreNormalizado } from '../../../core/base-datos/nombre-normalizado.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import {
  LARGO_DEL_GRUPO,
  LARGO_DEL_NOMBRE,
  MEDIDAS,
  SENTIDOS,
  type MedidaDeRubro,
  type SentidoDeRubro,
} from '../../dominio/rubro.js';
import { esquemaPresupuestos } from './esquema.tablas.js';

const enSql = (valores: readonly string[]) => sql.raw(valores.map((valor) => `'${valor}'`).join(', '));
const hasta = (largo: number) => sql.raw(String(largo));

const columnas = {
  id: idPrimario(),
  empresaId: uuid()
    .notNull()
    .references(() => empresas.id, { onDelete: 'cascade' }),
  nombre: text().notNull(),
  grupo: text(),
  orden: smallint().notNull(),
  mide: text().$type<MedidaDeRubro>().notNull(),
  mueveDinero: boolean().default(true).notNull(),
  pagaIva: boolean().default(true).notNull(),
  activo: boolean().default(true).notNull(),
  sentido: text().$type<SentidoDeRubro>(),
  esDePlanilla: boolean().default(false).notNull(),
  ...marcasDeTiempo,
  ...autoria,
};

/** Los rubros de cada empresa; la seguridad por empresa (RLS) oculta las de otras. */
export const rubros = esquemaPresupuestos.table('rubros', columnas, (t) => [
  unique('rubros_id_empresa_unico').on(t.id, t.empresaId),
  // Con lo que mide, para que un origen no pueda quedar con otra medida que la de su rubro.
  unique('rubros_id_mide_empresa_unico').on(t.id, t.mide, t.empresaId),
  uniqueIndex('presupuestos_rubros_nombre_unico').on(t.empresaId, nombreNormalizado(t.nombre)),
  index('rubros_empresa_idx').on(t.empresaId),
  check('rubros_mide_valido', sql`${t.mide} in (${enSql(MEDIDAS)})`),
  check('rubros_nombre_largo', sql`char_length(btrim(${t.nombre})) between 1 and ${hasta(LARGO_DEL_NOMBRE)}`),
  check(
    'rubros_grupo_largo',
    sql`${t.grupo} is null or char_length(${t.grupo}) between 1 and ${hasta(LARGO_DEL_GRUPO)}`,
  ),
  check('rubros_orden_valido', sql`${t.orden} between 0 and 999`),
  check('rubros_sentido_valido', sql`${t.sentido} is null or ${t.sentido} in (${enSql(SENTIDOS)})`),
  check('rubros_sentido_de_solo_dinero', sql`(${t.mide} = 'solo_dinero') = (${t.sentido} is not null)`),
  uniqueIndex('presupuestos_rubros_planilla_unico')
    .on(t.empresaId)
    .where(sql`${t.esDePlanilla}`),
  politicaPorEmpresa(),
]);
