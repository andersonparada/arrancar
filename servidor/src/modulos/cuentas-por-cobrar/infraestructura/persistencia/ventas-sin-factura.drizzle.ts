import { eq, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { SaldoPorFacturar, VentasSinFactura } from '../../aplicacion/puertos/puertos-de-ventas-sin-factura.js';
import { formasDeVenta } from './formas-de-venta.tablas.js';

export class VentasSinFacturaDrizzle implements VentasSinFactura {
  /** El saldo sale de una función de la base: es de toda la empresa, vea las cajas que vea quien lo pide. */
  async porFacturarAl(fecha: string): Promise<SaldoPorFacturar[] | null> {
    if (!(await this.hayFormasConCertificador())) return null;
    const filas = await transaccionEnCurso().execute<Record<string, unknown>>(
      sql`select * from cuentas_por_cobrar.por_facturar_al(${fecha})`,
    );
    return filas.rows.map((fila) => ({
      clienteId: fila.cliente_id as string,
      nombreDelCliente: fila.nombre_del_cliente as string,
      montoCentavos: Number(fila.monto_centavos),
    }));
  }

  private async hayFormasConCertificador(): Promise<boolean> {
    const filas = await transaccionEnCurso()
      .select({ id: formasDeVenta.id })
      .from(formasDeVenta)
      .where(eq(formasDeVenta.modoFel, 'certificador'))
      .limit(1);
    return filas.length > 0;
  }
}
