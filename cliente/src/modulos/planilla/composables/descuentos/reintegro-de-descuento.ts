import { sinMiles } from '@/modulos/core/utilidades/numero-escrito';
import { textoONulo } from '@/modulos/core/utilidades/edicion';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { DatosDeReintegro, Descuento } from '../../servicios/descuentos.tipos';
import { camposDeLaClase } from './campos-de-la-clase';
import { comoSaleEnEfectivo, datosEnEfectivo, errorDelRecibido, vaEnEfectivo } from './reintegro-en-efectivo';

/** Cómo sale el dinero cuando los reintegros se pagan por Bancos. */
export type FormaDeReintegroPorBancos = 'transferencia' | 'cheque' | 'por_banco';

export interface EdicionDeReintegro {
  abierta: boolean;
  descuento: Descuento | null;
  persona: string;
  monto: string;
  /** Vacía: hoy. */
  fecha: string;
  motivo: string;
  /** La empresa los paga por Bancos (con Bancos activo); si no, van en la siguiente planilla. */
  porBancos: boolean;
  forma: FormaDeReintegroPorBancos;
  cuentaBancariaId: string | null;
  chequeraId: string | null;
  referencia: string;
  /** El servidor respondió que Bancos pide aprobación para este pago: se ofrece devolverlo con la planilla. */
  pideAprobacion: boolean;
  conLaPlanilla: boolean;
  /** En un embargo, por qué hoy no se puede reintegrar; `null` si no hay nada que explicar. */
  avisoDeEmbargo: string | null;
  /** Lo retenido de un embargo a quien ya no trabaja aquí: no hay planilla donde devolverlo, se le paga aparte. */
  seLePagaAparte: boolean;
  /** En efectivo, quien firma de recibido. */
  recibidoPor: string;
}

/** El código con el que el servidor responde que ese pago no sale al momento. */
export const REINTEGRO_PIDE_APROBACION = 'reintegro_requiere_aprobacion_en_bancos';

export interface PermisosDeReintegros {
  verMontos: boolean;
  reintegrar: boolean;
}

const centavos = (texto: string | null | undefined): number => Math.round(Number(texto ?? 0) * 100);

/**
 * Lo más que se puede devolver: el que manda el servidor al pedir el descuento (ya resta lo que está por pagar).
 * En la lista no llega, así que para decidir si se ofrece el botón se estima aquí.
 */
export function maximoAReintegrar(descuento: Descuento): number {
  if (typeof descuento.maximoAReintegrar === 'string') return centavos(descuento.maximoAReintegrar) / 100;
  return maximoEstimado(descuento);
}

/**
 * Lo más que se puede devolver, para no ofrecer lo que el servidor va a rechazar (§37.4): de un descuento vigente, lo
 * descontado que no se haya reintegrado; de uno terminado, solo lo cobrado de más.
 */
function maximoEstimado(descuento: Descuento): number {
  const descontado = Math.max(0, centavos(descuento.descontado) - centavos(descuento.reintegrado));
  // En un embargo lo que se puede lo dice el servidor al abrir: aquí solo se decide si vale la pena preguntar.
  if (camposDeLaClase(descuento.clase).esEmbargo) return descuento.estado === 'anulado' ? 0 : descontado / 100;
  if (descuento.estado === 'vigente') return descontado / 100;
  if (descuento.estado !== 'terminado') return 0;
  if (descuento.saldo === null) return descontado / 100;
  return Math.max(0, -centavos(descuento.saldo)) / 100;
}

export const sePuedeReintegrar = (descuento: Descuento, permisos: PermisosDeReintegros): boolean =>
  permisos.verMontos && permisos.reintegrar && maximoAReintegrar(descuento) > 0;

/** «Reintegros» se ofrece si se puede devolver algo o si ya hay reintegros que ver. */
export const verReintegrosDe = (descuento: Descuento, permisos: PermisosDeReintegros): boolean =>
  sePuedeReintegrar(descuento, permisos) ||
  (permisos.verMontos && centavos(descuento.reintegrado) + centavos(descuento.reintegradoPorPagar) > 0);

export const reintegroCerrado = (): EdicionDeReintegro => ({
  abierta: false,
  descuento: null,
  persona: '',
  monto: '',
  fecha: '',
  motivo: '',
  porBancos: false,
  forma: 'transferencia',
  cuentaBancariaId: null,
  chequeraId: null,
  referencia: '',
  pideAprobacion: false,
  conLaPlanilla: false,
  avisoDeEmbargo: null,
  seLePagaAparte: false,
  recibidoPor: '',
});

