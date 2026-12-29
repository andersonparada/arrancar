import type { Operador } from '../../../../../core/compartido/aplicacion/operador.js';
import { facturaElectronicaDe, type FacturaElectronicaDto } from '../../../../dominio/factura-electronica.js';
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
    const { modulos, ventas, facturas, ajustes, reloj, tramites } = this.dependencias;
    const venta = await ventas.leer(ventaId);
    if (!venta || !(await modulos.estanActivos(operador))) return null;
    const solicitud = await facturas.solicitud(operador, ventaId);
    const momento = { hoy: await reloj.hoy(operador), plazo: await ajustes.plazoDeEmision(operador) };
    const tramite = await tramites.ultimoDeLaVenta(ventaId);
    const anulacion = tramite && { estado: tramite.estado, porQueFalta: tramite.porQueFalta };
    return { ...facturaElectronicaDe(venta, solicitud, momento), anulacion };
  }
}
