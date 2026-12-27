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

/** «DV-2026-1»; con numeración corrida (año 0), «DV-1». */
export const numeroDeDevolucionDeVenta = ({ numero, anioDeNumero }: { numero: number; anioDeNumero: number }) =>
  anioDeNumero === 0 ? `DV-${numero}` : `DV-${numero}-${anioDeNumero}`;

/** La venta con mercadería devuelta se anula después de anular sus devoluciones. @throws VentaConDevoluciones */
export function exigirSinDevoluciones(vigentes: readonly { numero: number; anioDeNumero: number }[]): void {
  if (vigentes.length === 0) return;
  const numeros = vigentes.map(numeroDeDevolucionDeVenta).join(', ');
  throw new VentaConDevoluciones(`La venta tiene devoluciones (${numeros}): anúlelas primero.`);
}

/** Cómo bajó la deuda de la venta, aparte de su saldo. */
export interface BajasDeLaDeuda {
  /** Lo castigado como incobrable que no se ha recuperado. */
  castigadoSinRecuperarCentavos: number;
  conDiferenciasPerdonadas: boolean;
  /** Un recibo vigente con cheque abonó la deuda. */
  abonadaConCheque: boolean;
}

/**
 * Castigar y perdonar bajan el saldo sin que entre dinero: devolver así entregaría lo que nunca se cobró.
 * @throws VentaNoSeDevuelve
 */
export function exigirDeudaSinPerdones({ castigadoSinRecuperarCentavos, conDiferenciasPerdonadas }: BajasDeLaDeuda) {
  if (castigadoSinRecuperarCentavos > 0) {
    throw new VentaNoSeDevuelve('La deuda de esta venta tiene un castigo: anúlelo primero.');
  }
  if (conDiferenciasPerdonadas) {
    throw new VentaNoSeDevuelve(
      'A la deuda de esta venta se le perdonó una diferencia: anúlela primero (con su recibo, si nació de uno).',
    );
  }
}
