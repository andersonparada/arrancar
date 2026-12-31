/** A dónde va el dinero de una devolución, sin Vue: primero baja la deuda de la venta y solo el sobrante se entrega. */
import { aCentavos } from '@/modulos/core/utilidades/conversion-de-montos';
import { puedeSalirDinero } from './devolucion-certificada';
import type {
  DatosParaDevolver,
  DestinoDelSobrante,
  MedioParaEntregar,
} from '../../servicios/devoluciones-de-venta.api';

export interface DineroEscrito {
  destino: DestinoDelSobrante | null;
  chequeConfirmado: boolean;
  medioId: string | null;
}

export interface Reparto {
  total: number;
  aLaDeuda: number;
  sobrante: number;
  /** Las salidas posibles para el sobrante. */
  posibles: DestinoDelSobrante[];
  /** La elegida, o la única; `null` si no sobra o falta elegir. */
  destino: DestinoDelSobrante | null;
  entregado: number;
  aFavor: number;
  /** De lo que queda a favor, lo que no se puede entregar por venir de una devolución fuera de plazo. */
  marcado: number;
}

/** Con cheque sin confirmar no se entrega nada; al confirmarlo, sí. */
export function destinosDe(datos: DatosParaDevolver, chequeConfirmado: boolean): DestinoDelSobrante[] {
  const conDinero = datos.destinosPosibles.includes('entregar') || (datos.pagadaConCheque && chequeConfirmado);
  const entregar = conDinero && puedeSalirDinero(datos);
  return [
    ...(entregar ? (['entregar'] as const) : []),
    ...(datos.destinosPosibles.includes('a_favor') ? (['a_favor'] as const) : []),
  ];
}

/** La elegida si todavía es posible; con una sola, esa; sin sobrante, ninguna. */
function destinoDe(
  escrito: DineroEscrito,
  posibles: DestinoDelSobrante[],
  sobrante: number,
): DestinoDelSobrante | null {
  if (sobrante <= 0) return null;
  if (escrito.destino && posibles.includes(escrito.destino)) return escrito.destino;
  return posibles.length === 1 ? posibles[0]! : null;
}

/** Lo que no se puede entregar: primero se cuenta lo pagado con dinero real. */
function marcadoDelSobrante(datos: DatosParaDevolver, sobrante: number): number {
  const marcado = aCentavos(datos.soloAFavor ?? '0') ?? 0;
  if (marcado === 0) return 0;
  const cobrado = (aCentavos(datos.maximoPorDevolver) ?? 0) - (aCentavos(datos.deudaDeLaVenta) ?? 0);
  return Math.max(sobrante - Math.max(cobrado - marcado, 0), 0);
}

export function repartoDe(datos: DatosParaDevolver, total: number, escrito: DineroEscrito): Reparto {
  const aLaDeuda = Math.min(total, Math.max(aCentavos(datos.deudaDeLaVenta) ?? 0, 0));
  const sobrante = total - aLaDeuda;
  const posibles = destinosDe(datos, escrito.chequeConfirmado);
  const destino = destinoDe(escrito, posibles, sobrante);
  const marcado = destino ? marcadoDelSobrante(datos, sobrante) : 0;
  const entregado = destino === 'entregar' ? sobrante - marcado : 0;
  const aFavor = destino ? sobrante - entregado : 0;
  return { total, aLaDeuda, sobrante, posibles, destino, entregado, aFavor, marcado };
}

export const medioElegido = (datos: DatosParaDevolver, medioId: string | null): MedioParaEntregar | null =>
  datos.entrega.medios.find((medio) => medio.id === medioId) ?? null;

/** El medio con que se pagó, o el efectivo. */
export function medioPropuesto({ entrega }: DatosParaDevolver): string | null {
  const delPago = entrega.medios.find((medio) => entrega.mediosDelPago.includes(medio.id));
  return (delPago ?? entrega.medios.find((medio) => medio.esEfectivo))?.id ?? null;
}

export type SalidaPorBancos = 'cheque' | 'nota_de_debito' | null;

/** Con qué movimiento de Bancos sale, si sale por allí. */
export function porBancos(datos: DatosParaDevolver, medio: MedioParaEntregar | null): SalidaPorBancos {
  if (!datos.entrega.bancos || !medio || medio.esEfectivo) return null;
  return medio.esCheque ? 'cheque' : 'nota_de_debito';
}

/** Se entrega y sale de un turno que no está abierto. */
export const faltaElTurno = ({ entrega }: DatosParaDevolver, reparto: Reparto): boolean =>
  reparto.entregado > 0 && entrega.deTurno && !entrega.turno;

/** Quien responde por el turno de donde sale el dinero, si no es quien lo está registrando. */
export function responsableQueAcepta(datos: DatosParaDevolver, reparto: Reparto, usuarioId: string | undefined) {
  const { deTurno, turno } = datos.entrega;
  if (reparto.entregado === 0 || !deTurno || !turno || turno.responsableId === usuarioId) return null;
  return turno;
}
