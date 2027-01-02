/**
 * Lo que Ganadería pregunta y ordena para ligar una venta del hato con su factura o su venta (ver
 * `mediador.contratos.ts`). Las atienden Libro de ventas y Ventas y cobros; solo leen.
 */
import type { DocumentoDeVentaEncontrado } from './libro-de-ventas.contratos.js';

/** Qué documentos se ofrecen para ligar a una venta de ganado: los del cliente y los recientes. */
export interface FiltroDeDocumentosParaLigar {
  clienteId: string | null;
  /** `AAAA-MM-DD`: de los demás clientes, solo los de esta fecha en adelante. */
  desde: string;
  /** Los documentos que ya respaldan una venta de ganado, con sus facturas y las ventas que cubren. */
  excluir: string[];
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

/** Los módulos que tienen documentos de venta. */
export type ModuloConDocumentosDeVenta = 'libro-de-ventas' | 'cuentas-por-cobrar';

/** El documento ya ligado a una venta de ganado, para decir en su lista y su ficha cuál es. */
export interface DocumentoLigadoDescrito {
  documentoId: string;
  numero: string;
  fechaEmision: string;
  cliente: string;
  clienteId: string | null;
  totalCentavos: number;
  moneda: string;
  /** El número de la factura de una venta de Ventas y cobros, si la tiene y es distinto del suyo. */
  factura: string | null;
}

/** Una venta de Ventas y cobros y una factura vigente del Libro de ventas que la respalda. */
export interface FacturaDeUnaVentaLigable {
  ventaId: string;
  facturaId: string;
  numero: string;
}

declare module './mediador.contratos.js' {
  interface PreguntasEntreModulos {
    /**
     * Los documentos ya ligados a ventas de ganado, todos juntos: cada módulo contesta por sus ids y omite los que ya no
     * están (o son de una caja que no se ve). Con el módulo apagado no se le pregunta.
     */
    'ganaderia.documentos_ligados': {
      datos: { ids: Partial<Record<ModuloConDocumentosDeVenta, string[]>> };
      respuesta: DocumentoLigadoDescrito[] | null;
    };
    /**
     * Las facturas pedidas y las de las ventas pedidas, con todas las ventas que cubre cada una: la venta y su factura
     * son el mismo respaldo. La contesta Ventas y cobros también apagado (lo guardado sigue mandando).
     */
    'ganaderia.facturas_de_las_ventas': {
      datos: { ventaIds: string[]; facturaIds: string[] };
      respuesta: FacturaDeUnaVentaLigable[] | null;
    };
  }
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
