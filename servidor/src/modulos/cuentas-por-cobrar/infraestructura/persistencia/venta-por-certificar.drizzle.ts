import { and, asc, eq, sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  VentaPorCertificar,
  VentasPorCertificar,
} from '../../aplicacion/puertos/puertos-de-certificacion-de-venta.js';
import type { LineaPorCertificar } from '../../dominio/documento-por-certificar.js';
import type { TipoDeFacturaConCertificador } from '../../dominio/forma-con-certificador.js';
import { formasDeVenta } from './formas-de-venta.tablas.js';
import { lineasDeVenta } from './lineas-de-venta.tablas.js';
import { conChequeRechazado } from './pago-con-cheque-rechazado.sql.js';
import { pagosDeVenta } from './pagos-de-venta.tablas.js';
import { ventas } from './ventas.tablas.js';

const COLUMNAS = {
  ventaId: ventas.id,
  tipoDte: formasDeVenta.tipoDte,
  conexionId: formasDeVenta.conexionFelId,
  localidadId: formasDeVenta.localidadId,
  condicion: ventas.condicion,
  clienteId: ventas.clienteId,
  clase: ventas.claseDeReceptor,
  identificacion: ventas.nitReceptor,
  nombre: ventas.nombreDelReceptor,
  fechaDeEntrega: ventas.fechaDeEntrega,
  total: ventas.total,
  regimenIva: ventas.regimenIva,
};

/** La venta con certificador como quedó guardada; la seguridad por empresa y caja (RLS) limita lo que se ve. */
export class VentaPorCertificarDrizzle implements VentasPorCertificar {
  async leer(ventaId: string): Promise<VentaPorCertificar> {
    const [fila] = await transaccionEnCurso()
      .select(COLUMNAS)
      .from(ventas)
      .innerJoin(formasDeVenta, eq(formasDeVenta.id, ventas.formaId))
      .where(eq(ventas.id, ventaId));
    const { tipoDte, conexionId, localidadId, clase, identificacion, nombre, total, ...venta } = fila!;
    return {
      ...venta,
      tipoDte: tipoDte as TipoDeFacturaConCertificador,
      conexionId: conexionId!,
      localidadId: localidadId!,
      receptor: { clase: clase!, identificacion: identificacion!, nombre: nombre! },
      totalCentavos: aCentavos(total),
      pagadoCentavos: await this.pagado(ventaId),
      lineas: await this.lineas(ventaId),
    };
  }

  /** Como en la entrega: el dinero de un cheque rechazado nunca entró y no descuenta lo que la factura deja fiado. */
  private async pagado(ventaId: string): Promise<number> {
    const [fila] = await transaccionEnCurso()
      .select({ total: sql<string>`coalesce(sum(${pagosDeVenta.monto}), 0)::text` })
      .from(pagosDeVenta)
      .where(
        and(
          eq(pagosDeVenta.ventaId, ventaId),
          eq(pagosDeVenta.vigente, true),
          sql`not ${conChequeRechazado('pagos_de_venta')}`,
        ),
      );
    return aCentavos(fila?.total ?? '0');
  }

  private async lineas(ventaId: string): Promise<LineaPorCertificar[]> {
    const filas = await transaccionEnCurso()
      .select()
      .from(lineasDeVenta)
      .where(eq(lineasDeVenta.ventaId, ventaId))
      .orderBy(asc(lineasDeVenta.orden));
    return filas.map((fila) => ({
      lineaId: fila.id,
      tipo: fila.tipo,
      descripcion: fila.descripcion,
      cantidad: fila.cantidad,
      precioUnitarioCentavos: aCentavos(fila.precioUnitario),
      descuentoCentavos: aCentavos(fila.descuento),
      totalCentavos: aCentavos(fila.total),
      claseFiscal: fila.claseFiscal,
      escenarioDeExencion: fila.escenarioDeExencion,
      conceptoDeIngresoId: fila.conceptoDeIngresoId,
    }));
  }
}
