import { sql } from 'drizzle-orm';
import {
  check,
  date,
  foreignKey,
  index,
  integer,
  numeric,
  text,
  unique,
  uuid,
  type AnyPgColumn,
  type ForeignKeyBuilder,
} from 'drizzle-orm/pg-core';
import { archivos } from '../../../core/archivos/infraestructura/persistencia/archivos.tablas.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { columnasDeAnulacion, largo, lista, restriccionesDeAnulacion } from './compartido.js';
import { documentosDeCartera } from './documentos-de-cartera.tablas.js';
import { esquemaCuentasPorCobrar } from './esquema.tablas.js';

export const CAUSAS_DE_CASTIGO = ['gestion_agotada', 'cobro_judicial', 'prescripcion', 'insolvencia', 'otra'] as const;
export type CausaDeCastigo = (typeof CAUSAS_DE_CASTIGO)[number];

const columnasCastigos = {
  id: idPrimario(),
  empresaId: uuid()
    .notNull()
    .references(() => empresas.id, { onDelete: 'cascade' }),
  numero: integer().notNull(),
  anioDeNumero: integer().notNull(),
  clienteId: uuid().notNull(),
  cargoId: uuid().notNull(),
  fecha: date().notNull(),
  monto: numeric({ precision: 14, scale: 2 }).notNull(),
  causa: text().$type<CausaDeCastigo>().notNull(),
  motivo: text().notNull(),
  respaldo: text().notNull(),
  archivoId: uuid(),
  regimenIsrDeLaEmpresa: text().notNull(),
  estado: text().$type<'vigente' | 'anulado'>().notNull().default('vigente'),
  ...columnasDeAnulacion(),
  ...marcasDeTiempo,
  ...autoria,
};

type TCastigos = Record<keyof typeof columnasCastigos, AnyPgColumn>;
const llavesCastigos = (t: TCastigos): ForeignKeyBuilder[] => [
  foreignKey({
    name: 'castigos_cargo_fk',
    columns: [t.cargoId, t.empresaId, t.clienteId],
    foreignColumns: [documentosDeCartera.id, documentosDeCartera.empresaId, documentosDeCartera.clienteId],
  }),
  foreignKey({
    name: 'castigos_archivo_fk',
    columns: [t.archivoId, t.empresaId],
    foreignColumns: [archivos.id, archivos.empresaId],
  }),
];
const indicesCastigos = (t: TCastigos) => [
  unique('castigos_id_empresa_unico').on(t.id, t.empresaId),
  unique('castigos_numero_unico').on(t.empresaId, t.anioDeNumero, t.numero),
  index('castigos_fecha_idx').on(t.empresaId, t.fecha),
  index('castigos_cargo_idx').on(t.cargoId),
  index('castigos_archivo_idx')
    .on(t.archivoId)
    .where(sql`${t.archivoId} is not null`),
];
const restriccionesCastigos = (t: TCastigos) => [
  check('castigos_monto_positivo', sql`${t.monto} > 0`),
  check('castigos_numero_positivo', sql`${t.numero} > 0 and ${t.anioDeNumero} >= 0`),
  check('castigos_causa_valida', sql`${t.causa} in (${lista(CAUSAS_DE_CASTIGO)})`),
  check('castigos_estado_valido', sql`${t.estado} in ('vigente', 'anulado')`),
  largo('castigos_motivo_largo', t.motivo, 500),
  largo('castigos_respaldo_largo', t.respaldo, 200),
  largo('castigos_regimen_largo', t.regimenIsrDeLaEmpresa, 40),
  ...restriccionesDeAnulacion('castigos', t, 'anulado'),
];

/**
 * Castigo de un cargo incobrable (§6.9 de cartera): baja su saldo con causa, motivo y respaldo (número de demanda,
 * gestiones y, si hay, el archivo). Copia el régimen de ISR de la empresa, que dice si puede tener efecto fiscal.
 * Que el monto no pase del saldo lo cuida el dominio. Correlativo `cuentas-por-cobrar.castigos`. Nunca se borra.
 */
export const castigos = esquemaCuentasPorCobrar.table('castigos', columnasCastigos, (t) => [
  ...llavesCastigos(t),
  ...indicesCastigos(t),
  ...restriccionesCastigos(t),
  politicaPorEmpresa(),
]);

/**
 * Lo que se cobra después de castigar (§6.9 de cartera): reabre saldo por su monto para que el cobro se aplique como
 * cualquier otro. Que la suma no pase del castigo lo cuida el dominio. Nunca se borra.
 */
export const recuperaciones = esquemaCuentasPorCobrar.table(
  'recuperaciones',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    castigoId: uuid().notNull(),
    fecha: date().notNull(),
    monto: numeric({ precision: 14, scale: 2 }).notNull(),
    motivo: text().notNull(),
    estado: text().$type<'vigente' | 'anulado'>().notNull().default('vigente'),
    ...columnasDeAnulacion(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    foreignKey({
      name: 'recuperaciones_castigo_fk',
      columns: [t.castigoId, t.empresaId],
      foreignColumns: [castigos.id, castigos.empresaId],
    }),
    index('recuperaciones_castigo_idx').on(t.castigoId),
    index('recuperaciones_fecha_idx').on(t.empresaId, t.fecha),
    check('recuperaciones_monto_positivo', sql`${t.monto} > 0`),
    check('recuperaciones_estado_valido', sql`${t.estado} in ('vigente', 'anulado')`),
    largo('recuperaciones_motivo_largo', t.motivo, 300),
    ...restriccionesDeAnulacion('recuperaciones', t, 'anulado'),
    politicaPorEmpresa(),
  ],
);
