import { sql, type SQL } from 'drizzle-orm';
import { RUBROS_DE_PATRIMONIO } from '../../dominio/rubros.js';
import { cuentas } from './cuentas.tablas.js';
import { lineasDePartida } from './lineas-de-partida.tablas.js';
import { partidas } from './partidas.tablas.js';

/** Las partidas de cierre contabilizadas (con RLS: solo las de la empresa activa), dentro de una subconsulta. */
const cierresDe = (condicion: SQL): SQL =>
  sql`from ${partidas} c where c.tipo = 'cierre' and c.estado = 'contabilizada' and ${condicion}`;

export const hayCierreHasta = (corte: string): SQL =>
  sql`exists (select 1 ${cierresDe(sql`c.fecha <= ${corte}::date`)})`;

export const cierreDelEjercicio = (ejercicio: number): SQL =>
  sql`(${partidas.tipo} = 'cierre' and ${partidas.ejercicio} = ${ejercicio})`;

/** Ninguna línea de la partida sale del patrimonio: es un traslado, una reserva o una capitalización. */
export const soloMuevePatrimonio = (): SQL => sql`not exists (
  select 1 from ${lineasDePartida} l join ${cuentas} cu on cu.id = l.cuenta_id
   where l.partida_id = ${partidas.id} and (cu.rubro is null or cu.rubro not in ${[...RUBROS_DE_PATRIMONIO]})
)`;

/**
 * En una cuenta de resultados, el auxiliar por tercero no lleva las partidas de cierre (no tienen tercero) y por eso
 * tampoco arrastra los ejercicios que ya estaban cerrados antes del rango. Las demás cuentas no cambian.
 */
export const sinCierreEnResultados = (cuentaId: string, desde: string): SQL => sql`(
  not exists (select 1 from ${cuentas} cu where cu.id = ${cuentaId} and cu.tipo = 'resultados')
  or (${partidas.tipo} <> 'cierre' and ${partidas.ejercicio} > coalesce(
    (select max(c.ejercicio) ${cierresDe(sql`c.fecha < ${desde}::date`)}), 0))
)`;
