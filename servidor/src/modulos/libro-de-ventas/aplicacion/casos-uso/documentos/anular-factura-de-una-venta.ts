import type { AnulacionDeFacturaDeUnaVenta } from '../../../../core/contratos/libro-de-ventas-facturas-de-venta.contratos.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { AnularDocumentoDeVenta } from './anular-documento-de-venta.js';

/**
 * Atiende `libro-de-ventas.anular_documento` dentro de la transacción de la venta: las reglas son las de anular en el
 * libro (notas vigentes, mes declarado, cobros que la cartera no deje quitar), y es el único camino para una factura
 * nacida de una venta.
 */
export class AnularFacturaDeUnaVenta {
  constructor(private readonly anular: AnularDocumentoDeVenta) {}

  /** @throws FacturaQueNoEsDeUnaVenta y las de `AnularDocumentoDeVenta`. */
  async ejecutar(operador: Operador, anulacion: AnulacionDeFacturaDeUnaVenta) {
    const { documento, avisos } = await this.anular.ejecutar(operador, anulacion, { desdeLaVenta: true });
    return { fechaDeAnulacion: documento.anulacion!.fecha, avisos };
  }
}
