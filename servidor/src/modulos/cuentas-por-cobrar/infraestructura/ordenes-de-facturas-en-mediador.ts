import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import '../../core/contratos/libro-de-ventas-facturas-de-venta.contratos.js';
import type {
  AnulacionDeFacturaDeUnaVenta,
  FacturaDeUnaVenta,
} from '../../core/contratos/libro-de-ventas-facturas-de-venta.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import type { OrdenesDeFactura } from '../aplicacion/puertos/puertos-de-facturas.js';

export class OrdenesDeFacturaEnMediador implements OrdenesDeFactura {
  tiposEnLaFecha(operador: Operador, fecha: string) {
    return mediador.enviar(operador, 'libro-de-ventas.tipos_de_factura', { fecha });
  }

  registrar(operador: Operador, factura: FacturaDeUnaVenta) {
    return mediador.enviar(operador, 'libro-de-ventas.registrar_documento', factura);
  }

  anular(operador: Operador, anulacion: AnulacionDeFacturaDeUnaVenta) {
    return mediador.enviar(operador, 'libro-de-ventas.anular_documento', anulacion);
  }
}
