import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { BajaDelMovimiento } from '../../aplicacion/dto/movimiento-de-lote.dto.js';
import type {
  MovimientoGuardado,
  RepositorioMovimientosDeLote,
} from '../../aplicacion/puertos/repositorio-movimientos-de-lote.js';
import { MovimientoDeLote } from '../../dominio/movimiento-de-lote.js';
import { bajas } from './bajas.tablas.js';
import { lotes } from './lotes.tablas.js';
import { movimientosDeLote as tabla } from './movimientos-de-lote.tablas.js';
import { partos } from './partos.tablas.js';

type Fila = typeof tabla.$inferSelect;

function aEntidad({ id, empresaId, creadoEn, actualizadoEn, creadoPor, actualizadoPor, ...campos }: Fila) {
  return MovimientoDeLote.reconstruir({
    ...campos,
    id: Identificador.desde(id),
    empresaId: Identificador.desde(empresaId),
  });
}

function aFila(movimiento: MovimientoDeLote): typeof tabla.$inferInsert {
  const { id, empresaId, ...datos } = movimiento.instantanea();
  return { ...datos, id: id.valor, empresaId: empresaId.valor };
}

export class RepositorioMovimientosDeLoteDrizzle implements RepositorioMovimientosDeLote {
  async bloquear(loteIds: string[]): Promise<void> {
    await transaccionEnCurso()
      .select({ id: lotes.id })
      .from(lotes)
      .where(inArray(lotes.id, loteIds))
      .orderBy(asc(lotes.id))
      .for('update');
  }

  async delLote(loteId: string): Promise<MovimientoDeLote[]> {
    const filas = await transaccionEnCurso()
      .select()
      .from(tabla)
      .where(eq(tabla.loteId, loteId))
      .orderBy(asc(tabla.fecha), asc(tabla.creadoEn), asc(tabla.renglon), asc(tabla.id));
    return filas.map(aEntidad);
  }

  async buscar(movimientoId: string): Promise<MovimientoDeLote | null> {
    const [fila] = await transaccionEnCurso().select().from(tabla).where(eq(tabla.id, movimientoId));
    return fila ? aEntidad(fila) : null;
  }

  async porClave(claveDeCaptura: string): Promise<MovimientoGuardado[]> {
    const filas = await transaccionEnCurso()
      .select()
      .from(tabla)
      .where(eq(tabla.claveDeCaptura, claveDeCaptura))
      .orderBy(asc(tabla.renglon));
    return filas.map((fila) => ({ movimiento: aEntidad(fila), registradoPor: fila.creadoPor }));
  }

  async delParto(partoId: string): Promise<MovimientoDeLote[]> {
    const filas = await transaccionEnCurso()
      .select()
      .from(tabla)
      .where(and(eq(tabla.partoId, partoId), eq(tabla.estado, 'vigente')))
      .orderBy(asc(tabla.renglon), asc(tabla.id));
    return filas.map(aEntidad);
  }

  async madresDelLibro(loteId: string): Promise<Map<string, string>> {
    const filas = await transaccionEnCurso()
      .selectDistinct({ partoId: partos.id, madreId: partos.madreId })
      .from(tabla)
      .innerJoin(partos, eq(partos.id, tabla.partoId))
      .where(eq(tabla.loteId, loteId));
    return new Map(filas.map((fila) => [fila.partoId, fila.madreId]));
  }

  async delPar(parId: string): Promise<MovimientoDeLote[]> {
    const filas = await transaccionEnCurso()
      .select()
      .from(tabla)
      .where(eq(tabla.parId, parId))
      .orderBy(asc(tabla.renglon));
    return filas.map(aEntidad);
  }

  async deLaBaja(bajaId: string): Promise<MovimientoDeLote | null> {
    const [fila] = await transaccionEnCurso().select().from(tabla).where(eq(tabla.bajaId, bajaId));
    return fila ? aEntidad(fila) : null;
  }

  async deLaCompra(compraId: string): Promise<MovimientoDeLote[]> {
    const filas = await transaccionEnCurso()
      .select()
      .from(tabla)
      .where(and(eq(tabla.compraId, compraId), eq(tabla.estado, 'vigente')))
      .orderBy(asc(tabla.loteId), asc(tabla.id));
    return filas.map(aEntidad);
  }

  async delTraslado(trasladoId: string): Promise<MovimientoDeLote[]> {
    const filas = await transaccionEnCurso()
      .select()
      .from(tabla)
      .where(and(eq(tabla.trasladoId, trasladoId), eq(tabla.estado, 'vigente')))
      .orderBy(asc(tabla.renglon));
    return filas.map(aEntidad);
  }

  async muertesPorBaja(loteId: string): Promise<number> {
    const [fila] = await transaccionEnCurso()
      .select({ cabezas: sql<number>`coalesce(sum(${tabla.cabezas}), 0)::int` })
      .from(tabla)
      .innerJoin(bajas, eq(bajas.id, tabla.bajaId))
      .where(
        and(eq(tabla.loteId, loteId), eq(tabla.estado, 'vigente'), eq(tabla.tipo, 'baja'), eq(bajas.tipo, 'muerte')),
      );
    return fila?.cabezas ?? 0;
  }

  async bajasDelLote(loteId: string): Promise<Map<string, BajaDelMovimiento>> {
    const filas = await transaccionEnCurso()
      .select({ id: bajas.id, tipo: bajas.tipo, causa: bajas.causa })
      .from(bajas)
      .where(eq(bajas.loteId, loteId));
    return new Map(filas.map(({ id, tipo, causa }) => [id, { tipo, causa }]));
  }

  async agregar(movimientos: MovimientoDeLote[]): Promise<void> {
    if (movimientos.length > 0) await transaccionEnCurso().insert(tabla).values(movimientos.map(aFila));
  }

  async guardarAnulacion(movimientos: MovimientoDeLote[]): Promise<void> {
    for (const movimiento of movimientos) {
      const { id, estado, anuladoEn, anuladoPor, motivoDeAnulacion } = movimiento.instantanea();
      await transaccionEnCurso()
        .update(tabla)
        .set({ estado, anuladoEn, anuladoPor, motivoDeAnulacion })
        .where(eq(tabla.id, id.valor));
    }
  }
}
