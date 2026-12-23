import { eq, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { MovimientoPrevio, RepositorioDeMovimientos } from '../../aplicacion/puertos/puertos-de-movimientos.js';
import type { MovimientoDeCaja } from '../../dominio/movimiento-de-caja.js';
import { mapeadorDeMovimiento } from './movimiento-de-caja.mapeador.js';
import { movimientosDeCaja } from './movimientos-de-caja.tablas.js';

/** La tabla tiene seguridad por empresa y por alcance de la caja (RLS): solo ve y escribe los de sus cajas. */
export class RepositorioDeMovimientosDrizzle implements RepositorioDeMovimientos {
  async agregar(movimiento: MovimientoDeCaja): Promise<void> {
    await transaccionEnCurso().insert(movimientosDeCaja).values(mapeadorDeMovimiento.aFila(movimiento));
  }

  async agregarSiLaClaveEsNueva(movimiento: MovimientoDeCaja): Promise<boolean> {
    const filas = await transaccionEnCurso()
      .insert(movimientosDeCaja)
      .values(mapeadorDeMovimiento.aFila(movimiento))
      .onConflictDoNothing({
        target: [movimientosDeCaja.empresaId, movimientosDeCaja.claveDeIdempotencia],
        where: sql`clave_de_idempotencia is not null`,
      })
      .returning({ id: movimientosDeCaja.id });
    return filas.length === 1;
  }

  async bloquear(id: string): Promise<MovimientoDeCaja | null> {
    const [fila] = await transaccionEnCurso()
      .select()
      .from(movimientosDeCaja)
      .where(eq(movimientosDeCaja.id, id))
      .for('update');
    return fila ? mapeadorDeMovimiento.aEntidad(fila) : null;
  }

  async previoDeLaClave(clave: string): Promise<MovimientoPrevio | null> {
    const [fila] = await transaccionEnCurso()
      .select({
        id: movimientosDeCaja.id,
        hashDelContenido: movimientosDeCaja.hashDelContenido,
        creadoPor: movimientosDeCaja.creadoPor,
      })
      .from(movimientosDeCaja)
      .where(eq(movimientosDeCaja.claveDeIdempotencia, clave));
    return fila ?? null;
  }

  async guardarConfirmacion(movimiento: MovimientoDeCaja): Promise<void> {
    const { confirmacion, confirmadoPor, movimientoDeBancoId } = movimiento.instantanea();
    await transaccionEnCurso()
      .update(movimientosDeCaja)
      .set({ confirmacion, confirmadoPor, movimientoDeBancoId, confirmadoEn: sql`now()` })
      .where(eq(movimientosDeCaja.id, movimiento.id.valor));
  }

  async guardarAnulacion(
    movimiento: MovimientoDeCaja,
    { anuladoPor, motivo }: { anuladoPor: string; motivo: string },
  ): Promise<void> {
    await transaccionEnCurso()
      .update(movimientosDeCaja)
      .set({ estado: 'anulada', anuladoEn: sql`now()`, anuladoPor, motivoDeAnulacion: motivo })
      .where(eq(movimientosDeCaja.id, movimiento.id.valor));
  }
}
