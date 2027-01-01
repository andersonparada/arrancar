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
}

export {};
