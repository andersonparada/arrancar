import { and, count, eq, isNotNull } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RepositorioDeCuotas } from '../../aplicacion/puertos/repositorio-de-cuotas.js';
import { cuotasDeTarjeta } from './cuotas-de-tarjeta.tablas.js';

/** La tabla tiene seguridad por empresa (RLS); la cascada de la llave borra las cuotas con el cargo. */
export class RepositorioDeCuotasDrizzle implements RepositorioDeCuotas {
  async reemplazar(empresaId: string, movimientoId: string, montos: string[]): Promise<void> {
    const transaccion = transaccionEnCurso();
    await transaccion.delete(cuotasDeTarjeta).where(eq(cuotasDeTarjeta.movimientoId, movimientoId));
    if (montos.length === 0) return;
    await transaccion
      .insert(cuotasDeTarjeta)
      .values(montos.map((monto, indice) => ({ empresaId, movimientoId, numero: indice + 1, monto })));
  }

  async hayMarcadas(movimientoId: string): Promise<boolean> {
    const [fila] = await transaccionEnCurso()
      .select({ id: cuotasDeTarjeta.id })
      .from(cuotasDeTarjeta)
      .where(and(eq(cuotasDeTarjeta.movimientoId, movimientoId), isNotNull(cuotasDeTarjeta.conciliacionId)))
      .limit(1);
    return fila !== undefined;
  }

  async cuantas(movimientoId: string): Promise<number> {
    const [fila] = await transaccionEnCurso()
      .select({ total: count() })
      .from(cuotasDeTarjeta)
      .where(eq(cuotasDeTarjeta.movimientoId, movimientoId));
    return fila?.total ?? 0;
  }
}
