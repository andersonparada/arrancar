import { and, count, eq, inArray, ne, type SQL } from 'drizzle-orm';
import type { AnyPgColumn, PgTable } from 'drizzle-orm/pg-core';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { UsoDelFondo } from '../../dominio/fondos.js';
import { arqueos } from './arqueos.tablas.js';
import { cambiosDeMonto } from './cambios-de-monto.tablas.js';
import { comprobantes } from './comprobantes.tablas.js';
import { reposiciones } from './reposiciones.tablas.js';
import { valesProvisionales } from './vales-provisionales.tablas.js';

async function contar(
  tabla: PgTable & { fondoId: AnyPgColumn },
  condicion: SQL | undefined,
): Promise<Map<string, number>> {
  const filas = await transaccionEnCurso()
    .select({ fondoId: tabla.fondoId, total: count() })
    .from(tabla)
    .where(condicion)
    .groupBy(tabla.fondoId);
  return new Map(filas.map(({ fondoId, total }) => [fondoId as string, total]));
}

/** Cuánto tiene ya cada fondo: comprobantes, arqueos y reposiciones vigentes y vales sin anular. */
export async function usosDe(ids: readonly string[]): Promise<Map<string, UsoDelFondo>> {
  const de = (columna: AnyPgColumn) => inArray(columna, [...ids]);
  const deComprobantes = await contar(comprobantes, and(de(comprobantes.fondoId), eq(comprobantes.estado, 'vigente')));
  const deArqueos = await contar(arqueos, and(de(arqueos.fondoId), eq(arqueos.estado, 'vigente')));
  const deReposiciones = await contar(reposiciones, and(de(reposiciones.fondoId), eq(reposiciones.estado, 'vigente')));
  const deVales = await contar(
    valesProvisionales,
    and(de(valesProvisionales.fondoId), ne(valesProvisionales.estado, 'anulado')),
  );
  return new Map(
    ids.map((id) => [
      id,
      {
        comprobantes: deComprobantes.get(id) ?? 0,
        arqueos: deArqueos.get(id) ?? 0,
        reposiciones: deReposiciones.get(id) ?? 0,
        vales: deVales.get(id) ?? 0,
      },
    ]),
  );
}

/** Cuántos cambios de monto vigentes tiene cada fondo. */
export function cambiosVigentesDe(ids: readonly string[]): Promise<Map<string, number>> {
  return contar(cambiosDeMonto, and(inArray(cambiosDeMonto.fondoId, [...ids]), eq(cambiosDeMonto.estado, 'vigente')));
}
