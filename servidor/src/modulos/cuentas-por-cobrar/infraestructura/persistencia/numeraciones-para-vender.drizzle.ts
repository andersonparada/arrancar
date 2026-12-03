import { and, eq, isNull, or, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { NumeracionElegida, NumeracionesParaVender } from '../../aplicacion/puertos/puertos-de-ventas.js';
import { numeracionesDeControl } from './numeraciones-de-control.tablas.js';

/**
 * La numeración de las ventas de una forma en una caja (§25.4): la de la caja gana sobre la general. Con `for share`,
 * que choca con el `for update` de editar, inactivar o reemplazar: ninguna venta toma número de una numeración que se
 * está inactivando. El que la vuelve a elegir con otra sentencia es `ElegirNumeracion`.
 */
export class NumeracionesParaVenderDrizzle implements NumeracionesParaVender {
  async elegir({ formaId, cajaId }: { formaId: string; cajaId: string }): Promise<NumeracionElegida | null> {
    const [fila] = await transaccionEnCurso()
      .select({ id: numeracionesDeControl.id, prefijo: numeracionesDeControl.prefijo })
      .from(numeracionesDeControl)
      .where(
        and(
          eq(numeracionesDeControl.documento, 'venta'),
          eq(numeracionesDeControl.formaId, formaId),
          eq(numeracionesDeControl.activa, true),
          or(eq(numeracionesDeControl.cajaId, cajaId), isNull(numeracionesDeControl.cajaId)),
        ),
      )
      .orderBy(sql`${numeracionesDeControl.cajaId} nulls last`)
      .limit(1)
      .for('share');
    return fila ?? null;
  }
}
