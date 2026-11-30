import { and, eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  CierreDeDisputa,
  DisputaNueva,
  RepositorioDeDisputas,
} from '../../aplicacion/puertos/puertos-de-disputas.js';
import type { DisputaDeAnulacion } from '../../dominio/disputa-de-anulacion.js';
import { disputasDeAnulacion } from './disputas-de-anulacion.tablas.js';

type Fila = typeof disputasDeAnulacion.$inferSelect;

const aDominio = (fila: Fila): DisputaDeAnulacion => ({
  id: fila.id,
  documentoId: fila.documentoId,
  motivo: fila.motivo,
  pruebaDePago: fila.pruebaDePago,
  periodoLimite: fila.periodoLimite,
  situacion: fila.situacion,
  documentoNuevoId: fila.documentoNuevoId,
  motivoDelCierre: fila.motivoDelCierre,
  origen: fila.origen,
});

/** Las disputas de la empresa activa (RLS por empresa): ninguna consulta filtra por empresa. */
export class RepositorioDeDisputasDrizzle implements RepositorioDeDisputas {
  async abiertaDe(documentoId: string): Promise<DisputaDeAnulacion | null> {
    const [fila] = await transaccionEnCurso()
      .select()
      .from(disputasDeAnulacion)
      .where(and(eq(disputasDeAnulacion.documentoId, documentoId), eq(disputasDeAnulacion.situacion, 'abierta')));
    return fila ? aDominio(fila) : null;
  }

  async abrir(disputa: DisputaNueva): Promise<DisputaDeAnulacion> {
    const [fila] = await transaccionEnCurso().insert(disputasDeAnulacion).values(disputa).returning();
    return aDominio(fila!);
  }

  async cerrar(disputaId: string, cierre: CierreDeDisputa): Promise<void> {
    await transaccionEnCurso()
      .update(disputasDeAnulacion)
      .set({
        situacion: cierre.situacion,
        motivoDelCierre: cierre.motivo,
        documentoNuevoId: cierre.documentoNuevoId,
        cerradaEn: new Date(),
        cerradaPor: cierre.cerradaPor,
      })
      .where(eq(disputasDeAnulacion.id, disputaId));
  }

  async yaAclaro(documentoId: string): Promise<boolean> {
    const [fila] = await transaccionEnCurso()
      .select({ id: disputasDeAnulacion.id })
      .from(disputasDeAnulacion)
      .where(eq(disputasDeAnulacion.documentoNuevoId, documentoId));
    return fila !== undefined;
  }
}
