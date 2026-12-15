import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { SolicitudDeLigaDeVenta } from '../dto/venta.dto.js';

/** El documento de venta que otro módulo encontró, listo para ligarlo. */
export interface DocumentoDeVentaHallado {
  documentoId: string;
  fecha: string;
  cliente: string;
  totalCentavos: number;
  moneda: string;
}

/**
 * Busca el documento de venta en el módulo dueño (Libro de ventas o Ventas y cobros) por el mediador: Ganadería no
 * importa a esos módulos. Con el módulo apagado, el mediador lo avisa con su error.
 */
export interface DocumentosDeVenta {
  buscar(operador: Operador, solicitud: SolicitudDeLigaDeVenta): Promise<DocumentoDeVentaHallado | null>;
}
