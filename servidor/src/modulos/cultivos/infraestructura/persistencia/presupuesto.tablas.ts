import { sql } from 'drizzle-orm';
import { check, date, foreignKey, index, numeric, text, uuid, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { politicaPorAlcance } from '../../../core/base-datos/alcance.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { ALCANCE_DE_LOCALIDADES } from '../../../empresas/infraestructura/persistencia/accesos-a-localidades.tablas.js';
import { articulos } from '../../../inventarios/infraestructura/persistencia/articulos.tablas.js';
import { ciclos } from './ciclos.tablas.js';
import { esquemaCultivos } from './esquema.tablas.js';
import { rubros } from './rubros.tablas.js';
import { tiposDeLabor } from './tipos-de-labor.tablas.js';

const columnas = {
  id: idPrimario(),
  empresaId: uuid()
    .notNull()
    .references(() => empresas.id, { onDelete: 'cascade' }),
  cicloId: uuid().notNull(),
  localidadId: uuid().notNull(),
  rubroId: uuid().notNull(),
  tipoDeLaborId: uuid(),
  articuloId: uuid(),
  concepto: text().notNull(),
  mes: date().notNull(),
  cantidad: numeric({ precision: 14, scale: 4 }),
  unidad: text(),
  costoUnitario: numeric({ precision: 15, scale: 6 }),
  monto: numeric({ precision: 14, scale: 2 }).notNull(),
  ...marcasDeTiempo,
  ...autoria,
};

type Columnas = Record<keyof typeof columnas, AnyPgColumn>;

const llaves = (t: Columnas) => [
  foreignKey({
    name: 'renglones_de_presupuesto_ciclo_fk',
    columns: [t.cicloId, t.empresaId, t.localidadId],
    foreignColumns: [ciclos.id, ciclos.empresaId, ciclos.localidadId],
  }),
  foreignKey({
    name: 'renglones_de_presupuesto_rubro_fk',
    columns: [t.rubroId, t.empresaId],
    foreignColumns: [rubros.id, rubros.empresaId],
  }),
  foreignKey({
    name: 'renglones_de_presupuesto_tipo_de_labor_fk',
    columns: [t.tipoDeLaborId, t.empresaId],
    foreignColumns: [tiposDeLabor.id, tiposDeLabor.empresaId],
  }),
  foreignKey({
    name: 'renglones_de_presupuesto_articulo_fk',
    columns: [t.articuloId, t.empresaId],
    foreignColumns: [articulos.id, articulos.empresaId],
  }),
];

const reglas = (t: Columnas) => [
  check(
    'renglones_de_presupuesto_concepto_valido',
    sql`char_length(${t.concepto}) between 1 and 120 and ${t.concepto} = btrim(${t.concepto})`,
  ),
  check('renglones_de_presupuesto_mes_valido', sql`extract(day from ${t.mes}) = 1`),
  check('renglones_de_presupuesto_monto_valido', sql`${t.monto} >= 0`),
  check(
    'renglones_de_presupuesto_cantidad_valida',
    sql`(${t.cantidad} is null or ${t.cantidad} > 0) and (${t.costoUnitario} is null or ${t.costoUnitario} >= 0)`,
  ),
  check(
    'renglones_de_presupuesto_unidad_valida',
    sql`${t.unidad} is null or (char_length(${t.unidad}) between 1 and 20 and ${t.unidad} = btrim(${t.unidad}))`,
  ),
  check(
    'renglones_de_presupuesto_monto_calculado',
    sql`${t.cantidad} is null or ${t.costoUnitario} is null or ${t.monto} = round(${t.cantidad} * ${t.costoUnitario}, 2)`,
  ),
];

/** Lo planeado de un ciclo por rubro, mes y concepto; no es contable (`diseno-cultivos.md` §5.8). */
export const renglonesDePresupuesto = esquemaCultivos.table('renglones_de_presupuesto', columnas, (t) => [
  ...llaves(t),
  ...reglas(t),
  index('renglones_de_presupuesto_ciclo_mes_idx').on(t.cicloId, t.mes),
  index('renglones_de_presupuesto_rubro_idx').on(t.rubroId),
  politicaPorEmpresa(),
  politicaPorAlcance(ALCANCE_DE_LOCALIDADES, 'localidad_id'),
]);
