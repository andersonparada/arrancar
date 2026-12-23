import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { PagoParaGuardar } from '../../puertos/puertos-de-ventas.js';
import { crearCargoDeVenta } from './cartera-de-venta.js';
import { CobrosDeVenta } from './cobros-de-venta.js';
import type { DependenciasDeVentas } from './dependencias-de-ventas.js';
import type { PedidoPorEntregar } from '../../puertos/puertos-de-pedidos.js';

export interface EntregaPorFiar {
  pedido: PedidoPorEntregar;
  fecha: string;
  /** Lo cobrado al entregar. */
  pagos: PagoParaGuardar[];
}

/**
 * Al entregar nace la venta: si hubo anticipo o queda algo fiado, el cargo por el total, con el anticipo aplicado y lo
 * cobrado ahora como abonos. Un pedido de contado sin anticipo no toca la cartera (§4.5).
 */
export class CarteraAlEntregar {
  private readonly cobros: CobrosDeVenta;

  constructor(private readonly dependencias: DependenciasDeVentas) {
    this.cobros = new CobrosDeVenta({
      ...dependencias.cartera,
      publicadorEventos: dependencias.publicadorDeEventos,
      correlativos: dependencias.correlativos,
    });
  }

  async registrar(operador: Operador, entrega: EntregaPorFiar): Promise<void> {
    const { pedido, fecha, pagos } = entrega;
    if (!pedido.clienteId || (pedido.condicion === 'contado' && pedido.pagadoEnCentavos === 0)) return;
    const cargoId = await crearCargoDeVenta(this.dependencias.cartera, operador, {
      ventaId: pedido.id,
      clienteId: pedido.clienteId,
      numero: pedido.numeroImpreso,
      fecha,
      totalCentavos: aCentavos(pedido.total),
    });
    await this.aplicarElAnticipo({ ...entrega, cargoId });
    if (pagos.length === 0) return;
    await this.cobros.registrar(operador, {
      ...{ clienteId: pedido.clienteId, cajaId: pedido.cajaId, fecha, pagos, cargoId },
      anticipo: null,
    });
  }

  /** Lo que de cada recibo de anticipo siga a favor del cliente, hasta cubrir el total. */
  private async aplicarElAnticipo({ pedido, fecha, cargoId }: EntregaPorFiar & { cargoId: string }): Promise<void> {
    const { ventas, lecturas, cobros } = this.dependencias.cartera;
    let falta = aCentavos(pedido.total);
    for (const { cobroId, estado } of await ventas.cobrosDeLaVenta(pedido.id)) {
      if (estado !== 'vigente' || falta === 0) continue;
      const aFavor = (await lecturas.buscar(cobroId))?.saldoAFavorCentavos ?? 0;
      const montoCentavos = Math.min(aFavor, falta);
      if (montoCentavos === 0) continue;
      await cobros.agregarAplicaciones({ id: cobroId, clienteId: pedido.clienteId! }, [
        { cargoId, montoCentavos, fecha },
      ]);
      falta -= montoCentavos;
    }
  }
}
