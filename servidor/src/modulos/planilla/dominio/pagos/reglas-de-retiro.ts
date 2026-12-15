import { motivoValido } from '../motivos-de-planilla.js';
import type { ConstanciaDeEntrega, PagoDePlanilla, RetiroDePlanilla } from './datos-de-pago.js';
import { CONSTANCIAS } from './datos-de-pago.js';
import {
  CustodioInvalido,
  CustodioNoAnulaRetiro,
  CustodioNoLiquidaFaltante,
  EntregaNoPosible,
  FaltanteSinPermiso,
  LiquidacionNoCuadra,
  MontoDeRetiroInvalido,
  MotivoDeFaltanteObligatorio,
  PagoDeRetiroLiquidado,
  PagoYaAnulado,
  RetiroConEntregasPendientes,
  RetiroConPagos,
  RetiroNoAbierto,
  RetiroSinSaldo,
  SoloElCustodioEntrega,
} from './errores-de-pago.js';

/** El monto del retiro en centavos. @throws MontoDeRetiroInvalido */
export function exigirMontoDeRetiro(centavos: number): number {
  if (!Number.isInteger(centavos) || centavos <= 0) throw new MontoDeRetiroInvalido();
  return centavos;
}

/** Quien lleva el efectivo: el nombre escrito o, si es un usuario, el suyo. @throws CustodioInvalido */
export function nombreDelCustodio(escrito: string | null | undefined, delUsuario: string | null): string {
  const limpio = escrito?.trim() || delUsuario?.trim() || '';
  if (limpio.length < 3 || limpio.length > 150) throw new CustodioInvalido();
  return limpio;
}

/** @throws RetiroNoAbierto */
export function exigirRetiroAbierto(retiro: Pick<RetiroDePlanilla, 'estado'>): void {
  if (retiro.estado !== 'abierto') throw new RetiroNoAbierto(retiro.estado);
}

/** Lo repartido (pagos vigentes) más lo nuevo no puede pasar del monto retirado. @throws RetiroSinSaldo */
export function exigirSaldoParaRepartir(
  retiro: Pick<RetiroDePlanilla, 'montoCentavos'>,
  { repartidoCentavos, nuevoCentavos }: { repartidoCentavos: number; nuevoCentavos: number },
): void {
  if (repartidoCentavos + nuevoCentavos > retiro.montoCentavos) throw new RetiroSinSaldo();
}

/** Lo que queda del retiro: lo retirado menos lo repartido. */
export function sobranteDelRetiro(retiro: Pick<RetiroDePlanilla, 'montoCentavos'>, repartidoCentavos: number): number {
  return retiro.montoCentavos - repartidoCentavos;
}

/** Un retiro con pagos vigentes no se anula. @throws RetiroConPagos */
export function exigirRetiroSinPagos(pagosVigentes: number): void {
  if (pagosVigentes > 0) throw new RetiroConPagos();
}

/** Para liquidar, todo lo repartido ya se entregó. @throws RetiroConEntregasPendientes */
export function exigirEntregasCompletas(pendientes: number): void {
  if (pendientes > 0) throw new RetiroConEntregasPendientes();
}

/** Lo que el usuario pidió al liquidar, ya en centavos. */
export interface LiquidacionPedida {
  devueltoCentavos: number;
  faltanteCentavos: number;
  motivoDeFaltante: string | null;
}

/**
 * Lo devuelto más el faltante debe ser todo el sobrante; un faltante lleva su motivo. Devuelve el motivo limpio.
 * @throws LiquidacionNoCuadra, MotivoDeFaltanteObligatorio
 */
export function exigirLiquidacionCuadrada(sobranteCentavos: number, pedida: LiquidacionPedida): string | null {
  const { devueltoCentavos, faltanteCentavos } = pedida;
  if (devueltoCentavos < 0 || faltanteCentavos < 0 || devueltoCentavos + faltanteCentavos !== sobranteCentavos) {
    throw new LiquidacionNoCuadra();
  }
  if (faltanteCentavos === 0) return null;
  const motivo = motivoValido(pedida.motivoDeFaltante);
  if (motivo === null) throw new MotivoDeFaltanteObligatorio();
  return motivo;
}

/** @throws SoloElCustodioEntrega */
export function exigirCustodio(retiro: Pick<RetiroDePlanilla, 'custodioUsuarioId'>, usuarioId: string): void {
  if (retiro.custodioUsuarioId !== usuarioId) throw new SoloElCustodioEntrega();
}

/** La constancia de la entrega: firma o huella. @throws EntregaNoPosible */
export function exigirConstancia(valor: string | null | undefined): ConstanciaDeEntrega {
  const constancia = CONSTANCIAS.find((posible) => posible === valor);
  if (constancia === undefined) throw new EntregaNoPosible('Indique si la persona firmó o puso su huella.');
  return constancia;
}

/** La entrega solo se marca en el pago de efectivo de un retiro, vigente, y una vez por recibo. @throws EntregaNoPosible */
export function exigirEntregable(pago: PagoDePlanilla, reciboId: string): void {
  if (pago.estado !== 'vigente') throw new EntregaNoPosible('El pago está anulado.');
  if (pago.retiroId === null) throw new EntregaNoPosible('Solo se marca la entrega en pagos hechos con un retiro.');
  const del = pago.recibos.find((recibo) => recibo.reciboId === reciboId && recibo.vigente);
  if (del === undefined) throw new EntregaNoPosible('Ese recibo no está en el pago.');
  if (del.entregadoEn !== null) throw new EntregaNoPosible('Ese recibo ya se marcó como entregado.');
}

/** Un pago vigente se anula; el de un retiro ya liquidado, no. @throws PagoYaAnulado, PagoDeRetiroLiquidado */
export function exigirPagoAnulable(pago: Pick<PagoDePlanilla, 'estado'>, retiro: RetiroDePlanilla | null): void {
  if (pago.estado === 'anulado') throw new PagoYaAnulado();
  if (retiro !== null && retiro.estado === 'liquidado') throw new PagoDeRetiroLiquidado();
}

/**
 * Quien deja un faltante tiene el permiso de anular pagos y no es el custodio del retiro: una sola persona no puede
 * sacar efectivo y darlo por perdido (S1, S16). Sin faltante no se exige nada.
 * @throws FaltanteSinPermiso, CustodioNoLiquidaFaltante
 */
export function exigirQuienPuedeDejarFaltante(datos: {
  faltanteCentavos: number;
  puedeAnular: boolean;
  esElCustodio: boolean;
}): void {
  if (datos.faltanteCentavos === 0) return;
  if (!datos.puedeAnular) throw new FaltanteSinPermiso();
  if (datos.esElCustodio) throw new CustodioNoLiquidaFaltante();
}

/**
 * El custodio no anula el retiro que tuvo a su cargo: anularlo devuelve el efectivo al libro de bancos sin dejar faltante,
 * y una sola persona podría sacarlo y borrar el rastro (S1, S16, CWE-654). Quien lo abrió sí puede anularlo siempre que no
 * sea el custodio (decisión simple, pendiente de confirmar con el representante del usuario).
 * @throws CustodioNoAnulaRetiro
 */
export function exigirQuienPuedeAnularRetiro(datos: { esElCustodio: boolean }): void {
  if (datos.esElCustodio) throw new CustodioNoAnulaRetiro();
}
