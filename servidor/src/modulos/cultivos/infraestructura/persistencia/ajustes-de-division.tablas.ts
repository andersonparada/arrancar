import { sql } from 'drizzle-orm';
import { check, date, foreignKey, index, numeric, text, unique, uuid, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { politicaPorAlcance } from '../../../core/base-datos/alcance.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { ALCANCE_DE_LOCALIDADES } from '../../../empresas/infraestructura/persistencia/accesos-a-localidades.tablas.js';
import { costosDelCiclo } from './costos-del-ciclo.tablas.js';
import { divisionesDeCiclo } from './divisiones-de-ciclo.tablas.js';
import { esquemaCultivos } from './esquema.tablas.js';
import { rubros } from './rubros.tablas.js';

const columnas = {
  id: idPrimario(),
  empresaId: uuid()
    .notNull()
    .references(() => empresas.id, { onDelete: 'cascade' }),
  localidadId: uuid().notNull(),
  divisionId: uuid().notNull(),
  /** El hecho de raíz (nunca una fila de traslado), aunque el ajuste venga en cadena. */
  filaCausanteId: uuid().notNull(),
  /** El ajuste de la división anterior de la cadena, si lo hay. */
  ajusteAnteriorId: uuid(),
  fecha: date().notNull(),
  fechaDelHecho: date().notNull(),
  tratamiento: text().$type<'al_ciclo' | 'a_variacion'>().notNull(),
  monto: numeric({ precision: 14, scale: 2 }).notNull(),
  ...marcasDeTiempo,
  ...autoria,
};

type Columnas = Record<keyof typeof columnas, AnyPgColumn>;

const reglas = (t: Columnas) => [
  check('ajustes_de_division_hecho_no_posterior', sql`${t.fechaDelHecho} <= ${t.fecha}`),
  check('ajustes_de_division_tratamiento_valido', sql`${t.tratamiento} in ('al_ciclo', 'a_variacion')`),
  check('ajustes_de_division_monto_valido', sql`${t.monto} <> 0`),
];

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
    name: 'ajustes_de_division_anterior_fk',
    columns: [t.ajusteAnteriorId, t.empresaId, t.localidadId],
    foreignColumns: [t.id, t.empresaId, t.localidadId],
  }),
];

/**
 * Cada vez que un costo tardío movió costo de una división (`diseno-cultivos.md` §22.3, CU-6e). Solo los escribe la
 * función `security definer` del reparto; no se anulan: si el hecho se anula, la reversa da otro ajuste.
 */
export const ajustesDeDivision = esquemaCultivos.table('ajustes_de_division', columnas, (t) => [
  ...llaves(t),
  ...reglas(t),
  unique('ajustes_de_division_hecho_unico').on(t.divisionId, t.filaCausanteId),
  unique('ajustes_de_division_id_empresa_localidad_unico').on(t.id, t.empresaId, t.localidadId),
  index('ajustes_de_division_causante_idx').on(t.filaCausanteId),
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
