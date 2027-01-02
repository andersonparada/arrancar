import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type {
  DocumentoDeVentaParaLigar,
  DocumentoLigadoDescrito,
  FacturaDeUnaVentaLigable,
  FiltroDeDocumentosParaLigar,
} from '../../../core/contratos/documentos-para-ligar.contratos.js';
import type { ModuloDeDocumentoDeVenta } from '../../dominio/tipos-de-salida.js';
import type { SolicitudDeLigaDeVenta } from '../dto/venta.dto.js';

/** El documento de venta que otro módulo encontró, listo para ligarlo. */
export interface DocumentoDeVentaHallado {
  documentoId: string;
  /** Su factura en el Libro de ventas; `null` si no tiene (una venta de control sin factura). */
  facturaId: string | null;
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
  /**
   * Los documentos ya ligados, pedidos juntos. No vienen los que no se encuentran, no se ven o son de un módulo apagado.
   */
  describir(
    operador: Operador,
    ids: Partial<Record<ModuloDeDocumentoDeVenta, string[]>>,
  ): Promise<DocumentoLigadoDescrito[]>;
  /**
   * Las facturas vigentes pedidas y las de las ventas pedidas, con las ventas que cubren. Se contesta también con
   * Ventas y cobros apagado.
   */
  facturasDe(
    operador: Operador,
    pedido: { ventaIds: string[]; facturaIds: string[] },
  ): Promise<FacturaDeUnaVentaLigable[]>;
  /** Los documentos del módulo que se ofrecen para ligar. */
  paraLigar(
    operador: Operador,
    modulo: ModuloDeDocumentoDeVenta,
    filtro: FiltroDeDocumentosParaLigar,
  ): Promise<DocumentoDeVentaParaLigar[]>;
}
