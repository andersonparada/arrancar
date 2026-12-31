import { RequiereCuentasPorCobrar } from '../../../dominio/errores-de-credito.js';
import {
  destinoDelSobrante,
  repartirEntreDeudaYSobrante,
  type PosiblesDestinos,
} from '../../../dominio/dinero-de-una-devolucion.js';
import {
  DevolucionDeVentaInvalida,
  ElChequeAunNoSeConfirma,
  FaltaElegirElDestinoDelSobrante,
  VentaNoSeDevuelve,
} from '../../../dominio/errores-de-devolucion-de-venta.js';
import { repartirElSobrante, type SobranteRepartido } from '../../../dominio/saldo-marcado.js';
import type { PagoPorAnular } from '../../../dominio/anulacion-de-venta.js';
import { exigirDineroCobrado, type BajasDeLaDeuda, type LoCobrado } from '../../../dominio/venta-por-devolver.js';
import type { SolicitudDeDevolucionDeVenta } from '../../dto/devolucion-de-venta.dto.js';
import type { VentaPorDevolver } from '../../puertos/puertos-de-devoluciones-de-venta.js';

export interface SituacionDelDinero {
  venta: VentaPorDevolver;
  totalCentavos: number;
  deudaCentavos: number;
  /** Lo que el cliente pagó de la venta y todavía no se le ha devuelto. */
  cobrado: LoCobrado;
  /** Lo cobrado que entró como saldo de una devolución fuera de plazo y no ha vuelto. */
  marcadoCentavos: number;
  /** Algo de lo cobrado entró con cheque, al vender o abonando la deuda después. */
  conCheque: boolean;
  conCartera: boolean;
  /** El dinero sale del turno de la caja que vendió; no, del dinero guardado o de Bancos. */
  deTurno: boolean;
  /** No lleva nota: el libro no baja y la venta se trata como una sin factura. */
  porRegularizar?: boolean | undefined;
}

export interface RepartoDelDinero extends SobranteRepartido {
  aLaDeudaCentavos: number;
  /** Con cargo en la cartera o saldo a favor, la rebaja pasa por ella. */
  porLaCartera: boolean;
}

export const pagadaConCheque = (pagos: readonly PagoPorAnular[], bajas: BajasDeLaDeuda | null): boolean =>
  pagos.some((pago) => pago.esCheque) || (bajas?.abonadaConCheque ?? false);

export function destinosPosibles(
  { venta, conCheque, conCartera }: Pick<SituacionDelDinero, 'venta' | 'conCheque' | 'conCartera'>,
  chequeConfirmado: boolean,
): PosiblesDestinos {
  return {
    entregar: chequeConfirmado || !conCheque,
    aFavor: venta.clienteId !== null && conCartera,
  };
}

function exigirDestino(situacion: SituacionDelDinero, sobrante: number, solicitud: SolicitudDeDevolucionDeVenta) {
  const posibles = destinosPosibles(situacion, solicitud.chequeConfirmado ?? false);
  const destino = destinoDelSobrante(sobrante, solicitud.destino ?? null, posibles);
  if (destino === 'falta') {
    throw new FaltaElegirElDestinoDelSobrante('Diga si el sobrante se entrega o queda a favor del cliente.');
  }
  if (destino !== 'no_posible') return destino;
  if (!posibles.entregar && solicitud.destino !== 'a_favor') throw new ElChequeAunNoSeConfirma();
  throw new VentaNoSeDevuelve('Para dejarlo a favor hacen falta el cliente y la cartera de clientes encendida.');
}

/**
 * Con factura la nota es un abono de la cartera aunque todo se entregue; sin caja y con cliente, lo entregado queda como
 * devolución de la cartera (la que mira el dinero guardado).
 */
function pasaPorLaCartera(
  { venta, conCartera, deTurno, porRegularizar }: SituacionDelDinero,
  { entregadoCentavos, aFavorCentavos }: Pick<RepartoDelDinero, 'entregadoCentavos' | 'aFavorCentavos'>,
): boolean {
  const conNota = venta.clase === 'formal' && !porRegularizar;
  if (conNota || venta.cargoId !== null || aFavorCentavos > 0) return true;
  return !deTurno && venta.clienteId !== null && conCartera && entregadoCentavos > 0;
}

/** El dinero baja primero lo que se debe de la venta; el sobrante se entrega o queda a favor. */
export function repartirElDinero(
  situacion: SituacionDelDinero,
  solicitud: SolicitudDeDevolucionDeVenta,
): RepartoDelDinero {
  const { venta, totalCentavos, deudaCentavos, conCartera } = situacion;
  if (venta.cargoId && !conCartera) {
    throw new RequiereCuentasPorCobrar('Esta venta tiene una deuda en la cartera: enciéndala para devolver.');
  }
  const { aLaDeuda, sobrante } = repartirEntreDeudaYSobrante(totalCentavos, deudaCentavos);
  exigirDineroCobrado(situacion.cobrado, { deudaCentavos: aLaDeuda, sobranteCentavos: sobrante });
  const destino = exigirDestino(situacion, sobrante, solicitud);
  const partes = repartirElSobrante(sobrante, destino, {
    ...{ cobradoCentavos: situacion.cobrado.disponibleCentavos, marcadoCentavos: situacion.marcadoCentavos },
  });
  exigirDondeGuardarLoMarcado(situacion, partes);
  // Con factura, la nota es un abono de la cartera aunque todo se entregue.
  const porLaCartera = pasaPorLaCartera(situacion, partes);
  return { aLaDeudaCentavos: aLaDeuda, ...partes, porLaCartera };
}

/** Lo marcado solo puede quedar a favor, y para eso hacen falta el cliente y la cartera. */
function exigirDondeGuardarLoMarcado(situacion: SituacionDelDinero, { heredadoCentavos }: SobranteRepartido): void {
  if (heredadoCentavos === 0 || destinosPosibles(situacion, false).aFavor) return;
  throw new VentaNoSeDevuelve(
    'Parte se pagó con saldo de una devolución fuera de plazo y solo puede quedar a favor: encienda la cartera.',
  );
}

/** Lo que se necesita para entregar dinero. @throws DevolucionDeVentaInvalida */
export function exigirDatosDeLaEntrega(solicitud: SolicitudDeDevolucionDeVenta, esEfectivo: boolean): void {
  if (!solicitud.recibidoPor?.trim()) throw new DevolucionDeVentaInvalida('Anote quién recibe el dinero.');
  if (!esEfectivo && !solicitud.referencia?.trim()) {
    throw new DevolucionDeVentaInvalida('Anote la referencia de la devolución que no es en efectivo.');
  }
}
