import { deCentavos } from '../../core/compartido/dominio/centavos.js';
import type { ClaseDeDocumento } from './documento-por-cobrar.js';

/** Aviso (no bloquea: el documento ya existe en la SAT) si el cliente pasa su límite de crédito. */
export function avisoDeLimite(saldoCentavos: number, limiteCentavos: number | null): string[] {
  if (limiteCentavos === null || saldoCentavos <= limiteCentavos) return [];
  return [
    `El cliente debe Q${deCentavos(saldoCentavos)} y pasa su límite de crédito de Q${deCentavos(limiteCentavos)}.`,
  ];
}

/** Aviso (no bloquea, la deuda ya existe) de un cliente que, tras ingresar lo suyo, pasa su límite. */
export function avisoDeLimiteTrasIngresar(cliente: string, saldoCentavos: number, limiteCentavos: number | null) {
  if (limiteCentavos === null || saldoCentavos <= limiteCentavos) return [];
  return [
    `${cliente} debe Q${deCentavos(saldoCentavos)} y pasa su límite de crédito de Q${deCentavos(limiteCentavos)}.`,
  ];
}

/** Lo cobrado de una factura ingresada que se anuló no se pierde: es del cliente. */
export function avisoDeDineroLiberado(centavos: number, cliente: string): string {
  return `Quedaron Q${deCentavos(centavos)} a favor de ${cliente}: aplíquelos a otra factura o devuélvalos.`;
}

/** Alerta de una nota que entró con la cartera apagada (§24.8-A): su efecto queda sin atender hasta encenderla. */
export function alertaDeNotaConCarteraApagada(clase: ClaseDeDocumento): string {
  return clase === 'abono'
    ? 'Hay saldo a favor: encienda la cartera para devolverlo o aplicarlo.'
    : 'La nota de débito sube lo que el cliente debe: encienda la cartera para cobrarla.';
}

/** Aviso (no bloquea) de lo que le sobró a una nota al aplicarse sola: queda libre como saldo a favor del cliente. */
export function avisoDeSaldoLibre(etiquetaDelAbono: string, libreCentavos: number): string[] {
  if (libreCentavos <= 0) return [];
  return [`La nota ${etiquetaDelAbono} dejó Q${deCentavos(libreCentavos)} de saldo a favor del cliente.`];
}

/** Una nota sobre una factura del sistema anterior que no está cargada como saldo inicial queda sin aplicar. */
export const AVISO_DE_FACTURA_ANTERIOR_NO_CARGADA =
  'La factura del sistema anterior que corrige la nota no está cargada como saldo inicial: la nota queda sin aplicar.';

/** El aviso de `avisoDeLimite`: la venta con factura ya revisó el límite antes, y de contado no queda debiendo. */
export const esAvisoDeLimite = (aviso: string): boolean =>
  aviso.startsWith('El cliente debe Q') && aviso.includes('límite de crédito');
