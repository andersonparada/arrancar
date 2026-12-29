import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { PagoParaGuardar } from '../../puertos/puertos-de-ventas.js';
import { SIN_CARTERA, type VentaEnCartera } from './cartera-al-vender.js';
import { crearCargoDeVenta } from './cartera-de-venta.js';
import { CobrosDeVenta } from './cobros-de-venta.js';
import type { DependenciasDeVentas } from './dependencias-de-ventas.js';
import type { PedidoPorEntregar } from '../../puertos/puertos-de-pedidos.js';

export interface EntregaPorFiar {
  pedido: PedidoPorEntregar;
  fecha: string;
  esDirecta: boolean;
  /** Lo cobrado al entregar. */
  pagos: PagoParaGuardar[];
}

/** Lo que dejó la entrega en la cartera, con el anticipo aplicado de cada recibo. */
export interface EntregaEnCartera extends VentaEnCartera {
  anticipos: { cobroId: string; montoCentavos: number }[];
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

  async registrar(operador: Operador, entrega: EntregaPorFiar): Promise<EntregaEnCartera> {
    const { pedido, fecha, pagos } = entrega;
    // Con certificador el cargo y el recibo nacen al certificar (§8.2).
    const sinCargo = pedido.clase === 'formal' || (pedido.condicion === 'contado' && pedido.pagadoEnCentavos === 0);
    if (!pedido.clienteId || sinCargo) {
      return { ...SIN_CARTERA, anticipos: [] };
    }
    const cargoId = await crearCargoDeVenta(this.dependencias.cartera, operador, {
      ventaId: pedido.id,
      clienteId: pedido.clienteId,
      numero: pedido.numeroImpreso,
      fecha,
      totalCentavos: aCentavos(pedido.total),
    });
    const anticipos = await this.aplicarElAnticipo({ ...entrega, cargoId });
    if (pagos.length === 0) return { cargoId, recibos: [], anticipos };
    const recibos = await this.cobros.registrar(operador, {
      ...{ ventaId: pedido.id, clienteId: pedido.clienteId, cajaId: pedido.cajaId },
      ...{ esDirecta: entrega.esDirecta, fecha, pagos, cargoId, anticipo: null },
    });
    return { cargoId, recibos, anticipos };
  }

  /** Lo que de cada recibo de anticipo siga a favor del cliente, hasta cubrir el total. */
  private async aplicarElAnticipo({ pedido, fecha, cargoId }: EntregaPorFiar & { cargoId: string }) {
    const { ventas, lecturas, cobros } = this.dependencias.cartera;
    const aplicados: EntregaEnCartera['anticipos'] = [];
    let falta = aCentavos(pedido.total);
    for (const { cobroId, estado } of await ventas.cobrosDeLaVenta(pedido.id)) {
      if (estado !== 'vigente' || falta === 0) continue;
      const aFavor = (await lecturas.buscar(cobroId))?.saldoAFavorCentavos ?? 0;
      const montoCentavos = Math.min(aFavor, falta);
      if (montoCentavos === 0) continue;
      await cobros.agregarAplicaciones({ id: cobroId, clienteId: pedido.clienteId! }, [
        { cargoId, montoCentavos, fecha },
      ]);
      aplicados.push({ cobroId, montoCentavos });
      falta -= montoCentavos;
    }
    return aplicados;
  }
}
