import { and, eq, inArray } from 'drizzle-orm';
import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { PagoPorGuardar, RepositorioDePagos } from '../../aplicacion/puertos/puertos-de-pagos.js';
import type { ConstanciaDeEntrega, PagoDePlanilla } from '../../dominio/pagos/datos-de-pago.js';
import { pagoDePlanilla, reciboDelPago } from './pagos.mapeadores.js';
import { pagosDeRecibos } from './pagos-de-recibos.tablas.js';
import { pagos } from './pagos.tablas.js';
import { recibos } from './recibos.tablas.js';
import { trabajadores } from './trabajadores.tablas.js';

/** Los recibos de cada pago, con la persona de cada uno. */
export async function pagosConSusRecibos(filas: (typeof pagos.$inferSelect)[]): Promise<PagoDePlanilla[]> {
  if (filas.length === 0) return [];
  const delPago = await transaccionEnCurso()
    .select({ fila: pagosDeRecibos, trabajadorId: recibos.trabajadorId, terceroId: trabajadores.terceroId })
    .from(pagosDeRecibos)
    .innerJoin(recibos, eq(recibos.id, pagosDeRecibos.reciboId))
    .innerJoin(trabajadores, eq(trabajadores.id, recibos.trabajadorId))
    .where(
      inArray(
        pagosDeRecibos.pagoId,
        filas.map(({ id }) => id),
      ),
    )
    .orderBy(pagosDeRecibos.creadoEn, pagosDeRecibos.id);
  return filas.map((fila) =>
    pagoDePlanilla(
      fila,
      delPago.filter((r) => r.fila.pagoId === fila.id).map((r) => reciboDelPago(r.fila, r)),
    ),
  );
}

/** El renglón vigente de ese recibo en ese pago. */
const delRecibo = (pagoId: string, reciboId: string) =>
  and(eq(pagosDeRecibos.pagoId, pagoId), eq(pagosDeRecibos.reciboId, reciboId), eq(pagosDeRecibos.vigente, true));

/** Guarda y recupera los pagos de planilla; la seguridad por empresa, localidad y grupo (RLS) la pone la base. */
export class RepositorioDePagosDrizzle implements RepositorioDePagos {
  async agregar(pago: PagoPorGuardar): Promise<void> {
    const transaccion = transaccionEnCurso();
    await transaccion.insert(pagos).values({
      id: pago.id,
      empresaId: deLaTransaccion.empresa(),
      numero: pago.numero,
      anio: pago.anio,
      forma: pago.forma,
      fecha: pago.fecha,
      monto: deCentavos(pago.montoCentavos),
      movimientoId: pago.movimientoId,
      retiroId: pago.retiroId,
      pagador: pago.pagador,
    });
    await transaccion.insert(pagosDeRecibos).values(pago.recibos.map((item) => this.filaDeRecibo(pago, item)));
    await transaccion
      .update(recibos)
      .set({ estadoDePago: 'pagado' })
      .where(
        inArray(
          recibos.id,
          pago.recibos.map(({ recibo }) => recibo.reciboId),
        ),
      );
  }

  async bloquear(id: string): Promise<PagoDePlanilla | null> {
    await transaccionEnCurso().select({ id: pagos.id }).from(pagos).where(eq(pagos.id, id)).for('update');
    return this.buscar(id);
  }

  async buscar(id: string): Promise<PagoDePlanilla | null> {
    const filas = await transaccionEnCurso().select().from(pagos).where(eq(pagos.id, id));
    return (await pagosConSusRecibos(filas))[0] ?? null;
  }

  async anular(id: string, anulacion: { fecha: string; motivo: string }): Promise<void> {
    const transaccion = transaccionEnCurso();
    const delPago = await transaccion
      .select({ reciboId: pagosDeRecibos.reciboId })
      .from(pagosDeRecibos)
      .where(and(eq(pagosDeRecibos.pagoId, id), eq(pagosDeRecibos.vigente, true)));
    await transaccion
      .update(pagos)
      .set({ estado: 'anulado', fechaDeAnulacion: anulacion.fecha, motivoDeAnulacion: anulacion.motivo })
      .where(eq(pagos.id, id));
    await transaccion.update(pagosDeRecibos).set({ vigente: false }).where(eq(pagosDeRecibos.pagoId, id));
    if (delPago.length === 0) return;
    await transaccion
      .update(recibos)
      .set({ estadoDePago: 'pendiente' })
      .where(
        inArray(
          recibos.id,
          delPago.map(({ reciboId }) => reciboId),
        ),
      );
  }

  async marcarEntrega(
    pagoId: string,
    entrega: { reciboId: string; usuarioId: string; constancia: ConstanciaDeEntrega },
  ): Promise<void> {
    await transaccionEnCurso()
      .update(pagosDeRecibos)
      .set({ entregadoEn: new Date(), entregadoPor: entrega.usuarioId, constancia: entrega.constancia })
      .where(delRecibo(pagoId, entrega.reciboId));
  }

  async deshacerEntrega(pagoId: string, reciboId: string): Promise<void> {
    await transaccionEnCurso()
      .update(pagosDeRecibos)
      .set({ entregadoEn: null, entregadoPor: null, constancia: null })
      .where(delRecibo(pagoId, reciboId));
  }

  async quitarRecibo(
    pagoId: string,
    { reciboId, montoRestanteCentavos }: { reciboId: string; montoRestanteCentavos: number },
  ): Promise<void> {
    const transaccion = transaccionEnCurso();
    await transaccion.update(pagosDeRecibos).set({ vigente: false }).where(delRecibo(pagoId, reciboId));
    await transaccion
      .update(pagos)
      .set({ monto: deCentavos(montoRestanteCentavos) })
      .where(eq(pagos.id, pagoId));
    await transaccion.update(recibos).set({ estadoDePago: 'pendiente' }).where(eq(recibos.id, reciboId));
  }

  async delMovimiento(movimientoId: string): Promise<PagoDePlanilla[]> {
    const filas = await transaccionEnCurso().select().from(pagos).where(eq(pagos.movimientoId, movimientoId));
    return pagosConSusRecibos(filas);
  }

  private filaDeRecibo(
    pago: PagoPorGuardar,
    { recibo, localidadId, grupoDePagoId }: PagoPorGuardar['recibos'][number],
  ) {
    const constancia = pago.entrega?.constancias.get(recibo.reciboId) ?? null;
    return {
      empresaId: deLaTransaccion.empresa(),
      pagoId: pago.id,
      reciboId: recibo.reciboId,
      localidadId,
      grupoDePagoId,
      monto: deCentavos(recibo.netoCentavos),
      entregadoEn: constancia === null ? null : new Date(),
      entregadoPor: constancia === null ? null : (pago.entrega?.usuarioId ?? null),
      constancia,
    };
  }
}
