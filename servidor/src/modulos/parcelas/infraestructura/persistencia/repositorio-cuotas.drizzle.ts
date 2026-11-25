import { and, asc, eq, inArray } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RepositorioCuotas } from '../../aplicacion/puertos/cuotas.js';
import type { CuotaDeRenta, CuotaDeRentaId } from '../../dominio/cuota-de-renta.js';
import { contratos } from './contratos.tablas.js';
import { mapeadorDeCuota } from './cuota-de-renta.mapeador.js';
import { cuotasDeRenta } from './cuotas-de-renta.tablas.js';

/**
 * La tabla solo tiene seguridad por empresa; para una cuota sola se exige que su contrato sea visible (el contrato filtra
 * por localidad). El bloqueo es solo de la cuota: la subconsulta no bloquea el contrato.
 */
export class RepositorioCuotasDrizzle implements RepositorioCuotas {
  async buscarBloqueando(id: CuotaDeRentaId): Promise<CuotaDeRenta | null> {
    const contratosVisibles = transaccionEnCurso().select({ id: contratos.id }).from(contratos);
    const [fila] = await transaccionEnCurso()
      .select()
      .from(cuotasDeRenta)
      .where(and(eq(cuotasDeRenta.id, id.valor), inArray(cuotasDeRenta.contratoId, contratosVisibles)))
      .for('update');
    return fila ? mapeadorDeCuota.aEntidad(fila) : null;
  }

  async agregar(cuotas: CuotaDeRenta[]): Promise<void> {
    if (cuotas.length === 0) return;
    await transaccionEnCurso()
      .insert(cuotasDeRenta)
      .values(cuotas.map((cuota) => mapeadorDeCuota.aFila(cuota)));
  }

  async guardar(cuota: CuotaDeRenta): Promise<void> {
    await transaccionEnCurso()
      .update(cuotasDeRenta)
      .set(mapeadorDeCuota.aFila(cuota))
      .where(eq(cuotasDeRenta.id, cuota.id.valor));
  }

  async todasDelContrato(contratoId: string): Promise<CuotaDeRenta[]> {
    const filas = await transaccionEnCurso()
      .select()
      .from(cuotasDeRenta)
      .where(eq(cuotasDeRenta.contratoId, contratoId))
      .orderBy(asc(cuotasDeRenta.numero));
    return filas.map((fila) => mapeadorDeCuota.aEntidad(fila));
  }

  async quitar(cuotas: CuotaDeRenta[]): Promise<void> {
    if (cuotas.length === 0) return;
    await transaccionEnCurso()
      .delete(cuotasDeRenta)
      .where(
        inArray(
          cuotasDeRenta.id,
          cuotas.map(({ id }) => id.valor),
        ),
      );
  }
}
