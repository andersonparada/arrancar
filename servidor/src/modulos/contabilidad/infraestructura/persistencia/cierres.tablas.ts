import { sql } from 'drizzle-orm';
import {
  check,
  foreignKey,
  index,
  numeric,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  type PgColumn,
} from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { DESTINOS_DEL_RESULTADO, type DestinoDelResultado } from '../../dominio/cierre/destino-del-resultado.js';
import { esquemaContabilidad } from './esquema.tablas.js';
import { partidas } from './partidas.tablas.js';

const enSql = (valores: readonly string[]) => sql.raw(valores.map((valor) => `'${valor}'`).join(', '));
const monto = () => numeric({ precision: 14, scale: 2 }).notNull();

const columnasDeCierres = {
  id: idPrimario(),
  empresaId: uuid()
    .notNull()
    .references(() => empresas.id, { onDelete: 'cascade' }),
  ejercicio: smallint().notNull(),
  /** Nula si el año no tuvo resultados. */
  partidaDeCierreId: uuid(),
  /** Nula si no había nada que trasladar. */
  partidaDeTrasladoId: uuid(),
  /** La foto fiscal al 31 de diciembre; nula sin datos fiscales. */
  tipoDePersona: text(),
  regimenIva: text(),
  regimenIsr: text(),
  destino: text().$type<DestinoDelResultado>().notNull(),
  /** La utilidad es positiva y la pérdida negativa. */
  resultado: monto(),
  resultadoDeAnteriores: monto(),
  resultadoNetoDeLaApertura: monto(),
  isrRegistrado: monto(),
  retirosTrasladados: monto(),
  anuladoEn: timestamp({ withTimezone: true }),
  anuladoPor: uuid(),
  motivoDeAnulacion: text(),
  ...marcasDeTiempo,
  ...autoria,
};

type Columnas = Record<keyof typeof columnasDeCierres, PgColumn>;

/** Compuestas con la empresa: PostgreSQL no aplica la seguridad por empresa al revisar una llave foránea. */
const llaves = (t: Columnas) => [
  foreignKey({
    name: 'cierres_de_ejercicio_cierre_fk',
    columns: [t.partidaDeCierreId, t.empresaId],
    foreignColumns: [partidas.id, partidas.empresaId],
  }),
  foreignKey({
    name: 'cierres_de_ejercicio_traslado_fk',
    columns: [t.partidaDeTrasladoId, t.empresaId],
    foreignColumns: [partidas.id, partidas.empresaId],
  }),
  index('cierres_de_ejercicio_cierre_idx').on(t.partidaDeCierreId, t.empresaId),
  index('cierres_de_ejercicio_traslado_idx').on(t.partidaDeTrasladoId, t.empresaId),
];

const reglas = (t: Columnas) => [
  uniqueIndex('cierres_de_ejercicio_vigente_unico')
    .on(t.empresaId, t.ejercicio)
    .where(sql`${t.anuladoEn} is null`),
  check('cierres_de_ejercicio_ejercicio_valido', sql`${t.ejercicio} between 2000 and 2999`),
  check('cierres_de_ejercicio_destino_valido', sql`${t.destino} in (${enSql(DESTINOS_DEL_RESULTADO)})`),
  check(
    'cierres_de_ejercicio_anulacion_completa',
    sql`num_nonnulls(${t.anuladoEn}, ${t.anuladoPor}, ${t.motivoDeAnulacion}) in (0, 3)`,
  ),
  check(
    'cierres_de_ejercicio_motivo_largo',
    sql`${t.motivoDeAnulacion} is null or char_length(btrim(${t.motivoDeAnulacion})) between 1 and 500`,
  ),
];

/**
 * La constancia de cada ejercicio cerrado (`docs/modulos/planes-2026-12-28/CIERRE-ANUAL.md` §3.2). Al reabrir se anula y
 * nunca se borra: lo cuidan los disparadores. Quién cerró y con qué revisión está en la fila del período 13.
 */
export const cierresDeEjercicio = esquemaContabilidad.table('cierres_de_ejercicio', columnasDeCierres, (t) => [
  ...llaves(t),
  ...reglas(t),
  politicaPorEmpresa(),
]);
