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

declare module './mediador.contratos.js' {
  interface OrdenesEntreModulos {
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
