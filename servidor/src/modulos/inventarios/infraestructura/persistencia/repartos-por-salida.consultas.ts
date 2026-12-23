import { and, eq, sql } from 'drizzle-orm';
import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { CambiosPorSalida, RepartoPorSalida } from '../../dominio/costeo/repartos-por-salida.js';
import { aCentavosEnteros, deCentavosEnteros } from '../../dominio/decimales.js';
import { enTandas } from './en-tandas.js';
import { movimientos } from './movimientos.tablas.js';
import { repartosPorSalida } from './repartos-por-salida.tablas.js';

const columnas = {
  documentoId: repartosPorSalida.documentoId,
  movimientoDeEntradaId: repartosPorSalida.movimientoDeEntradaId,
  movimientoDeSalidaId: repartosPorSalida.movimientoDeSalidaId,
  monto: repartosPorSalida.monto,
};

const aReparto = (fila: Omit<RepartoPorSalida, 'monto'> & { monto: string }): RepartoPorSalida => ({
  ...fila,
  monto: aCentavosEnteros(fila.monto),
});

export async function repartosPorSalidaDelArticulo(articuloId: string): Promise<RepartoPorSalida[]> {
  const filas = await transaccionEnCurso()
    .select(columnas)
    .from(repartosPorSalida)
    .innerJoin(movimientos, eq(movimientos.id, repartosPorSalida.movimientoDeEntradaId))
    .where(eq(movimientos.articuloId, articuloId));
  return filas.map(aReparto);
}

export async function repartosPorSalidaDe(documentoId: string): Promise<RepartoPorSalida[]> {
  const filas = await transaccionEnCurso()
    .select(columnas)
    .from(repartosPorSalida)
    .where(eq(repartosPorSalida.documentoId, documentoId));
  return filas.map(aReparto);
}

const laFila = (r: RepartoPorSalida) =>
  and(
    eq(repartosPorSalida.documentoId, r.documentoId),
    eq(repartosPorSalida.movimientoDeEntradaId, r.movimientoDeEntradaId),
    eq(repartosPorSalida.movimientoDeSalidaId, r.movimientoDeSalidaId),
  );

/** Derivado, como las capas: se escribe solo lo que cambió, sin auditar fila por fila. */
export async function guardarCambiosPorSalida({ escribir, quitar }: CambiosPorSalida): Promise<void> {
  for (const reparto of quitar) await transaccionEnCurso().delete(repartosPorSalida).where(laFila(reparto));
  for (const tanda of enTandas(escribir)) {
    const empresaId = deLaTransaccion.empresa();
    await transaccionEnCurso()
      .insert(repartosPorSalida)
      .values(tanda.map((r) => ({ ...r, empresaId, monto: deCentavosEnteros(r.monto) })))
      .onConflictDoUpdate({
        target: [
          repartosPorSalida.documentoId,
          repartosPorSalida.movimientoDeEntradaId,
          repartosPorSalida.movimientoDeSalidaId,
        ],
        set: { monto: sql`excluded.monto`, actualizadoEn: sql`now()`, actualizadoPor: sql`excluded.creado_por` },
      });
  }
}
