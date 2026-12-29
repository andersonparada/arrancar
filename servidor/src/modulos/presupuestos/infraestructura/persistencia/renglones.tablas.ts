import { sql } from 'drizzle-orm';
import {
  check,
  date,
  foreignKey,
  index,
  numeric,
  smallint,
  text,
  unique,
  uuid,
  type AnyPgColumn,
} from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { LARGO_DE_LA_DESCRIPCION, MAXIMO_DE_MESES_PARA_PAGAR } from '../../dominio/renglon.js';
import { esquemaPresupuestos } from './esquema.tablas.js';
import { presupuestos } from './presupuestos.tablas.js';
import { rubros } from './rubros.tablas.js';

const hasta = (numero: number) => sql.raw(String(numero));

const columnas = {
  id: idPrimario(),
  empresaId: uuid()
    .notNull()
    .references(() => empresas.id, { onDelete: 'cascade' }),
  presupuestoId: uuid().notNull(),
  rubroId: uuid().notNull(),
  mes: date().notNull(),
  descripcion: text(),
  montoOriginal: numeric({ precision: 14, scale: 2 }).notNull(),
  cantidad: numeric({ precision: 14, scale: 4 }),
  costoUnitario: numeric({ precision: 15, scale: 6 }),
  mesesParaPagar: smallint().default(0).notNull(),
  /** De «Agregar»: los renglones de un envío llevan su clave, para que repetirlo no los duplique. */
  claveDeIdempotencia: uuid(),
  hashDelContenido: text(),
  ...marcasDeTiempo,
  ...autoria,
};

type Columnas = Record<keyof typeof columnas, AnyPgColumn>;

const llaves = (t: Columnas) => [
  foreignKey({
    name: 'renglones_presupuesto_fk',
    columns: [t.presupuestoId, t.empresaId],
    foreignColumns: [presupuestos.id, presupuestos.empresaId],
  }).onDelete('cascade'),
  foreignKey({
    name: 'renglones_rubro_fk',
    columns: [t.rubroId, t.empresaId],
    foreignColumns: [rubros.id, rubros.empresaId],
  }),
];

const reglas = (t: Columnas) => [
  check('renglones_mes_valido', sql`extract(day from ${t.mes}) = 1`),
  check(
    'renglones_descripcion_larga',
    sql`${t.descripcion} is null or char_length(${t.descripcion}) between 1 and ${hasta(LARGO_DE_LA_DESCRIPCION)}`,
  ),
  check('renglones_idempotencia_completa', sql`(${t.claveDeIdempotencia} is null) = (${t.hashDelContenido} is null)`),
  check('renglones_monto_valido', sql`${t.montoOriginal} >= 0`),
  check(
    'renglones_cantidad_valida',
    sql`(${t.cantidad} is null or ${t.cantidad} > 0) and (${t.costoUnitario} is null or ${t.costoUnitario} >= 0)`,
  ),
  check(
    'renglones_monto_calculado',
    sql`${t.cantidad} is null or ${t.costoUnitario} is null or ${t.montoOriginal} = round(${t.cantidad} * ${t.costoUnitario}, 2)`,
  ),
  check('renglones_meses_para_pagar', sql`${t.mesesParaPagar} between 0 and ${hasta(MAXIMO_DE_MESES_PARA_PAGAR)}`),
];

/** Lo planeado por rubro y mes. Solo cambia mientras su presupuesto está en borrador (disparador). */
export const renglones = esquemaPresupuestos.table('renglones', columnas, (t) => [
  unique('renglones_id_empresa_unico').on(t.id, t.empresaId),
  ...llaves(t),
  index('renglones_empresa_idx').on(t.empresaId),
  index('renglones_presupuesto_mes_idx').on(t.presupuestoId, t.mes),
  index('renglones_rubro_idx').on(t.rubroId),
  index('renglones_idempotencia_idx')
    .on(t.empresaId, t.claveDeIdempotencia)
    .where(sql`${t.claveDeIdempotencia} is not null`),
  ...reglas(t),
  politicaPorEmpresa(),
]);
