/** Avisos de Órdenes de compra. */
import './mediador.contratos.js';

declare module './mediador.contratos.js' {
  interface AvisosEntreModulos {
    /**
     * Antes de deshacer algo que sostiene el cotejo de una factura (desligarla, anular un recibo o corregir su orden):
     * quien ya autorizó o pagó el documento lanza su error y no queda nada.
     */
    'compras.factura_ligada_por_cambiar': { documentoDeCompraId: string };
  }
  interface PreguntasEntreModulos {
    /**
     * Lo de las órdenes enviadas que aún no llega, por producto y en la unidad en que se pidió. La usará «Hay que
     * comprar» para restarlo.
     */
    'compras.pedido_por_llegar': {
      datos: Record<string, never>;
      respuesta: { filas: { articuloId: string; unidadId: string | null; cantidad: string }[] };
    };
  }
}

export {};
