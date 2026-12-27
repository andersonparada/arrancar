import { VentaConDevoluciones, VentaNoSeDevuelve } from './errores-de-devolucion-de-venta.js';

export interface VentaPorRevisarParaDevolver {
  estado: 'vigente' | 'anulada';
  clase: 'formal' | 'control';
  estadoFiscal: string;
  entregada: boolean;
}

/** Solo se devuelve lo de una venta vigente, ya entregada, que no se regularizó. @throws VentaNoSeDevuelve */
export function exigirDevolvible(venta: VentaPorRevisarParaDevolver, regularizada: boolean): void {
  if (venta.estado === 'anulada') throw new VentaNoSeDevuelve('La venta está anulada.');
  if (!venta.entregada) {
    throw new VentaNoSeDevuelve('El pedido no se ha entregado: anúlelo o entréguelo primero.');
  }
  if (venta.clase === 'formal' && venta.estadoFiscal !== 'transcrito') {
    throw new VentaNoSeDevuelve('Solo se devuelve de una factura transcrita y vigente.');
  }
  if (regularizada) {
    throw new VentaNoSeDevuelve('La venta se regularizó con una factura: anule primero la regularización.');
  }
}

/** La venta con mercadería devuelta se anula después de anular sus devoluciones. @throws VentaConDevoluciones */
export function exigirSinDevoluciones(vigentes: readonly { numero: number; anioDeNumero: number }[]): void {
  if (vigentes.length === 0) return;
  const numeros = vigentes.map((devolucion) => `DV-${devolucion.numero}-${devolucion.anioDeNumero}`).join(', ');
  throw new VentaConDevoluciones(`La venta tiene devoluciones (${numeros}): anúlelas primero.`);
}