export const reintegroNuevo = (datos: {
  descuento: Descuento;
  persona: string;
  porBancos: boolean;
  cuentaBancariaId?: string | null;
  chequeraId?: string | null;
  /** Sin permiso de pagar reintegros solo se puede dejar por pagar. */
  puedePagar?: boolean;
}): EdicionDeReintegro => ({
  ...reintegroCerrado(),
  abierta: true,
  descuento: datos.descuento,
  persona: datos.persona,
  porBancos: datos.porBancos,
  forma: datos.porBancos && datos.puedePagar === false ? 'por_banco' : 'transferencia',
  cuentaBancariaId: datos.cuentaBancariaId || null,
  chequeraId: datos.chequeraId || null,
});

const ES_DECIMAL = /^\d+(\.\d{1,2})?$/;
const montoDe = (texto: string): string => sinMiles(texto.trim());

function errorDelMonto(edicion: EdicionDeReintegro): string | null {
  const monto = montoDe(edicion.monto);
  if (!ES_DECIMAL.test(monto) || Number(monto) <= 0) {
    return 'Escriba cuánto se devuelve, con hasta dos decimales, por ejemplo 150.00.';
  }
  const maximo = edicion.descuento ? maximoAReintegrar(edicion.descuento) : 0;
  return centavos(monto) > centavos(String(maximo))
    ? `Lo más que se puede devolver es ${formatearMonto(maximo)}.`
    : null;
}

const seDevuelveConElFiniquito = ({ descuento }: EdicionDeReintegro): boolean =>
  descuento?.seDevuelveConElFiniquito === true;

/** Elegido por Bancos, «con el finiquito» no necesita forma de pago ni que Bancos pida aprobación (§37.29, 3). */
export const vaEnElFiniquito = (edicion: EdicionDeReintegro): boolean =>
  edicion.conLaPlanilla && seDevuelveConElFiniquito(edicion);

export const ofreceConLaPlanilla = (edicion: EdicionDeReintegro): boolean =>
  !edicion.seLePagaAparte && (edicion.pideAprobacion || seDevuelveConElFiniquito(edicion));

export { vaEnEfectivo } from './reintegro-en-efectivo';

/** No se paga por Bancos: la empresa paga con la planilla, o se eligió «Devolverlo con...». */
const saleConLaPlanilla = (edicion: EdicionDeReintegro): boolean =>
  !vaEnEfectivo(edicion) && (!edicion.porBancos || edicion.conLaPlanilla);

/** Va en el finiquito (o en una complementaria) y no en la siguiente planilla. */
export const saleEnElFiniquito = (edicion: EdicionDeReintegro): boolean =>
  saleConLaPlanilla(edicion) && seDevuelveConElFiniquito(edicion);

/** La frase de la ventana cuando la empresa no paga los reintegros por Bancos. */
export const comoSePagaSinBancos = (edicion: EdicionDeReintegro): string =>
  seDevuelveConElFiniquito(edicion)
    ? 'El reintegro se paga en el finiquito o en una planilla complementaria, como un ingreso que no es salario.'
    : 'El reintegro se paga con la siguiente planilla, como un ingreso que no es salario.';

function erroresDelMedio(edicion: EdicionDeReintegro): Record<string, string> {
  if (vaEnEfectivo(edicion)) return errorDelRecibido(edicion.recibidoPor);
  if (!edicion.porBancos || vaEnElFiniquito(edicion)) return {};
  if (edicion.forma === 'transferencia' && !edicion.cuentaBancariaId) {
    return { cuentaBancariaId: 'Elija la cuenta de la empresa de donde sale el reintegro.' };
  }
  if (edicion.forma === 'cheque' && !edicion.chequeraId) return { chequeraId: 'Elija la chequera del cheque.' };
  return {};
}

export function erroresDeReintegro(edicion: EdicionDeReintegro): Record<string, string> {
  const errores = erroresDelMedio(edicion);
  const monto = errorDelMonto(edicion);
  if (monto) errores.monto = monto;
  const motivo = edicion.motivo.trim();
  if (motivo.length < 10 || motivo.length > 300) errores.motivo = 'Escriba el motivo (de 10 a 300 letras).';
  return errores;
}

function datosDelMedio(edicion: EdicionDeReintegro): Partial<DatosDeReintegro> {
  if (vaEnEfectivo(edicion)) return datosEnEfectivo(edicion.recibidoPor);
  if (!edicion.porBancos) return {};
  if (vaEnElFiniquito(edicion)) return { conLaPlanilla: true };
  if (edicion.forma === 'por_banco') return { forma: 'por_banco' };
  return datosDelBanco(edicion);
}

