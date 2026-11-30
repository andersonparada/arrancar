import { and, eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  FotoDelPagoDeIsr,
  PagoDeIsrMensual,
  PagoNuevoDeIsr,
  RepositorioDePagosDeIsr,
} from '../../aplicacion/puertos/puertos-del-isr.js';
import { pagosDeIsrMensual } from './pagos-de-isr-mensual.tablas.js';

type Fila = typeof pagosDeIsrMensual.$inferSelect;

const aPago = (fila: Fila): PagoDeIsrMensual => ({
  id: fila.id,
  periodo: fila.periodo,
  pagadoEn: fila.pagadoEn,
  numeroDeFormulario: fila.numeroDeFormulario,
  foto: fila.foto as FotoDelPagoDeIsr,
});

/** Las marcas de «mes pagado»; RLS limita todo a la empresa de la transacción. */
export class RepositorioDePagosDeIsrDrizzle implements RepositorioDePagosDeIsr {
  async vigenteDe(periodo: string, bloquear: boolean): Promise<PagoDeIsrMensual | null> {
    const consulta = transaccionEnCurso()
      .select()
      .from(pagosDeIsrMensual)
      .where(and(eq(pagosDeIsrMensual.periodo, periodo), eq(pagosDeIsrMensual.estado, 'vigente')));
    const [fila] = await (bloquear ? consulta.for('update') : consulta);
    return fila ? aPago(fila) : null;
  }

  async agregar(empresaId: string, pago: PagoNuevoDeIsr): Promise<PagoDeIsrMensual> {
    const [fila] = await transaccionEnCurso()
      .insert(pagosDeIsrMensual)
      .values({ ...pago, empresaId })
      .returning();
    return aPago(fila!);
  }

  async anular(pagoId: string, { anuladoPor, motivo }: { anuladoPor: string; motivo: string }): Promise<void> {
    await transaccionEnCurso()
      .update(pagosDeIsrMensual)
      .set({ estado: 'anulado', anuladoEn: new Date(), anuladoPor, motivoDeAnulacion: motivo })
      .where(eq(pagosDeIsrMensual.id, pagoId));
  }
}
