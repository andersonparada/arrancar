import { sql } from 'drizzle-orm';
import {
  check,
  date,
  foreignKey,
  index,
  numeric,
  text,
  uniqueIndex,
  uuid,
  type AnyPgColumn,
} from 'drizzle-orm/pg-core';
import { politicaPorAlcance } from '../../../core/base-datos/alcance.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { ALCANCE_DE_LOCALIDADES } from '../../../empresas/infraestructura/persistencia/accesos-a-localidades.tablas.js';
import { planillas } from '../../../planilla/infraestructura/persistencia/planillas.tablas.js';
import { tarjetasDelDia } from '../../../planilla/infraestructura/persistencia/tarjetas-del-dia.tablas.js';
import { ciclos } from './ciclos.tablas.js';
import { esquemaCultivos } from './esquema.tablas.js';
import { labores } from './labores.tablas.js';

const dinero = () => numeric({ precision: 14, scale: 2 }).notNull();

const columnas = {
  id: idPrimario(),
  empresaId: uuid()
    .notNull()
    .references(() => empresas.id, { onDelete: 'cascade' }),
  localidadId: uuid().notNull(),
  cicloId: uuid(),
  laborId: uuid(),
  laborDelDiaId: uuid().notNull(),
  planillaId: uuid().notNull(),
  tipo: text().$type<'cargo' | 'reversa'>().notNull(),
  fechaDelHecho: date().notNull(),
  fecha: date().notNull(),
  salarial: dinero(),
  cargas: dinero(),
  sinIgss: dinero(),
  liberaciones: dinero(),
  /** `a_variacion`: la siembra ya estaba cerrada, así que no entró a su auxiliar. */
  tratamiento: text().$type<'al_ciclo' | 'a_variacion'>().notNull().default('al_ciclo'),
  ...marcasDeTiempo,
  ...autoria,
};

type Columnas = Record<keyof typeof columnas, AnyPgColumn>;

const llaves = (t: Columnas) => [
  foreignKey({
    name: 'costos_de_planilla_ciclo_fk',
    columns: [t.cicloId, t.empresaId, t.localidadId],
    foreignColumns: [ciclos.id, ciclos.empresaId, ciclos.localidadId],
  }),
  foreignKey({
    name: 'costos_de_planilla_labor_fk',
    columns: [t.laborId, t.empresaId, t.localidadId],
    foreignColumns: [labores.id, labores.empresaId, labores.localidadId],
  }),
  foreignKey({
    name: 'costos_de_planilla_tarjeta_fk',
    columns: [t.laborDelDiaId, t.empresaId],
    foreignColumns: [tarjetasDelDia.id, tarjetasDelDia.empresaId],
  }),
  foreignKey({
    name: 'costos_de_planilla_planilla_fk',
    columns: [t.planillaId, t.empresaId],
    foreignColumns: [planillas.id, planillas.empresaId],
  }),
];

const reglas = (t: Columnas) => [
  check('costos_de_planilla_tipo_valido', sql`${t.tipo} in ('cargo', 'reversa')`),
  check('costos_de_planilla_siembra_completa', sql`(${t.cicloId} is null) = (${t.laborId} is null)`),
  check(
    'costos_de_planilla_tratamiento_valido',
    sql`${t.tratamiento} = 'al_ciclo' or (${t.tratamiento} = 'a_variacion' and ${t.cicloId} is not null)`,
  ),
  check('costos_de_planilla_hecho_no_posterior', sql`${t.fechaDelHecho} <= ${t.fecha}`),
  uniqueIndex('costos_de_planilla_unico').on(
    t.planillaId,
    t.laborDelDiaId,
    sql`coalesce(${t.laborId}, '00000000-0000-0000-0000-000000000000'::uuid)`,
    t.tipo,
  ),
  index('costos_de_planilla_bolsa_idx')
    .on(t.empresaId, t.localidadId, t.fecha)
    .where(sql`${t.cicloId} is null`),
];

/**
 * Lo que cada planilla aprobada cargó a las siembras, por tarjeta del día (`diseno-dia-de-la-cuadrilla.md` §13). Sin
 * siembra ni labor es trabajo común del campo (la bolsa de la finca). Solo se agrega: anular agrega la fila `reversa`.
 * Lo que llega con la siembra ya cerrada va a variación y vuelve a su auxiliar si se reabre.
 */
export const costosDePlanilla = esquemaCultivos.table('costos_de_planilla', columnas, (t) => [
  ...llaves(t),
  ...reglas(t),
  politicaPorEmpresa(),
  politicaPorAlcance(ALCANCE_DE_LOCALIDADES, 'localidad_id'),
]);
