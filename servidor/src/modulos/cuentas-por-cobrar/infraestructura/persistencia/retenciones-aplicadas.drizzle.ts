import { eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RetencionesAplicadas } from '../../aplicacion/puertos/puertos-de-anulacion.js';
import { retencionesAplicadas } from './retenciones-aplicadas.tablas.js';

/** Una retención aplicada a la vez; la seguridad por empresa (RLS) limita las filas. */
export class RetencionesAplicadasDrizzle implements RetencionesAplicadas {
  async cobroDe(retencionAplicadaId: string): Promise<string | null> {
    const [fila] = await transaccionEnCurso()
      .select({ cobroId: retencionesAplicadas.cobroId })
      .from(retencionesAplicadas)
      .where(eq(retencionesAplicadas.id, retencionAplicadaId));
    return fila?.cobroId ?? null;
  }

  async desactivar(retencionAplicadaId: string): Promise<void> {
    await transaccionEnCurso()
      .update(retencionesAplicadas)
      .set({ vigente: false, actualizadoEn: new Date() })
      .where(eq(retencionesAplicadas.id, retencionAplicadaId));
  }
}
