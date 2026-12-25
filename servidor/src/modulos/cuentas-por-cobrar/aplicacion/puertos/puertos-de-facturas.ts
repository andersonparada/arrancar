import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type {
  AnulacionDeFacturaDeUnaVenta,
  FacturaDeUnaVenta,
  FacturaDeUnaVentaRegistrada,
} from '../../../core/contratos/libro-de-ventas-facturas-de-venta.contratos.js';

/** Sin el Libro de ventas activo no se registra una venta con factura; quien lo apaga toma el candado exclusivo. */
export interface ModuloDeFacturas {
  /** @throws AccesoDenegado sin nombrar lo apagado. */
  exigirActivo(operador: Operador): Promise<void>;
}

/** Las órdenes al Libro de ventas sobre la factura de una venta; van en la misma transacción. */
export interface OrdenesDeFactura {
  registrar(operador: Operador, factura: FacturaDeUnaVenta): Promise<FacturaDeUnaVentaRegistrada>;
  anular(operador: Operador, anulacion: AnulacionDeFacturaDeUnaVenta): Promise<unknown>;
}
