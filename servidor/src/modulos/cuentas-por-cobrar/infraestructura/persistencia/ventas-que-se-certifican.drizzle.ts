import { and, asc, eq, sql } from 'drizzle-orm';
import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  PagoDeLaPendiente,
  VentaPorRegistrarCertificada,
  VentasQueSeCertifican,
  VentaYaCertificada,
  VentasQueSeReemiten,
  VentaCertificadaPorSustituir,
  VentasQueSeSustituyen,
} from '../../aplicacion/puertos/puertos-de-venta-certificada.js';
import type { ReceptorDeLaVenta } from '../../dominio/receptor-de-factura.js';
import type { VentaPorReemitir } from '../../dominio/reemision-de-factura.js';
import { certificacionesFel } from './certificaciones-fel.tablas.js';
import { cierresSinFactura } from './cierres-sin-factura.tablas.js';
import { conChequeRechazado } from './pago-con-cheque-rechazado.sql.js';
import { pagosDeVenta } from './pagos-de-venta.tablas.js';
import { ventas } from './ventas.tablas.js';

const COLUMNAS = {
  estadoFiscal: ventas.estadoFiscal,
  fecha: ventas.fecha,
  cajaId: ventas.cajaId,
  claseDeCaja: ventas.claseDeCaja,
};

const PARA_SUSTITUIR = {
  estado: ventas.estado,
  estadoFiscal: ventas.estadoFiscal,
  certificacionId: ventas.certificacionId,
  cajaId: ventas.cajaId,
  total: ventas.total,
  fechaDeEntrega: ventas.fechaDeEntrega,
};

const PARA_REEMITIR = {
  estado: ventas.estado,
  estadoFiscal: ventas.estadoFiscal,
  fechaDeEntrega: ventas.fechaDeEntrega,
  clienteId: ventas.clienteId,
  clase: ventas.claseDeReceptor,
  identificacion: ventas.nitReceptor,
  nombre: ventas.nombreDelReceptor,
};

export class VentasQueSeCertificanDrizzle implements VentasQueSeCertifican, VentasQueSeReemiten, VentasQueSeSustituyen {
  async tomarParaSustituir(ventaId: string): Promise<VentaCertificadaPorSustituir | null> {
    const [venta] = await transaccionEnCurso()
      .select(PARA_SUSTITUIR)
      .from(ventas)
      .where(eq(ventas.id, ventaId))
      .for('update');
    if (!venta) return null;
    const { certificacionId, total, ...datos } = venta;
    const [cierre] = await transaccionEnCurso()
      .select({ id: cierresSinFactura.id })
      .from(cierresSinFactura)
      .where(eq(cierresSinFactura.ventaId, ventaId));
    return {
      ...datos,
      totalCentavos: aCentavos(total),
      cerradaSinFactura: !!cierre,
      certificacion: certificacionId ? await this.certificacionDe(certificacionId) : null,
    };
  }

  private async certificacionDe(id: string): Promise<VentaCertificadaPorSustituir['certificacion']> {
    const [fila] = await transaccionEnCurso()
      .select({
        id: certificacionesFel.id,
        solicitudId: certificacionesFel.solicitudId,
        estadoSat: certificacionesFel.estadoSat,
        fechaDeEmision: certificacionesFel.fechaDeEmision,
        documentoDeLibroId: certificacionesFel.documentoDeLibroId,
        tipoDte: certificacionesFel.tipoDte,
        nitDelEmisor: certificacionesFel.nitDelEmisor,
      })
      .from(certificacionesFel)
      .where(eq(certificacionesFel.id, id));
    return fila ?? null;
  }

  async sustituirPorExterna(
    ventaId: string,
    datos: { certificacionId: string; numeroDeFactura: string },
  ): Promise<void> {
    await this.pasarA(ventaId, datos, { estadoFiscal: 'transcrito' });
  }

  async sustituirCertificacion(
    ventaId: string,
    datos: { certificacionId: string; numeroDeFactura: string },
  ): Promise<void> {
    await this.pasarA(ventaId, datos);
  }

  private async pasarA(
    ventaId: string,
    { certificacionId, numeroDeFactura }: { certificacionId: string; numeroDeFactura: string },
    cambios: { estadoFiscal?: 'transcrito' } = {},
  ): Promise<void> {
    await transaccionEnCurso()
      .update(ventas)
      .set({
        ...cambios,
        certificacionId,
        fotoFiscal: sql`${ventas.fotoFiscal} || jsonb_build_object('numeroDeFactura', ${numeroDeFactura}::text)`,
      })
      .where(eq(ventas.id, ventaId));
  }

  async tomarParaReemitir(ventaId: string): Promise<VentaPorReemitir | null> {
    const [fila] = await transaccionEnCurso()
      .select(PARA_REEMITIR)
      .from(ventas)
      .where(eq(ventas.id, ventaId))
      .for('update');
    if (!fila) return null;
    const { clase, identificacion, nombre, ...venta } = fila;
    // Una venta sin certificador no tiene receptor; la rechaza su estado fiscal antes de usarlo.
    return { ...venta, receptor: { clase: clase!, identificacion: identificacion!, nombre: nombre! } };
  }

  /** Sin ficha, el nombre de la lista de ventas es el de la factura. */
  async volverAPorCertificar(ventaId: string, receptor: ReceptorDeLaVenta | null): Promise<void> {
    const corregido = receptor && {
      claseDeReceptor: receptor.clase,
      nitReceptor: receptor.identificacion,
      nombreDelReceptor: receptor.nombre,
      nombreDelCliente: sql`case when ${ventas.clienteId} is null then ${receptor.nombre.slice(0, 200)} else ${ventas.nombreDelCliente} end`,
    };
    await transaccionEnCurso()
      .update(ventas)
      .set({ estadoFiscal: 'por_certificar', ...corregido })
      .where(eq(ventas.id, ventaId));
  }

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
