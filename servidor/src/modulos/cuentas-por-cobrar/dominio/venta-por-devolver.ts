import { deCentavos } from '../../core/compartido/dominio/centavos.js';
import {
  DevolucionConRetencion,
  DevolucionMayorQueLoPagado,
  VentaConDevoluciones,
  VentaNoSeDevuelve,
} from './errores-de-devolucion-de-venta.js';

export interface VentaPorRevisarParaDevolver {
  estado: 'vigente' | 'anulada';
  clase: 'formal' | 'control';
  estadoFiscal: string;
  entregada: boolean;
}

function exigirFacturaVigente({ clase, estadoFiscal }: VentaPorRevisarParaDevolver, delCertificador: boolean): void {
  if (clase !== 'formal' || estadoFiscal === (delCertificador ? 'certificado' : 'transcrito')) return;
  throw new VentaNoSeDevuelve('Solo se devuelve de una factura transcrita y vigente.');
}

/**
 * Solo se devuelve lo de una venta vigente, ya entregada, que no se regularizó. La factura transcrita se devuelve
 * anotando su nota; la del certificador (`delCertificador`), pidiéndola.
 * @throws VentaNoSeDevuelve
 */
export function exigirDevolvible(
  venta: VentaPorRevisarParaDevolver,
  regularizada: { factura: string | null } | null,
  delCertificador = false,
): void {
  if (venta.estado === 'anulada') throw new VentaNoSeDevuelve('La venta está anulada.');
  if (!venta.entregada) {
    throw new VentaNoSeDevuelve('El pedido no se ha entregado: anúlelo o entréguelo primero.');
  }
  exigirFacturaVigente(venta, delCertificador);
  if (regularizada) {
    const cual = regularizada.factura ?? 'que la cubre';
    throw new VentaNoSeDevuelve(`Anule primero la factura ${cual} en el Libro de ventas.`);
  }
}

/** «DV-1-2026»; con numeración corrida (año 0), «DV-1». */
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
  /** Lo que el cliente retuvo: baja la deuda con una constancia, sin dinero. */
  retenidoCentavos: number;
  /** Notas, rebajas y aplicaciones de la cuenta de apertura que no son de una devolución: tampoco son dinero. */
  rebajadoSinDineroCentavos: number;
}

export interface CuentasDeLoCobrado {
  totalCentavos: number;
  /** Lo que todavía se debe; `null` sin cargo en la cartera (entonces cuentan los pagos). */
  saldoCentavos: number | null;
  pagadoCentavos: number;
  /** Lo que ya volvió de la venta en devoluciones vigentes. */
  devueltoCentavos: number;
  retenidoCentavos: number;
  rebajadoSinDineroCentavos: number;
}

export interface LoCobrado {
  /** Lo que el cliente pagó de esta venta y todavía no se le ha devuelto ni dejado a favor. */
  disponibleCentavos: number;
  retenidoCentavos: number;
}

/**
 * Lo pagado en dinero es lo que no se debe menos lo que bajó sin dinero; de ahí sale lo ya devuelto (que incluye lo que
 * bajó la deuda). Sin cargo, lo pagado al vender menos lo ya devuelto.
 */
export function loCobradoPorDevolver(cuentas: CuentasDeLoCobrado): LoCobrado {
  const { saldoCentavos, devueltoCentavos, retenidoCentavos } = cuentas;
  const pagado =
    saldoCentavos === null
      ? cuentas.pagadoCentavos
      : cuentas.totalCentavos - saldoCentavos - retenidoCentavos - cuentas.rebajadoSinDineroCentavos;
  return { disponibleCentavos: Math.max(pagado - devueltoCentavos, 0), retenidoCentavos };
}

/**
 * Nunca se entrega ni queda a favor más de lo que el cliente pagó. Lo retenido lo decide el contador: se avisa aparte.
 * @throws DevolucionConRetencion o DevolucionMayorQueLoPagado
 */
export function exigirDineroCobrado(cobrado: LoCobrado, reparto: { deudaCentavos: number; sobranteCentavos: number }) {
  const { disponibleCentavos, retenidoCentavos } = cobrado;
  if (reparto.sobranteCentavos <= disponibleCentavos) return;
  const hasta = `puede devolver hasta Q${deCentavos(reparto.deudaCentavos + disponibleCentavos)}`;
  if (retenidoCentavos > 0) {
    throw new DevolucionConRetencion(
      `El cliente retuvo Q${deCentavos(retenidoCentavos)} de esta venta y ese dinero no se recibió: ${hasta}. ` +
        'Para devolver más, consulte a su contador; si decide que la retención no va, quítela del recibo y repita.',
    );
  }
  throw new DevolucionMayorQueLoPagado(
    `El cliente no ha pagado tanto de esta venta: ${hasta}. ` +
      'Lo demás bajó sin dinero (una nota o una rebaja): anúlela primero o devuelva menos.',
  );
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
