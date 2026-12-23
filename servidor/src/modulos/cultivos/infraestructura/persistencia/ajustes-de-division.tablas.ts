import { sql } from 'drizzle-orm';
import {
  check,
  date,
  foreignKey,
  index,
  numeric,
  text,
  unique,
  uniqueIndex,
  uuid,
  type AnyPgColumn,
} from 'drizzle-orm/pg-core';
import { politicaPorAlcance } from '../../../core/base-datos/alcance.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { ALCANCE_DE_LOCALIDADES } from '../../../empresas/infraestructura/persistencia/accesos-a-localidades.tablas.js';
import { costosDelCiclo } from './costos-del-ciclo.tablas.js';
import { divisionesDeCiclo } from './divisiones-de-ciclo.tablas.js';
import { esquemaCultivos } from './esquema.tablas.js';
import { recalculosDeInsumos } from './recalculos-de-insumos.tablas.js';
import { rubros } from './rubros.tablas.js';

const columnas = {
  id: idPrimario(),
  empresaId: uuid()
    .notNull()
    .references(() => empresas.id, { onDelete: 'cascade' }),
  localidadId: uuid().notNull(),
  divisionId: uuid().notNull(),
  /** El hecho de raíz (nunca una fila de traslado), aunque el ajuste venga en cadena. Nulo si el hecho es un recálculo con el origen cerrado. */
  filaCausanteId: uuid(),
  /** El recálculo de insumos que causó el ajuste cuando el origen ya estaba cerrado y no hay fila en su auxiliar (`desde_variacion`). */
  recalculoId: uuid(),
  /** El ajuste de la división anterior de la cadena, si lo hay. */
  ajusteAnteriorId: uuid(),
  /**
   * El ajuste que este compensa al reabrir un ciclo (CU-CT-b, ajuste (b)): la devolución de un `a_variacion`, o el
   * `a_variacion` de la cadena que regulariza lo que el ciclo siguiente ya había recibido. No cuenta como trasladado.
   */
  restituyeAId: uuid(),
  fecha: date().notNull(),
  fechaDelHecho: date().notNull(),
  tratamiento: text().$type<'al_ciclo' | 'a_variacion' | 'desde_variacion'>().notNull(),
  monto: numeric({ precision: 14, scale: 2 }).notNull(),
  ...marcasDeTiempo,
  ...autoria,
};

type Columnas = Record<keyof typeof columnas, AnyPgColumn>;

const reglas = (t: Columnas) => [
  check('ajustes_de_division_hecho_no_posterior', sql`${t.fechaDelHecho} <= ${t.fecha}`),
  check(
    'ajustes_de_division_tratamiento_valido',
    sql`${t.tratamiento} in ('al_ciclo', 'a_variacion', 'desde_variacion')`,
  ),
  check('ajustes_de_division_un_solo_causante', sql`(${t.filaCausanteId} is null) <> (${t.recalculoId} is null)`),
  check(
    'ajustes_de_division_restitucion_por_variacion',
    sql`${t.restituyeAId} is null or ${t.tratamiento} <> 'al_ciclo'`,
  ),
];

/** La llave hacia otro ajuste de la misma empresa y localidad. */
const haciaOtroAjuste = (t: Columnas, name: string, columna: AnyPgColumn) =>
  foreignKey({
    name,
    columns: [columna, t.empresaId, t.localidadId],
    foreignColumns: [t.id, t.empresaId, t.localidadId],
  });

