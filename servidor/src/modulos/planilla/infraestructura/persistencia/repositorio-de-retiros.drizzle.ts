import { eq, or } from 'drizzle-orm';
import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  LiquidacionPorGuardar,
  RepositorioDeRetiros,
  RetiroPorGuardar,
} from '../../aplicacion/puertos/puertos-de-pagos.js';
import type { RetiroDePlanilla } from '../../dominio/pagos/datos-de-pago.js';
import { retiroDePlanilla } from './pagos.mapeadores.js';
import { retirosDeEfectivo } from './retiros-de-efectivo.tablas.js';

/** Guarda y recupera los retiros de efectivo; la seguridad por empresa (RLS) la pone la base. */
export class RepositorioDeRetirosDrizzle implements RepositorioDeRetiros {
  async agregar(retiro: RetiroPorGuardar): Promise<void> {
    const { montoCentavos, ...resto } = retiro;
    await transaccionEnCurso()
      .insert(retirosDeEfectivo)
      .values({ ...resto, empresaId: deLaTransaccion.empresa(), monto: deCentavos(montoCentavos) });
  }

  async bloquear(id: string): Promise<RetiroDePlanilla | null> {
    await transaccionEnCurso()
      .select({ id: retirosDeEfectivo.id })
      .from(retirosDeEfectivo)
      .where(eq(retirosDeEfectivo.id, id))
      .for('update');
    return this.buscar(id);
  }

  async buscar(id: string): Promise<RetiroDePlanilla | null> {
    const [fila] = await transaccionEnCurso().select().from(retirosDeEfectivo).where(eq(retirosDeEfectivo.id, id));
    return fila ? retiroDePlanilla(fila) : null;
  }

  async liquidar(id: string, liquidacion: LiquidacionPorGuardar): Promise<void> {
    await transaccionEnCurso()
      .update(retirosDeEfectivo)
      .set({
        estado: 'liquidado',
        sobrante: deCentavos(liquidacion.sobranteCentavos),
        faltante: deCentavos(liquidacion.faltanteCentavos),
        motivoDeFaltante: liquidacion.motivoDeFaltante,
        destinoDelFaltante: liquidacion.destinoDelFaltante,
        custodioTerceroId: liquidacion.custodioTerceroId,
        movimientoDeDepositoId: liquidacion.movimientoDeDepositoId,
      })
      .where(eq(retirosDeEfectivo.id, id));
  }

  async anular(id: string, anulacion: { fecha: string; motivo: string }): Promise<void> {
    await transaccionEnCurso()
      .update(retirosDeEfectivo)
      .set({ estado: 'anulado', fechaDeAnulacion: anulacion.fecha, motivoDeAnulacion: anulacion.motivo })
      .where(eq(retirosDeEfectivo.id, id));
  }

  async delMovimiento(movimientoId: string): Promise<RetiroDePlanilla[]> {
    const filas = await transaccionEnCurso()
      .select()
      .from(retirosDeEfectivo)
      .where(
        or(
          eq(retirosDeEfectivo.movimientoId, movimientoId),
          eq(retirosDeEfectivo.movimientoDeDepositoId, movimientoId),
        ),
      );
    return filas.map(retiroDePlanilla);
  }
}
