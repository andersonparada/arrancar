import { and, asc, eq, type SQL } from 'drizzle-orm';
import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import {
  contextoEnCurso,
  transaccionEnCurso,
} from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { AjusteDeSaldo, AjusteNuevo } from '../../dominio/ajuste-de-saldo.js';
import type { RepositorioDeAjustes } from '../../aplicacion/puertos/puertos-de-ajustes.js';
import type { AnulacionConMotivo } from '../../aplicacion/puertos/puertos-de-saldo-a-favor.js';
import { ajustesDeSaldo } from './ajustes-de-saldo.tablas.js';

type Fila = typeof ajustesDeSaldo.$inferSelect;

export const ajusteDeFila = (fila: Fila): AjusteDeSaldo => ({
  id: fila.id,
  clienteId: fila.clienteId,
  documentoId: fila.documentoId,
  montoCentavos: aCentavos(fila.monto),
  fecha: fila.fecha,
  causa: fila.causa,
  motivo: fila.motivo,
  cobroId: fila.cobroId,
  estado: fila.estado,
});

/** Los ajustes de saldo de la cartera; la seguridad por empresa (RLS) limita las filas. */
export class RepositorioDeAjustesDrizzle implements RepositorioDeAjustes {
  async agregar({ montoCentavos, ...nuevo }: AjusteNuevo): Promise<AjusteDeSaldo> {
    const { empresaId } = contextoEnCurso();
    const [fila] = await transaccionEnCurso()
      .insert(ajustesDeSaldo)
      .values({ ...nuevo, empresaId, causa: 'diferencia_menor', monto: deCentavos(montoCentavos) })
      .returning();
    return ajusteDeFila(fila!);
  }

  async buscar(id: string): Promise<AjusteDeSaldo | null> {
    const [fila] = await transaccionEnCurso().select().from(ajustesDeSaldo).where(eq(ajustesDeSaldo.id, id));
    return fila ? ajusteDeFila(fila) : null;
  }

  async bloquear(id: string): Promise<AjusteDeSaldo | null> {
    const [fila] = await transaccionEnCurso()
      .select()
      .from(ajustesDeSaldo)
      .where(eq(ajustesDeSaldo.id, id))
      .for('update');
    return fila ? ajusteDeFila(fila) : null;
  }

  delDocumento(documentoId: string): Promise<AjusteDeSaldo[]> {
    return this.listar(eq(ajustesDeSaldo.documentoId, documentoId));
  }

  vigentesDelCobro(cobroId: string): Promise<AjusteDeSaldo[]> {
    return this.listar(and(eq(ajustesDeSaldo.cobroId, cobroId), eq(ajustesDeSaldo.estado, 'vigente')));
  }

  async anular(id: string, { anuladoPor, motivo }: AnulacionConMotivo): Promise<void> {
    await transaccionEnCurso()
      .update(ajustesDeSaldo)
      .set({ estado: 'anulado', anuladoEn: new Date(), anuladoPor, motivoDeAnulacion: motivo })
      .where(eq(ajustesDeSaldo.id, id));
  }

  private async listar(donde: SQL | undefined): Promise<AjusteDeSaldo[]> {
    const filas = await transaccionEnCurso()
      .select()
      .from(ajustesDeSaldo)
      .where(donde)
      .orderBy(asc(ajustesDeSaldo.creadoEn), asc(ajustesDeSaldo.id));
    return filas.map(ajusteDeFila);
  }
}
