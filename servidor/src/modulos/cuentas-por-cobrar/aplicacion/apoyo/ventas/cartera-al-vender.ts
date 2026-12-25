import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { VentaParaGuardar } from '../../puertos/puertos-de-ventas.js';
import { crearCargoDeVenta } from './cartera-de-venta.js';
import { CobrosDeVenta, type ReciboDeUnPagoDeVenta } from './cobros-de-venta.js';
import type { DependenciasDeVentas } from './dependencias-de-ventas.js';
import type { VentaPreparada } from './venta-preparada.js';

export interface VentaParaRegistrarEnCartera {
  venta: VentaParaGuardar;
  preparada: VentaPreparada;
}

/** Lo que la venta dejó en la cartera, para el evento. */
export interface VentaEnCartera {
  cargoId: string | null;
  recibos: ReciboDeUnPagoDeVenta[];
}

export const SIN_CARTERA: VentaEnCartera = { cargoId: null, recibos: [] };

/**
 * Lo que una venta deja en la cartera al registrarse: fiada y entregada, el cargo por el total con su pago inicial
 * como primer abono; un pedido con pago, el anticipo sin cargo. De contado y entregada, nada (§4.4 y §4.5).
 */
export class CarteraAlVender {
  private readonly cobros: CobrosDeVenta;

  constructor(private readonly dependencias: DependenciasDeVentas) {
    this.cobros = new CobrosDeVenta({
      ...dependencias.cartera,
      publicadorEventos: dependencias.publicadorDeEventos,
      correlativos: dependencias.correlativos,
    });
  }

  async registrar(operador: Operador, datos: VentaParaRegistrarEnCartera): Promise<VentaEnCartera> {
    const { venta, preparada } = datos;
    const conCargo = preparada.condicion !== 'contado' && preparada.entrega === 'entregada';
    const esAnticipo = preparada.entrega === 'pendiente';
    if (!venta.clienteId || (!conCargo && !esAnticipo)) return SIN_CARTERA;
    const cargoId = conCargo ? await this.cargo(operador, venta) : null;
    if (venta.pagos.length === 0) return { cargoId, recibos: [] };
    const recibos = await this.cobros.registrar(operador, {
      ...{ ventaId: venta.id, clienteId: venta.clienteId, cajaId: venta.cajaId },
      esDirecta: preparada.caja.esDirecta,
      fecha: venta.fecha,
      pagos: venta.pagos,
      cargoId,
      anticipo: preparada.anticipo,
    });
    return { cargoId, recibos };
  }

  private cargo(operador: Operador, venta: VentaParaGuardar): Promise<string> {
    return crearCargoDeVenta(this.dependencias.cartera, operador, {
      ventaId: venta.id,
      clienteId: venta.clienteId!,
      numero: venta.numeroImpreso!,
      fecha: venta.fecha,
      totalCentavos: aCentavos(venta.total),
    });
  }
}
