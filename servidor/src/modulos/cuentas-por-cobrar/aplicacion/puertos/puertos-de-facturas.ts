import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type {
  AnulacionDeFacturaDeUnaVenta,
  FacturaDeUnaVenta,
  FacturaDeUnaVentaRegistrada,
  NotaDeUnaVenta,
  TiposDeFacturaEnLaFecha,
  RevisionDelMesDelImpuesto,
  SustitucionDeFactura,
} from '../../../core/contratos/libro-de-ventas-facturas-de-venta.contratos.js';

/** Sin el Libro de ventas activo no se registra una venta con factura; quien lo apaga toma el candado exclusivo. */
export interface ModuloDeFacturas {
  /** @throws AccesoDenegado sin nombrar lo apagado. */
  exigirActivo(operador: Operador): Promise<void>;
}

/** Las órdenes al Libro de ventas sobre la factura de una venta; van en la misma transacción. */
export interface OrdenesDeFactura {
  /** Qué facturas caben en el régimen de la empresa en esa fecha de emisión. */
  tiposEnLaFecha(operador: Operador, fecha: string): Promise<TiposDeFacturaEnLaFecha>;
  registrar(operador: Operador, factura: FacturaDeUnaVenta): Promise<FacturaDeUnaVentaRegistrada>;
  /** El id de la factura vigente que el libro ya tiene con esa autorización, o `null`. */
  facturaConAutorizacion(operador: Operador, autorizacion: string): Promise<string | null>;
  /** La fecha es con la que quedó anulada en el libro, que puede no ser la pedida. */
  anular(
    operador: Operador,
    anulacion: AnulacionDeFacturaDeUnaVenta,
  ): Promise<{ fechaDeAnulacion: string; avisos: string[] }>;
}

/** La orden al Libro de ventas sobre la nota de una devolución; va en la misma transacción. */
export interface OrdenesDeNotas {
  registrarNota(operador: Operador, nota: NotaDeUnaVenta): Promise<FacturaDeUnaVentaRegistrada>;
}

/** La numeración nueva del documento cuya factura rechazó la SAT. */
export interface OrdenesDeSustitucion {
  sustituir(operador: Operador, datos: SustitucionDeFactura): Promise<{ serie: string; numero: string }>;
}

export interface RevisionDelMes {
  /** Antes de emitir en un mes posterior al del impuesto. @throws CambioDeRegimenEntreMeses */
  revisarMesDelImpuesto(operador: Operador, datos: RevisionDelMesDelImpuesto): Promise<{ hayServicios: boolean }>;
}
