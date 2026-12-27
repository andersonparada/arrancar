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
import type { PagoPorAnular } from '../../../dominio/anulacion-de-venta.js';
import type { SolicitudDeDevolucionDeVenta } from '../../dto/devolucion-de-venta.dto.js';
import type { VentaPorDevolver } from '../../puertos/puertos-de-devoluciones-de-venta.js';

export interface SituacionDelDinero {
  venta: VentaPorDevolver;
  totalCentavos: number;
  deudaCentavos: number;
  pagos: readonly PagoPorAnular[];
  conCartera: boolean;
}

export interface RepartoDelDinero {
  aLaDeudaCentavos: number;
  entregadoCentavos: number;
  aFavorCentavos: number;
  /** Con cargo en la cartera o saldo a favor, la rebaja pasa por ella. */
  porLaCartera: boolean;
}

export const pagadaConCheque = (pagos: readonly PagoPorAnular[]): boolean => pagos.some((pago) => pago.esCheque);

export function destinosPosibles(
  { venta, pagos, conCartera }: Omit<SituacionDelDinero, 'totalCentavos' | 'deudaCentavos'>,
  chequeConfirmado: boolean,
): PosiblesDestinos {
  return {
    entregar: chequeConfirmado || !pagadaConCheque(pagos),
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
  { venta, conCartera }: SituacionDelDinero,
  { entregadoCentavos, aFavorCentavos }: Pick<RepartoDelDinero, 'entregadoCentavos' | 'aFavorCentavos'>,
): boolean {
  if (venta.clase === 'formal' || venta.cargoId !== null || aFavorCentavos > 0) return true;
  return venta.claseDeCaja === 'directa' && venta.clienteId !== null && conCartera && entregadoCentavos > 0;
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
  const destino = exigirDestino(situacion, sobrante, solicitud);
  const entregadoCentavos = destino === 'entregar' ? sobrante : 0;
  const aFavorCentavos = destino === 'a_favor' ? sobrante : 0;
  // Con factura, la nota es un abono de la cartera aunque todo se entregue.
  const porLaCartera = pasaPorLaCartera(situacion, { entregadoCentavos, aFavorCentavos });
  return { aLaDeudaCentavos: aLaDeuda, entregadoCentavos, aFavorCentavos, porLaCartera };
}

/** Lo que se necesita para entregar dinero. @throws DevolucionDeVentaInvalida */
export function exigirDatosDeLaEntrega(solicitud: SolicitudDeDevolucionDeVenta, esEfectivo: boolean): void {
  if (!solicitud.recibidoPor?.trim()) throw new DevolucionDeVentaInvalida('Anote quién recibe el dinero.');
  if (!esEfectivo && !solicitud.referencia?.trim()) {
    throw new DevolucionDeVentaInvalida('Anote la referencia de la devolución que no es en efectivo.');
  }
}
