import { and, eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { LineaPorCompletar, SoporteCompletado } from '../../aplicacion/puertos/repositorio-de-ajustes.js';
import { lineasDeAjuste } from './lineas-de-ajuste.tablas.js';

export async function lineaPorCompletar(ajusteId: string, lineaId: string): Promise<LineaPorCompletar | null> {
  const [fila] = await transaccionEnCurso()
    .select({
      id: lineasDeAjuste.id,
      movimientoId: lineasDeAjuste.movimientoId,
      conSoporte: lineasDeAjuste.conSoporte,
      soporteNumero: lineasDeAjuste.soporteNumero,
      soporteArchivoId: lineasDeAjuste.soporteArchivoId,
    })
    .from(lineasDeAjuste)
    .where(and(eq(lineasDeAjuste.id, lineaId), eq(lineasDeAjuste.ajusteId, ajusteId)));
  return fila ? { ...fila, movimientoId: fila.movimientoId! } : null;
}

export async function completarSoporte(lineaId: string, soporte: SoporteCompletado): Promise<void> {
  const { soporteNumero, soporteArchivoId, fecha } = soporte;
  await transaccionEnCurso()
    .update(lineasDeAjuste)
    .set({ soporteNumero, soporteArchivoId, conSoporte: true, soporteCompletadoEl: fecha })
    .where(eq(lineasDeAjuste.id, lineaId));
}