const llaves = (t: Columnas) => [
  foreignKey({
    name: 'ajustes_de_division_division_fk',
    columns: [t.divisionId, t.empresaId, t.localidadId],
    foreignColumns: [divisionesDeCiclo.id, divisionesDeCiclo.empresaId, divisionesDeCiclo.localidadId],
  }),
  foreignKey({
    name: 'ajustes_de_division_causante_fk',
    columns: [t.filaCausanteId, t.empresaId, t.localidadId],
    foreignColumns: [costosDelCiclo.id, costosDelCiclo.empresaId, costosDelCiclo.localidadId],
  }),
  foreignKey({
    name: 'ajustes_de_division_recalculo_fk',
    columns: [t.recalculoId, t.empresaId, t.localidadId],
    foreignColumns: [recalculosDeInsumos.id, recalculosDeInsumos.empresaId, recalculosDeInsumos.localidadId],
  }),
  haciaOtroAjuste(t, 'ajustes_de_division_anterior_fk', t.ajusteAnteriorId),
  haciaOtroAjuste(t, 'ajustes_de_division_restituye_fk', t.restituyeAId),
];

/**
 * Cada vez que un costo tardío movió costo de una división (`diseno-cultivos.md` §22.3, CU-6e). Solo los escribe la
 * función `security definer` del reparto; no se anulan: si el hecho se anula, la reversa da otro ajuste.
 */
export const ajustesDeDivision = esquemaCultivos.table('ajustes_de_division', columnas, (t) => [
  ...llaves(t),
  ...reglas(t),
  uniqueIndex('ajustes_de_division_hecho_unico')
    .on(t.divisionId, t.filaCausanteId)
    .where(sql`${t.restituyeAId} is null`),
  uniqueIndex('ajustes_de_division_recalculo_unico')
    .on(t.divisionId, t.recalculoId)
    .where(sql`${t.restituyeAId} is null`),
  uniqueIndex('ajustes_de_division_restituye_unico')
    .on(t.restituyeAId)
    .where(sql`${t.restituyeAId} is not null`),
  unique('ajustes_de_division_id_empresa_localidad_unico').on(t.id, t.empresaId, t.localidadId),
  index('ajustes_de_division_causante_idx').on(t.filaCausanteId),
  index('ajustes_de_division_recalculo_idx')
    .on(t.recalculoId)
    .where(sql`${t.recalculoId} is not null`),
  index('ajustes_de_division_anterior_idx')
    .on(t.ajusteAnteriorId)
    .where(sql`${t.ajusteAnteriorId} is not null`),
  politicaPorEmpresa(),
  politicaPorAlcance(ALCANCE_DE_LOCALIDADES, 'localidad_id'),
]);

const columnasDeRenglones = {
  id: idPrimario(),
  empresaId: uuid()
    .notNull()
    .references(() => empresas.id, { onDelete: 'cascade' }),
  ajusteId: uuid().notNull(),
  localidadId: uuid().notNull(),
  rubroId: uuid().notNull(),
  monto: numeric({ precision: 14, scale: 2 }).notNull(),
  ...marcasDeTiempo,
  ...autoria,
};

/** Lo que el ajuste movió de cada rubro, con signo; es el `origen_id` de las filas del auxiliar. */
export const renglonesDeAjusteDeDivision = esquemaCultivos.table(
  'renglones_de_ajuste_de_division',
  columnasDeRenglones,
  (t) => [
    foreignKey({
      name: 'renglones_de_ajuste_de_division_ajuste_fk',
      columns: [t.ajusteId, t.empresaId, t.localidadId],
      foreignColumns: [ajustesDeDivision.id, ajustesDeDivision.empresaId, ajustesDeDivision.localidadId],
    }).onDelete('cascade'),
    foreignKey({
      name: 'renglones_de_ajuste_de_division_rubro_fk',
      columns: [t.rubroId, t.empresaId],
      foreignColumns: [rubros.id, rubros.empresaId],
    }),
    check('renglones_de_ajuste_de_division_monto_valido', sql`${t.monto} <> 0`),
    unique('renglones_de_ajuste_de_division_rubro_unico').on(t.ajusteId, t.rubroId),
    index('renglones_de_ajuste_de_division_rubro_idx').on(t.rubroId),
    politicaPorEmpresa(),
    politicaPorAlcance(ALCANCE_DE_LOCALIDADES, 'localidad_id'),
  ],
);
