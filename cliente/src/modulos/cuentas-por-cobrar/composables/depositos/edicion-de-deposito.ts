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
  /** Vacío significa «lo mismo que suman los recibos». */
  montoDepositado: string;
  motivoDeDiferencia: string;
  referencia: string;
}

export const edicionInicialDeDeposito = (): EdicionDeDeposito => ({
  cobroIds: [],
  cuentaBancariaId: null,
  fecha: '',
  montoDepositado: '',
  motivoDeDiferencia: '',
  referencia: '',
});

/** Lo que suman los recibos marcados, en centavos. */
export function totalMarcado(recibos: readonly ReciboPendiente[], cobroIds: readonly string[]): number {
  return recibos
    .filter(({ cobroId }) => cobroIds.includes(cobroId))
    .reduce((suma, { monto }) => suma + (aCentavos(monto) ?? 0), 0);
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
  if (edicion.cobroIds.length === 0) errores.cobroIds = 'Marque al menos un recibo para depositar.';
  if (edicion.cuentaBancariaId === null) errores.cuentaBancariaId = 'Elija la cuenta donde se depositó.';
  const diferencia = diferenciaDelDeposito(edicion, totalCentavos);
  if (diferencia === null) errores.montoDepositado = 'Escriba el monto con hasta dos decimales.';
  if (diferencia !== null && diferencia !== 0 && edicion.motivoDeDiferencia.trim() === '') {
    errores.motivoDeDiferencia = 'Explique por qué lo depositado no es lo cobrado.';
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
