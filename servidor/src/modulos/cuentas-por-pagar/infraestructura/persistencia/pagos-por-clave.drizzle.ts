import { eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { PagoConClave, PagosPorClave } from '../../aplicacion/puertos/puertos-del-dinero-guardado.js';
import { pagos } from './pagos.tablas.js';

export class PagosPorClaveDrizzle implements PagosPorClave {
  async buscar(clave: string): Promise<PagoConClave | null> {
    const [fila] = await transaccionEnCurso()
      .select({ id: pagos.id, hashDelContenido: pagos.hashDelContenido, estado: pagos.estado })
      .from(pagos)
      .where(eq(pagos.claveDeIdempotencia, clave));
    return fila ?? null;
  }
}
