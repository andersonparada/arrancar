import { and, eq, isNotNull } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { SaldoPorFacturar, VentasSinFactura } from '../../aplicacion/puertos/puertos-de-ventas-sin-factura.js';
import { formasDeVenta } from './formas-de-venta.tablas.js';
import { ventas } from './ventas.tablas.js';
import { CON_CERTIFICADOR, entregadaYVigenteAl, porPagarEnCentavos, sinFacturaAl } from './ventas-sin-factura.sql.js';

export class VentasSinFacturaDrizzle implements VentasSinFactura {
  async porFacturarAl(fecha: string): Promise<SaldoPorFacturar[] | null> {
    if (!(await this.hayFormasConCertificador())) return null;
    const filas = await transaccionEnCurso()
      .select({
        clienteId: ventas.clienteId,
        nombreDelCliente: ventas.nombreDelCliente,
        montoCentavos: porPagarEnCentavos,
      })
      .from(ventas)
      .innerJoin(formasDeVenta, CON_CERTIFICADOR)
      .where(and(isNotNull(ventas.clienteId), sinFacturaAl(fecha), entregadaYVigenteAl(fecha)));
    return porCliente(filas.map((fila) => ({ ...fila, montoCentavos: Number(fila.montoCentavos) })));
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

/** Un saldo por cliente; los que quedan en cero no salen. */
function porCliente(filas: Array<{ clienteId: string | null; nombreDelCliente: string; montoCentavos: number }>) {
  const saldos = new Map<string, SaldoPorFacturar>();
  for (const { clienteId, nombreDelCliente, montoCentavos } of filas) {
    const previo = saldos.get(clienteId!)?.montoCentavos ?? 0;
    saldos.set(clienteId!, { clienteId: clienteId!, nombreDelCliente, montoCentavos: previo + montoCentavos });
  }
  return [...saldos.values()].filter(({ montoCentavos }) => montoCentavos !== 0);
}
