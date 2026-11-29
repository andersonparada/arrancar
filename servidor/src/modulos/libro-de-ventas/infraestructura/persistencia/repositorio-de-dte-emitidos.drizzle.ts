import { asc, eq, inArray, type SQL } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RepositorioDeDteEmitidos } from '../../aplicacion/puertos/puertos-de-la-bandeja.js';
import type { DteEmitido, DteEmitidoId } from '../../dominio/bandeja/dte-emitido.js';
import { mapeadorDeDteEmitido } from './dte-emitido.mapeador.js';
import { dteEmitidos } from './dte-emitidos.tablas.js';

/** La tabla tiene seguridad por empresa (RLS): ninguna consulta necesita filtrar por empresa. */
export class RepositorioDeDteEmitidosDrizzle implements RepositorioDeDteEmitidos {
  buscar(id: DteEmitidoId): Promise<DteEmitido | null> {
    return this.buscarDonde(eq(dteEmitidos.id, id.valor), false);
  }

  bloquear(id: DteEmitidoId): Promise<DteEmitido | null> {
    return this.buscarDonde(eq(dteEmitidos.id, id.valor), true);
  }

  async buscarVarias(ids: readonly string[]): Promise<DteEmitido[]> {
    if (ids.length === 0) return [];
    const filas = await transaccionEnCurso()
      .select()
      .from(dteEmitidos)
      .where(inArray(dteEmitidos.id, [...ids]))
      .orderBy(asc(dteEmitidos.fechaEmision), asc(dteEmitidos.serie), asc(dteEmitidos.numero));
    return filas.map((fila) => mapeadorDeDteEmitido.aEntidad(fila));
  }

  buscarPorAutorizacion(autorizacionFel: string, bloquear = false): Promise<DteEmitido | null> {
    return this.buscarDonde(eq(dteEmitidos.autorizacionFel, autorizacionFel), bloquear);
  }

  buscarPorDocumento(documentoId: string, bloquear = false): Promise<DteEmitido | null> {
    return this.buscarDonde(eq(dteEmitidos.documentoId, documentoId), bloquear);
  }

  async agregar(dte: DteEmitido): Promise<void> {
    await transaccionEnCurso().insert(dteEmitidos).values(mapeadorDeDteEmitido.aFila(dte));
  }

  async guardar(dte: DteEmitido): Promise<void> {
    await transaccionEnCurso()
      .update(dteEmitidos)
      .set(mapeadorDeDteEmitido.aCambios(dte))
      .where(eq(dteEmitidos.id, dte.id.valor));
  }

  async quitarFacturaAfectada(documentoId: string): Promise<void> {
    await transaccionEnCurso()
      .update(dteEmitidos)
      .set({ documentoAfectadoId: null })
      .where(eq(dteEmitidos.documentoAfectadoId, documentoId));
  }

  private async buscarDonde(condicion: SQL, bloquear: boolean): Promise<DteEmitido | null> {
    const consulta = transaccionEnCurso().select().from(dteEmitidos).where(condicion);
    const [fila] = await (bloquear ? consulta.for('update') : consulta);
    return fila ? mapeadorDeDteEmitido.aEntidad(fila) : null;
  }
}
