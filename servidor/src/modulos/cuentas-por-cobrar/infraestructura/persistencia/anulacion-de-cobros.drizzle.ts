import { and, asc, eq } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { DatosDeLaBaja, RepositorioDeAnulacionDeCobros } from '../../aplicacion/puertos/puertos-de-anulacion.js';
import type { ReciboPorAnular, RecibosDelPago } from '../../aplicacion/puertos/puertos-de-venta-en-cartera.js';
import { aplicacionesDeCobros } from './aplicaciones.tablas.js';
import { cobros } from './cobros.tablas.js';
import { retencionesAplicadas } from './retenciones-aplicadas.tablas.js';

/** Las líneas vigentes de un cobro, los recibos de un pago y su anulación (RLS por empresa). Nada se borra. */
export class AnulacionDeCobrosDrizzle implements RepositorioDeAnulacionDeCobros, RecibosDelPago {
  /** Bloqueados en orden de id: dos anulaciones a la vez del mismo pago hacen cola. */
  async delPago(cobroId: string): Promise<ReciboPorAnular[]> {
    const [cobro] = await transaccionEnCurso()
      .select({ grupo: cobros.grupoDePagoId })
      .from(cobros)
      .where(eq(cobros.id, cobroId));
    if (!cobro) return [];
    const filas = await transaccionEnCurso()
      .select({
        cobroId: cobros.id,
        clienteId: cobros.clienteId,
        numeroImpreso: cobros.numeroImpreso,
        estado: cobros.estado,
        monto: cobros.monto,
        movimientoDeCajaId: cobros.movimientoDeCajaId,
        pagoDeVentaId: cobros.pagoDeVentaId,
      })
      .from(cobros)
      .where(cobro.grupo ? eq(cobros.grupoDePagoId, cobro.grupo) : eq(cobros.id, cobroId))
      .orderBy(asc(cobros.id))
      .for('update');
    return filas.map(({ monto, ...fila }) => ({ ...fila, montoCentavos: aCentavos(monto) }));
  }

  async aplicacionesVigentes(cobroId: string) {
    const filas = await transaccionEnCurso()
      .select()
      .from(aplicacionesDeCobros)
      .where(and(eq(aplicacionesDeCobros.cobroId, cobroId), eq(aplicacionesDeCobros.vigente, true)));
    return filas.map(({ id, cargoId, monto, cruceId }) => ({
      id,
      cargoId,
      cruceId,
      montoCentavos: aCentavos(monto),
    }));
  }

  async retencionesVigentes(cobroId: string) {
    const filas = await transaccionEnCurso()
      .select()
      .from(retencionesAplicadas)
      .where(and(eq(retencionesAplicadas.cobroId, cobroId), eq(retencionesAplicadas.vigente, true)));
    return filas.map(({ id, cargoId, monto, retencionRecibidaId }) => ({
      id,
      cargoId,
      retencionRecibidaId,
      montoCentavos: aCentavos(monto),
    }));
  }

  async anular(cobroId: string, { fecha, anuladoPor, motivo, autorizacionId }: DatosDeLaBaja) {
    const tx = transaccionEnCurso();
    const baja = { vigente: false, actualizadoEn: new Date() };
    // Solo lo que seguía vigente: lo ya quitado conserva su fecha de baja, que es la que leen los saldos al corte.
    await tx
      .update(aplicacionesDeCobros)
      .set(baja)
      .where(and(eq(aplicacionesDeCobros.cobroId, cobroId), eq(aplicacionesDeCobros.vigente, true)));
    await tx
      .update(retencionesAplicadas)
      .set(baja)
      .where(and(eq(retencionesAplicadas.cobroId, cobroId), eq(retencionesAplicadas.vigente, true)));
    await tx
      .update(cobros)
      .set({
        estado: 'anulado',
        fechaDeAnulacion: fecha,
        anuladoEn: new Date(),
        anuladoPor,
        motivoDeAnulacion: motivo,
        autorizacionDeAnulacionId: autorizacionId,
      })
      .where(eq(cobros.id, cobroId));
  }
}
