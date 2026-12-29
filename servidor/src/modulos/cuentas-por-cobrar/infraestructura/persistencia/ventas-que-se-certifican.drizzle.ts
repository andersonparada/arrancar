import { and, asc, eq, sql } from 'drizzle-orm';
import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  PagoDeLaPendiente,
  VentaPorRegistrarCertificada,
  VentasQueSeCertifican,
  VentaYaCertificada,
} from '../../aplicacion/puertos/puertos-de-venta-certificada.js';
import { conChequeRechazado } from './pago-con-cheque-rechazado.sql.js';
import { pagosDeVenta } from './pagos-de-venta.tablas.js';
import { ventas } from './ventas.tablas.js';

const COLUMNAS = {
  estadoFiscal: ventas.estadoFiscal,
  fecha: ventas.fecha,
  cajaId: ventas.cajaId,
  claseDeCaja: ventas.claseDeCaja,
};

export class VentasQueSeCertificanDrizzle implements VentasQueSeCertifican {
  async tomar(ventaId: string): Promise<VentaPorRegistrarCertificada | null> {
    const [fila] = await transaccionEnCurso().select(COLUMNAS).from(ventas).where(eq(ventas.id, ventaId)).for('update');
    if (!fila) return null;
    const { claseDeCaja, ...venta } = fila;
    return { ...venta, esDirecta: claseDeCaja === 'directa', pagos: await this.pagos(ventaId) };
  }

  /** Solo el dinero que de verdad entró: sin los pagos devueltos ni los cheques rechazados. */
  private async pagos(ventaId: string): Promise<PagoDeLaPendiente[]> {
    const filas = await transaccionEnCurso()
      .select({
        id: pagosDeVenta.id,
        medioId: pagosDeVenta.medioId,
        monto: pagosDeVenta.monto,
        recibido: pagosDeVenta.recibido,
        vuelto: pagosDeVenta.vuelto,
        referencia: pagosDeVenta.referencia,
        bancoDelCheque: pagosDeVenta.bancoDelCheque,
        // Lo que se cobró al tomar la venta se guardó en su misma transacción.
        conLaVenta: sql<boolean>`${pagosDeVenta.creadoEn} = ${ventas.creadoEn}`,
      })
      .from(pagosDeVenta)
      .innerJoin(ventas, eq(ventas.id, pagosDeVenta.ventaId))
      .where(
        and(
          eq(pagosDeVenta.ventaId, ventaId),
          eq(pagosDeVenta.vigente, true),
          sql`not ${conChequeRechazado('pagos_de_venta')}`,
        ),
      )
      .orderBy(asc(pagosDeVenta.id));
    return filas.map((pago) => ({ ...pago, monto: deCentavos(aCentavos(pago.monto)) }));
  }

  async certificar(ventaId: string, { numeroDeFactura, ...datos }: VentaYaCertificada): Promise<void> {
    await transaccionEnCurso()
      .update(ventas)
      .set({
        ...datos,
        estadoFiscal: 'certificado',
        // Con este dato los reportes muestran la venta por su factura.
        fotoFiscal: sql`${ventas.fotoFiscal} || jsonb_build_object('numeroDeFactura', ${numeroDeFactura}::text)`,
      })
      .where(eq(ventas.id, ventaId));
  }

  async rechazar(ventaId: string): Promise<void> {
    await transaccionEnCurso().update(ventas).set({ estadoFiscal: 'rechazado' }).where(eq(ventas.id, ventaId));
  }
}
