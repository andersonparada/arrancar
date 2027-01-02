import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type {
  DocumentoDeVentaParaLigar,
  DocumentoLigadoDescrito,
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
  /** El documento ya ligado; `null` si no se encuentra, no se ve o su módulo está apagado. */
  describir(
    operador: Operador,
    modulo: ModuloDeDocumentoDeVenta,
    documentoId: string,
  ): Promise<DocumentoLigadoDescrito | null>;
  /** Los documentos del módulo que se ofrecen para ligar. */
  paraLigar(
    operador: Operador,
    modulo: ModuloDeDocumentoDeVenta,
    filtro: FiltroDeDocumentosParaLigar,
  ): Promise<DocumentoDeVentaParaLigar[]>;
}
