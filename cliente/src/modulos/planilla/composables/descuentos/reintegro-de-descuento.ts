import { textoONulo } from '@/modulos/core/utilidades/edicion';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { Abono, DatosDeReintegro, Descuento } from '../../servicios/descuentos.tipos';

/** Cómo sale el dinero cuando los reintegros se pagan por Bancos. */
export type FormaDeReintegroPorBancos = 'transferencia' | 'cheque';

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
}

/** El código con el que el servidor responde que ese pago no sale al momento. */
export const REINTEGRO_PIDE_APROBACION = 'reintegro_requiere_aprobacion_en_bancos';

export interface PermisosDeReintegros {
  verMontos: boolean;
  reintegrar: boolean;
}

const centavos = (texto: string | null | undefined): number => Math.round(Number(texto ?? 0) * 100);

/**
 * Lo más que se puede devolver, para no ofrecer lo que el servidor va a rechazar (§37.4): de un descuento vigente, lo
 * descontado que no se haya reintegrado; de uno terminado, solo lo cobrado de más.
 */
export function maximoAReintegrar(descuento: Descuento): number {
  const descontado = Math.max(0, centavos(descuento.descontado) - centavos(descuento.reintegrado));
  if (descuento.estado === 'vigente') return descontado / 100;
  if (descuento.estado !== 'terminado') return 0;
  if (descuento.saldo === null) return descontado / 100;
  return Math.max(0, -centavos(descuento.saldo)) / 100;
}

export const sePuedeReintegrar = (descuento: Descuento, permisos: PermisosDeReintegros): boolean =>
  permisos.verMontos && permisos.reintegrar && maximoAReintegrar(descuento) > 0;

/** «Reintegros» se ofrece si se puede devolver algo o si ya hay reintegros que ver. */
export const verReintegrosDe = (descuento: Descuento, permisos: PermisosDeReintegros): boolean =>
  sePuedeReintegrar(descuento, permisos) || (permisos.verMontos && centavos(descuento.reintegrado) > 0);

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
});

export const reintegroNuevo = (datos: {
  descuento: Descuento;
  persona: string;
  porBancos: boolean;
  cuentaBancariaId?: string | null;
  chequeraId?: string | null;
}): EdicionDeReintegro => ({
  ...reintegroCerrado(),
  abierta: true,
  descuento: datos.descuento,
  persona: datos.persona,
  porBancos: datos.porBancos,
  cuentaBancariaId: datos.cuentaBancariaId || null,
  chequeraId: datos.chequeraId || null,
});

const ES_DECIMAL = /^\d+(\.\d{1,2})?$/;
const montoDe = (texto: string): string => texto.trim().replace(',', '.');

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

function erroresDelMedio(edicion: EdicionDeReintegro): Record<string, string> {
  if (!edicion.porBancos) return {};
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
  if (!edicion.porBancos) return {};
  const transferencia = edicion.forma === 'transferencia';
  return {
    forma: edicion.forma,
    cuentaBancariaId: transferencia ? edicion.cuentaBancariaId : null,
    chequeraId: transferencia ? null : edicion.chequeraId,
    referencia: textoONulo(edicion.referencia),
    ...(edicion.conLaPlanilla ? { conLaPlanilla: true } : {}),
  };
}

export const datosDelReintegro = (edicion: EdicionDeReintegro): DatosDeReintegro => ({
  monto: montoDe(edicion.monto),
  fecha: textoONulo(edicion.fecha),
  motivo: edicion.motivo.trim(),
  ...datosDelMedio(edicion),
});

/** Lo que se confirma antes de registrar; `medio` es la cuenta o la chequera elegida. */
export function resumenDelReintegro(edicion: EdicionDeReintegro, medio = 'la cuenta de la empresa'): string {
  const monto = formatearMonto(montoDe(edicion.monto));
  const como =
    !edicion.porBancos || edicion.conLaPlanilla
      ? 'Se pagará con la siguiente planilla, como un ingreso que no es salario.'
      : edicion.forma === 'transferencia'
        ? `Sale por transferencia desde ${medio}; queda registrado en Bancos.`
        : `Sale con un cheque no negociable de ${medio}.`;
  return `Se devuelven ${monto} a ${edicion.persona} por lo que se le descontó de más. ${como} El saldo del descuento sube por ese monto y no se devuelven cuotas del IGSS ni ISR.`;
}

const POR_DONDE: Record<Abono['forma'], string> = {
  en_planilla: 'con la planilla',
  transferencia: 'por transferencia',
  cheque: 'con cheque',
  efectivo: 'en efectivo',
  deposito: 'por depósito',
};

export const textoDelReintegro = (reintegro: Abono): string => {
  const texto = `${formatearFecha(reintegro.fecha)} · ${formatearMonto(reintegro.monto)} · ${POR_DONDE[reintegro.forma]}`;
  return reintegro.pendienteDePago ? `${texto} · pendiente: se paga con la próxima planilla` : texto;
};
