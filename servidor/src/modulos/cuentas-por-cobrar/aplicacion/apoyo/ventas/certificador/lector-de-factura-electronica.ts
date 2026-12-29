import type { Operador } from '../../../../../core/compartido/aplicacion/operador.js';
import { atascoDeLaAnulacion } from '../../../../dominio/atasco-de-la-anulacion.js';
import {
  facturaElectronicaDe,
  TRAMITE_EN_ESPERA,
  type AnulacionPedidaAlCertificador,
  type FacturaElectronicaDto,
} from '../../../../dominio/factura-electronica.js';
import type { AjustesDeFacturas } from '../../../puertos/puertos-de-certificacion-de-venta.js';
import type {
  FacturaElectronicaDeVentas,
  FacturasDeVentas,
  VentasConCertificadorLeidas,
} from '../../../puertos/puertos-de-factura-electronica.js';
import type { TramitesFel } from '../../../puertos/puertos-de-tramites-fel.js';

export interface DependenciasDeLectura {
  modulos: { estanActivos(operador: Operador): Promise<boolean> };
  ventas: VentasConCertificadorLeidas;
  facturas: FacturasDeVentas;
  ajustes: Pick<AjustesDeFacturas, 'plazoDeEmision'>;
  reloj: { hoy(operador: Operador): Promise<string> };
  tramites: Pick<TramitesFel, 'ultimoDeLaVenta'>;
}

/** Corre dentro de la unidad de trabajo de quien lee la venta. */
export class LectorDeFacturaElectronica implements FacturaElectronicaDeVentas {
  constructor(private readonly dependencias: DependenciasDeLectura) {}

  async de(operador: Operador, ventaId: string): Promise<FacturaElectronicaDto | null> {
    const { modulos, ventas, facturas, ajustes, reloj } = this.dependencias;
    const venta = await ventas.leer(ventaId);
    if (!venta || !(await modulos.estanActivos(operador))) return null;
    const solicitud = await facturas.solicitud(operador, ventaId);
    return facturaElectronicaDe(venta, solicitud, {
      hoy: await reloj.hoy(operador),
      plazo: await ajustes.plazoDeEmision(operador),
      anulacion: await this.anulacionPedida(operador, ventaId),
    });
  }

  private async anulacionPedida(operador: Operador, ventaId: string): Promise<AnulacionPedidaAlCertificador | null> {
    const { tramites, facturas } = this.dependencias;
    const tramite = await tramites.ultimoDeLaVenta(ventaId);
    if (!tramite) return null;
    const { estado, porQueFalta } = tramite;
    if (!TRAMITE_EN_ESPERA.includes(estado)) return { estado, porQueFalta };
    const atasco = atascoDeLaAnulacion(await facturas.solicitudDeAnulacion(operador, ventaId));
    return { estado, porQueFalta, ...(atasco && { atasco }) };
  }
}
