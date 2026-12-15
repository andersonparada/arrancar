import { sql } from 'drizzle-orm';
import { check, date, foreignKey, index, numeric, text, unique, uuid, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { politicaPorAlcance } from '../../../core/base-datos/alcance.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { ALCANCE_DE_LOCALIDADES } from '../../../empresas/infraestructura/persistencia/accesos-a-localidades.tablas.js';
import { articulos } from '../../../inventarios/infraestructura/persistencia/articulos.tablas.js';
import { divisionesDeCiclo } from './divisiones-de-ciclo.tablas.js';
import { esquemaCultivos } from './esquema.tablas.js';
import { rubros } from './rubros.tablas.js';
import { tiposDeLabor } from './tipos-de-labor.tablas.js';

const columnas = {
  id: idPrimario(),
  empresaId: uuid()
    .notNull()
    .references(() => empresas.id, { onDelete: 'cascade' }),
  divisionId: uuid().notNull(),
  localidadId: uuid().notNull(),
  /** El renglón del origen que se rebajó; sin llave porque puede haberse borrado (al dividir o después). */
  renglonId: uuid().notNull(),
  /** El renglón que recibió esa parte en el ciclo nuevo; nulo si no se copió. Sin llave: no se borra con él. */
  renglonNuevoId: uuid(),
  rubroId: uuid().notNull(),
  tipoDeLaborId: uuid(),
  articuloId: uuid(),
  concepto: text().notNull(),
  mes: date().notNull(),
  unidad: text(),
  costoUnitario: numeric({ precision: 15, scale: 6 }),
  cantidadRebajada: numeric({ precision: 14, scale: 4 }),
  montoRebajado: numeric({ precision: 14, scale: 2 }).notNull(),
  ...marcasDeTiempo,
  ...autoria,
};

/**
 * Lo que una división le quitó al presupuesto del origen, renglón por renglón (`diseno-cultivos.md` §22.3, respuesta
 * del 2026-12-14): sirve para devolverlo al deshacer la división. Solo se agrega (sin `update` ni `delete`).
 */
type Columnas = Record<keyof typeof columnas, AnyPgColumn>;

const llaves = (t: Columnas) => [
  foreignKey({
    name: 'rebajas_de_presupuesto_division_fk',
    columns: [t.divisionId, t.empresaId, t.localidadId],
    foreignColumns: [divisionesDeCiclo.id, divisionesDeCiclo.empresaId, divisionesDeCiclo.localidadId],
  }).onDelete('cascade'),
  foreignKey({
    name: 'rebajas_de_presupuesto_rubro_fk',
    columns: [t.rubroId, t.empresaId],
    foreignColumns: [rubros.id, rubros.empresaId],
  }),
  foreignKey({
    name: 'rebajas_de_presupuesto_tipo_de_labor_fk',
    columns: [t.tipoDeLaborId, t.empresaId],
    foreignColumns: [tiposDeLabor.id, tiposDeLabor.empresaId],
  }),
  foreignKey({
    name: 'rebajas_de_presupuesto_articulo_fk',
    columns: [t.articuloId, t.empresaId],
    foreignColumns: [articulos.id, articulos.empresaId],
  }),
];

export const rebajasDePresupuesto = esquemaCultivos.table('rebajas_de_presupuesto', columnas, (t) => [
  ...llaves(t),
  check('rebajas_de_presupuesto_monto_valido', sql`${t.montoRebajado} >= 0`),
  check('rebajas_de_presupuesto_cantidad_valida', sql`${t.cantidadRebajada} is null or ${t.cantidadRebajada} > 0`),
  unique('rebajas_de_presupuesto_renglon_unico').on(t.divisionId, t.renglonId),
  index('rebajas_de_presupuesto_renglon_idx').on(t.renglonId),
  politicaPorEmpresa(),
  politicaPorAlcance(ALCANCE_DE_LOCALIDADES, 'localidad_id'),
]);
