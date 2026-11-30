import { and, asc, eq, sql } from 'drizzle-orm';
import {
  contextoEnCurso,
  transaccionEnCurso,
} from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RepositorioDeDecisiones } from '../../aplicacion/puertos/puertos-de-cheques-anulados.js';
import type { DecisionDeCheque, DecisionNueva } from '../../dominio/decision-de-cheque-anulado.js';
import { chequesDeAperturaAnulados } from './cheques-de-apertura-anulados.tablas.js';

const tabla = chequesDeAperturaAnulados;
const vigente = eq(tabla.estado, 'vigente');

type Fila = typeof tabla.$inferSelect;

const aDecision = (fila: Fila): DecisionDeCheque => ({
  id: fila.id,
  movimientoId: fila.movimientoId,
  inversoId: fila.inversoId,
  decision: fila.decision,
  causaDeDescarte: fila.causaDeDescarte,
  proveedorId: fila.proveedorId,
  naturaleza: fila.naturaleza,
  documentoId: fila.documentoId,
  fecha: fila.fecha,
  medioDePago: fila.medioDePago,
  movimientoDePagoId: fila.movimientoDePagoId,
  moduloDelPago: fila.moduloDelPago,
  documentoDelPagoId: fila.documentoDelPagoId,
  motivo: fila.motivo,
  estado: fila.estado,
  deshechaEn: fila.deshechaEn,
  deshechaPor: fila.deshechaPor,
  motivoDeDeshacer: fila.motivoDeDeshacer,
});

/** La tabla tiene seguridad por empresa (RLS): ninguna consulta necesita filtrar por empresa. */
export class RepositorioDeDecisionesDrizzle implements RepositorioDeDecisiones {
  async agregar(id: string, nueva: DecisionNueva): Promise<DecisionDeCheque> {
    const [fila] = await transaccionEnCurso()
      .insert(tabla)
      .values({ ...nueva, id, empresaId: contextoEnCurso().empresaId })
      .returning();
    return aDecision(fila!);
  }

  async vigenteDelCheque(movimientoId: string): Promise<DecisionDeCheque | null> {
    const [fila] = await transaccionEnCurso()
      .select()
      .from(tabla)
      .where(and(eq(tabla.movimientoId, movimientoId), vigente))
      .for('update');
    return fila ? aDecision(fila) : null;
  }

  async vigenteDelPagoSustituto(movimientoId: string): Promise<DecisionDeCheque | null> {
    const [fila] = await transaccionEnCurso()
      .select()
      .from(tabla)
      .where(and(eq(tabla.movimientoDePagoId, movimientoId), vigente));
    return fila ? aDecision(fila) : null;
  }

  async vigentes(): Promise<DecisionDeCheque[]> {
    const filas = await transaccionEnCurso()
      .select()
      .from(tabla)
      .where(vigente)
      .orderBy(asc(tabla.fecha), asc(tabla.creadoEn));
    return filas.map(aDecision);
  }

  async deshacer(id: string, { por, motivo }: { por: string; motivo: string }): Promise<void> {
    await transaccionEnCurso()
      .update(tabla)
      .set({ estado: 'deshecha', deshechaEn: sql`now()`, deshechaPor: por, motivoDeDeshacer: motivo })
      .where(eq(tabla.id, id));
  }
}
