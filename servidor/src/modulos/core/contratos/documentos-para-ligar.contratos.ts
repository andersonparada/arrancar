/**
 * Órdenes con que Ganadería pide la lista de documentos para ligar una venta del hato con su factura o su venta (ver
 * `mediador.contratos.ts`). Las atienden Libro de ventas y Ventas y cobros; solo leen.
 */
import type { DocumentoDeVentaEncontrado } from './libro-de-ventas.contratos.js';

/** Qué documentos se ofrecen para ligar a una venta de ganado: los del cliente y los recientes. */
export interface FiltroDeDocumentosParaLigar {
  clienteId: string | null;
  /** `AAAA-MM-DD`: de los demás clientes, solo los de esta fecha en adelante. */
  desde: string;
  /** Los ya ligados a otra venta de ganado. */
  excluir: string[];
  /** Las facturas del Libro de ventas que ya respaldan una: no se ofrecen, ni ellas ni su venta. */
  excluirFacturas: string[];
  limite: number;
}

/** Un documento de la lista para ligar. */
export interface DocumentoDeVentaParaLigar extends DocumentoDeVentaEncontrado {
  /** Con esto lo vuelve a encontrar la orden de buscarlo. */
  referencia: string;
  /** Como lo reconoce la persona (serie y número). */
  numero: string;
  delCliente: boolean;
}

/** El documento ya ligado a una venta de ganado, para decir en su ficha cuál es. */
export interface DocumentoLigadoDescrito {
  numero: string;
  fechaEmision: string;
  cliente: string;
  clienteId: string | null;
  totalCentavos: number;
  moneda: string;
}

declare module './mediador.contratos.js' {
  interface OrdenesEntreModulos {
    /** La factura del Libro de ventas ligada a una venta de ganado; `null` si ya no está. */
    'libro-de-ventas.describir_factura_ligada': {
      datos: { documentoId: string };
      respuesta: DocumentoLigadoDescrito | null;
    };
    /** La venta de Ventas y cobros ligada a una venta de ganado; `null` si no está o es de una caja que no se ve. */
    'cuentas-por-cobrar.describir_venta_ligada': {
      datos: { documentoId: string };
      respuesta: DocumentoLigadoDescrito | null;
    };
    /**
     * Las facturas de venta vigentes con autorización FEL que se pueden ofrecer para ligar: primero las del cliente y
     * después las recientes, de la más nueva a la más vieja.
     */
    'libro-de-ventas.listar_facturas_para_ligar': {
      datos: FiltroDeDocumentosParaLigar;
      respuesta: DocumentoDeVentaParaLigar[];
    };
    /**
     * Las ventas vigentes y entregadas que se pueden ofrecer para ligar, de las cajas que ve el operador: primero las
     * del cliente y después las recientes. Su `referencia` es el id de la venta.
     */
    'cuentas-por-cobrar.listar_ventas_para_ligar': {
      datos: FiltroDeDocumentosParaLigar;
      respuesta: DocumentoDeVentaParaLigar[];
    };
  }
}
