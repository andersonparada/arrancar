import { and, desc, eq } from 'drizzle-orm';
import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  PagoDeIsrPorGuardar,
  RepositorioDePagosDeIsr,
} from '../../aplicacion/puertos/puertos-de-declaraciones.js';
import type { PagoDeIsrRetenido } from '../../dominio/declaraciones/datos-de-declaracion.js';
import { pagoDeIsrRetenido } from './declaraciones.mapeadores.js';
import { pagosDeIsrRetenido } from './pagos-de-isr-retenido.tablas.js';

/** Guarda y recupera los pagos del ISR retenido; la seguridad por empresa (RLS) la pone la base. */
export class RepositorioDePagosDeIsrDrizzle implements RepositorioDePagosDeIsr {
  async agregar({ montoCentavos, ...resto }: PagoDeIsrPorGuardar): Promise<void> {
    await transaccionEnCurso()
      .insert(pagosDeIsrRetenido)
      .values({ ...resto, empresaId: deLaTransaccion.empresa(), monto: deCentavos(montoCentavos) });
  }

  async bloquear(id: string): Promise<PagoDeIsrRetenido | null> {
    await transaccionEnCurso()
      .select({ id: pagosDeIsrRetenido.id })
      .from(pagosDeIsrRetenido)
      .where(eq(pagosDeIsrRetenido.id, id))
      .for('update');
    return this.buscar(id);
  }

  async buscar(id: string): Promise<PagoDeIsrRetenido | null> {
    const [fila] = await transaccionEnCurso().select().from(pagosDeIsrRetenido).where(eq(pagosDeIsrRetenido.id, id));
    return fila ? pagoDeIsrRetenido(fila) : null;
  }

  async vigenteDelMes(mes: string): Promise<PagoDeIsrRetenido | null> {
    const [fila] = await transaccionEnCurso()
      .select()
      .from(pagosDeIsrRetenido)
      .where(and(eq(pagosDeIsrRetenido.mes, mes), eq(pagosDeIsrRetenido.estado, 'vigente')));
    return fila ? pagoDeIsrRetenido(fila) : null;
  }

  async anular(id: string, anulacion: { fecha: string; motivo: string }): Promise<void> {
    await transaccionEnCurso()
      .update(pagosDeIsrRetenido)
      .set({ estado: 'anulado', fechaDeAnulacion: anulacion.fecha, motivoDeAnulacion: anulacion.motivo })
      .where(eq(pagosDeIsrRetenido.id, id));
  }

  async listar(): Promise<PagoDeIsrRetenido[]> {
    const filas = await transaccionEnCurso()
      .select()
      .from(pagosDeIsrRetenido)
      .orderBy(desc(pagosDeIsrRetenido.mes), desc(pagosDeIsrRetenido.creadoEn))
      .limit(200);
    return filas.map(pagoDeIsrRetenido);
  }

  async delMovimiento(movimientoId: string): Promise<PagoDeIsrRetenido[]> {
    const filas = await transaccionEnCurso()
      .select()
      .from(pagosDeIsrRetenido)
      .where(eq(pagosDeIsrRetenido.movimientoId, movimientoId));
    return filas.map(pagoDeIsrRetenido);
  }
}
