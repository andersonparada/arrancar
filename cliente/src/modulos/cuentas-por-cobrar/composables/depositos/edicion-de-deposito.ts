import { aCentavos, centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import { textoONulo } from '@/modulos/core/utilidades/edicion';
import type { ReciboPendiente, SolicitudDeDeposito } from '../../servicios/tipos-de-depositos';

/** Lo que el usuario escribe al depositar efectivo. Los montos son texto: el servidor valida y avisa por campo. */
export interface EdicionDeDeposito {
  /** Los recibos pendientes que se marcaron. */
  cobroIds: string[];
  cuentaBancariaId: string | null;
  /** Vacío significa hoy. */
  fecha: string;
  /** De ventas de contado y otros movimientos, sin recibo; vacío es nada. */
  montoSinRecibo: string;
  motivoDeExceso: string;
  /** Vacío significa «lo mismo que suman los recibos y lo sin recibo». */
  montoDepositado: string;
  motivoDeDiferencia: string;
  referencia: string;
  /** Solo al corregir un depósito. */
  motivoDeCorreccion: string;
}

export const edicionInicialDeDeposito = (): EdicionDeDeposito => ({
  cobroIds: [],
  cuentaBancariaId: null,
  fecha: '',
  montoSinRecibo: '',
  motivoDeExceso: '',
  montoDepositado: '',
  motivoDeDiferencia: '',
  referencia: '',
  motivoDeCorreccion: '',
});

/** Lo que suman los recibos marcados, en centavos. */
export function totalMarcado(recibos: readonly ReciboPendiente[], cobroIds: readonly string[]): number {
  return recibos
    .filter(({ cobroId }) => cobroIds.includes(cobroId))
    .reduce((suma, { monto }) => suma + (aCentavos(monto) ?? 0), 0);
}

/** Lo escrito sin recibo, en centavos (vacío es cero); `null` si no es un monto. Puede ser negativo. */
export function sinReciboEnCentavos({ montoSinRecibo }: EdicionDeDeposito): number | null {
  const texto = montoSinRecibo.trim();
  if (texto === '') return 0;
  const centavos = aCentavos(texto.replace(/^-/, ''));
  return centavos !== null && texto.startsWith('-') ? -centavos : centavos;
}

/** Los recibos marcados más lo sin recibo: lo que el depósito saca del dinero guardado. */
export const totalDelDeposito = (edicion: EdicionDeDeposito, marcadoCentavos: number): number =>
  marcadoCentavos + (sinReciboEnCentavos(edicion) ?? 0);

/** Si lo sin recibo pasa de lo que hay hoy: con fecha anterior se puede, explicando por qué se anota hasta ahora. */
export function sobreElTope(edicion: EdicionDeDeposito, topeCentavos: number | null): number {
  const sinRecibo = sinReciboEnCentavos(edicion);
  return sinRecibo === null || topeCentavos === null ? 0 : Math.max(0, sinRecibo - Math.max(0, topeCentavos));
}

/** Lo que se depositó en centavos: lo escrito o, si se dejó vacío, el total de los recibos; `null` si no es un monto. */
export function depositadoEnCentavos(edicion: EdicionDeDeposito, totalCentavos: number): number | null {
  const texto = edicion.montoDepositado.trim();
  return texto === '' ? totalCentavos : aCentavos(texto);
}

/** Depositado menos cobrado, en centavos (negativo es un faltante); `null` si el monto escrito no sirve. */
export function diferenciaDelDeposito(edicion: EdicionDeDeposito, totalCentavos: number): number | null {
  const depositado = depositadoEnCentavos(edicion, totalCentavos);
  return depositado === null ? null : depositado - totalCentavos;
}

/** Lo que falta o sobra escribir, por campo (el servidor repite estas reglas). */
export function erroresDelDeposito(edicion: EdicionDeDeposito, totalCentavos: number): Record<string, string> {
  const errores: Record<string, string> = {};
  if (sinReciboEnCentavos(edicion) === null) errores.montoSinRecibo = 'Escriba el monto con hasta dos decimales.';
  else if (totalCentavos <= 0) errores.cobroIds = 'Marque un recibo o escriba cuánto deposita sin recibo.';
  if (edicion.cuentaBancariaId === null) errores.cuentaBancariaId = 'Elija la cuenta donde se depositó.';
  const diferencia = diferenciaDelDeposito(edicion, totalCentavos);
  if (diferencia === null) errores.montoDepositado = 'Escriba el monto con hasta dos decimales.';
  if (diferencia !== null && diferencia !== 0 && edicion.motivoDeDiferencia.trim() === '') {
    errores.motivoDeDiferencia = 'Explique por qué lo depositado no es el total.';
  }
  return errores;
}

/** La solicitud al servidor; el motivo solo viaja si hay diferencia. */
export function solicitudDeDeposito(edicion: EdicionDeDeposito, totalCentavos: number): SolicitudDeDeposito {
  const diferencia = diferenciaDelDeposito(edicion, totalCentavos);
  const depositado = depositadoEnCentavos(edicion, totalCentavos) ?? totalCentavos;
  const solicitud: SolicitudDeDeposito = {
    cuentaBancariaId: edicion.cuentaBancariaId!,
    cobroIds: edicion.cobroIds,
    montoDepositado: centavosATexto(depositado),
  };
  const sinRecibo = sinReciboEnCentavos(edicion);
  if (sinRecibo) solicitud.montoSinRecibo = centavosATexto(sinRecibo);
  const motivoDeExceso = textoONulo(edicion.motivoDeExceso);
  if (motivoDeExceso) solicitud.motivoDeExceso = motivoDeExceso;
  if (edicion.fecha) solicitud.fecha = edicion.fecha;
  const referencia = textoONulo(edicion.referencia);
  if (referencia) solicitud.referencia = referencia;
  const motivo = textoONulo(edicion.motivoDeDiferencia);
  if (diferencia !== 0 && motivo) solicitud.motivoDeDiferencia = motivo;
  return solicitud;
}

/** Marca el recibo si no estaba marcado y lo quita si lo estaba. */
export function alternarRecibo(cobroIds: readonly string[], cobroId: string): string[] {
  return cobroIds.includes(cobroId) ? cobroIds.filter((id) => id !== cobroId) : [...cobroIds, cobroId];
}

/** Marca todos los recibos; si ya estaban todos marcados, los quita. */
export function marcarOQuitarTodos(cobroIds: readonly string[], recibos: readonly ReciboPendiente[]): string[] {
  return cobroIds.length === recibos.length ? [] : recibos.map(({ cobroId }) => cobroId);
}
