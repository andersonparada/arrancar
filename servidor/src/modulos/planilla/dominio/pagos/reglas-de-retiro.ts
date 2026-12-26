import { motivoValido } from '../motivos-de-planilla.js';
import type { ConstanciaDeEntrega, DestinoDelFaltante, PagoDePlanilla, RetiroDePlanilla } from './datos-de-pago.js';
import { CONSTANCIAS } from './datos-de-pago.js';
import {
  CustodioInvalido,
  DestinoDelFaltanteObligatorio,
  EntregaNoPosible,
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
import { PagoAnteriorAlRetiro } from './errores-de-reparto.js';
import { CobroAlCustodioNoPermitido, CustodioSinTercero, TerceroDelCustodioNoExiste } from './errores-de-custodio.js';

/** El monto del retiro en centavos. @throws MontoDeRetiroInvalido */
export function exigirMontoDeRetiro(centavos: number): number {
  if (!Number.isInteger(centavos) || centavos <= 0) throw new MontoDeRetiroInvalido();
  return centavos;
}

const comparable = (texto: string): string => texto.trim().replace(/\s+/g, ' ').toLowerCase();

/**
 * Quien lleva el efectivo: siempre el nombre del usuario custodio, que es también el beneficiario del cheque (S14). Un
 * nombre escrito distinto se rechaza: el cheque no puede salir a nombre de otra persona.
 * @throws CustodioInvalido
 */
export function nombreDelCustodio(escrito: string | null | undefined, delUsuario: string | null): string {
  const nombre = delUsuario?.trim() ?? '';
  if (nombre.length < 3 || nombre.length > 150) throw new CustodioInvalido();
  if (escrito?.trim() && comparable(escrito) !== comparable(nombre)) {
    throw new CustodioInvalido('El retiro sale a nombre del usuario custodio: no puede ser otro nombre.');
  }
  return nombre;
}

/** Lo que sale de un retiro se paga desde el día en que se retiró. @throws PagoAnteriorAlRetiro */
export function exigirPagoDesdeElRetiro(retiro: Pick<RetiroDePlanilla, 'fecha'>, fecha: string): void {
  if (fecha < retiro.fecha) throw new PagoAnteriorAlRetiro(retiro.fecha);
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

/**
 * Un faltante dice a dónde va; sin faltante no hay destino. Devuelve el destino que se guarda.
 * @throws DestinoDelFaltanteObligatorio
 */
export function exigirDestinoDelFaltante(
  faltanteCentavos: number,
  destino: DestinoDelFaltante | null | undefined,
): DestinoDelFaltante | null {
  if (faltanteCentavos === 0) return null;
  if (!destino) throw new DestinoDelFaltanteObligatorio();
  return destino;
}

/**
 * El faltante cobrado al custodio exige su tercero (A3).
 * @throws CustodioSinTercero
 */
export function exigirTerceroDelCustodio(
  destino: DestinoDelFaltante | null,
  custodioTerceroId: string | null | undefined,
): string | null {
  if (destino !== 'cuenta_por_cobrar_al_custodio') return null;
  if (!custodioTerceroId) throw new CustodioSinTercero();
  return custodioTerceroId;
}

/** @throws CobroAlCustodioNoPermitido */
export function exigirCobroPermitido(permitido: boolean): void {
  if (!permitido) throw new CobroAlCustodioNoPermitido();
}

/** @throws TerceroDelCustodioNoExiste */
export function exigirTerceroExistente(existe: boolean): void {
  if (!existe) throw new TerceroDelCustodioNoExiste();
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