/** Solo lo de su forma y con valor: la API no acepta nulos en estos campos. */
function datosDelBanco(edicion: EdicionDeReintegro): Partial<DatosDeReintegro> {
  const referencia = textoONulo(edicion.referencia);
  return {
    forma: edicion.forma,
    ...(edicion.forma === 'transferencia'
      ? { cuentaBancariaId: edicion.cuentaBancariaId ?? '' }
      : { chequeraId: edicion.chequeraId ?? '' }),
    ...(referencia ? { referencia } : {}),
    ...(edicion.conLaPlanilla ? { conLaPlanilla: true } : {}),
  };
}

export const datosDelReintegro = (edicion: EdicionDeReintegro): DatosDeReintegro => ({
  monto: montoDe(edicion.monto),
  fecha: textoONulo(edicion.fecha),
  motivo: edicion.motivo.trim(),
  ...datosDelMedio(edicion),
});

/** Por dónde sale el dinero del reintegro, en una frase. */
function comoSale(edicion: EdicionDeReintegro, medio: string): string {
  if (vaEnEfectivo(edicion)) return comoSaleEnEfectivo(edicion.recibidoPor);
  if (saleEnElFiniquito(edicion))
    return 'Se pagará en el finiquito o en una planilla complementaria, como un ingreso que no es salario.';
  if (saleConLaPlanilla(edicion)) return 'Se pagará con la siguiente planilla, como un ingreso que no es salario.';
  if (edicion.forma === 'por_banco')
    return 'Queda por pagar: otra persona con permiso lo paga por el banco. Mientras tanto es una deuda de la empresa y el saldo no cambia.';
  return edicion.forma === 'transferencia'
    ? `Sale por transferencia desde ${medio}; queda registrado en el libro de bancos.`
    : `Sale con un cheque no negociable de ${medio}.`;
}

/** Lo que se confirma antes de registrar; `medio` es la cuenta o la chequera elegida. */
export function resumenDelReintegro(edicion: EdicionDeReintegro, medio = 'la cuenta de la empresa'): string {
  const monto = formatearMonto(montoDe(edicion.monto));
  const efecto =
    edicion.porBancos && edicion.forma === 'por_banco' && !edicion.conLaPlanilla
      ? 'No se devuelven cuotas del IGSS ni ISR.'
      : 'Ese monto deja de contar como descontado a la persona; no se devuelven cuotas del IGSS ni ISR.';
  const porQue = camposDeLaClase(edicion.descuento?.clase ?? null).esEmbargo
    ? 'de lo retenido, según la devolución autorizada'
    : 'por lo que se le descontó de más';
  return `Se devuelven ${monto} a ${edicion.persona} ${porQue}. ${comoSale(edicion, medio)} ${efecto}`;
}

/** Por Bancos y con un descuento que admite «Devolverlo con el finiquito»: anular puede ser el primer paso (§37.31, 5). */
export const sePuedePasarAlFiniquito = (edicion: EdicionDeReintegro): boolean =>
  edicion.porBancos && seDevuelveConElFiniquito(edicion);

const AVISO_POR_PAGAR =
  'Este reintegro todavía no se paga. Anúlelo solo si se registró por error: si se le debe a la persona, páguelo';
const AVISO_POR_PAGAR_CON_FINIQUITO =
  'Este reintegro todavía no se paga. Si se le debe a la persona, páguelo; o, para devolverlo con el finiquito, ' +
  'anúlelo y regístrelo enseguida con "Devolverlo con el finiquito". Si solo lo anula, la persona se queda sin ese ' +
  'dinero. Anúlelo sin registrarlo de nuevo solo si fue un error';
const ANULADO_POR_PAGAR = 'Reintegro anulado. No se había pagado: no se movió dinero ni cambió el saldo';

/** Qué se dice antes de anular un reintegro, según si ya se pagó (§37.29, 12). */
export function avisoAlAnularReintegro(estado: string | undefined, conFiniquito = false, conBancos = true): string {
  if (estado !== 'por_pagar') {
    const enElBanco = conBancos ? ' o se anula su movimiento en el banco' : '';
    return `Se deshace el pago: se retira de la planilla${enElBanco}. Si una planilla aprobada ya lo pagó, no se puede.`;
  }
  return conFiniquito ? AVISO_POR_PAGAR_CON_FINIQUITO : AVISO_POR_PAGAR;
}

export function exitoAlAnularReintegro(estado: string | undefined, conFiniquito = false): string {
  if (estado !== 'por_pagar') return 'Reintegro anulado: el saldo del descuento volvió a bajar.';
  return conFiniquito
    ? `${ANULADO_POR_PAGAR}. Si se le debe a la persona, regístrelo ahora con "Devolverlo con el finiquito"`
    : ANULADO_POR_PAGAR;
}

export { textoDelReintegro } from './texto-del-reintegro';
