import { FechaDeSoporteNoValida } from './errores-de-ajuste.js';

/** Lo que se mira de una línea de ajuste para saber si un faltante tiene soporte. */
export interface LineaConSoporte {
  /** Con signo: negativa es faltante. */
  cantidad: bigint;
  soporteNumero: string | null;
  soporteArchivoId: string | null;
}

/**
 * Un faltante tiene soporte con el número del acta o la denuncia y su archivo. Un sobrante o un error de registro no lo
 * piden: `null`.
 */
export function conSoporteDeLaLinea({ cantidad, soporteNumero, soporteArchivoId }: LineaConSoporte): boolean | null {
  if (cantidad >= 0n) return null;
  return Boolean(soporteNumero && soporteArchivoId);
}

/** @throws FechaDeSoporteNoValida si la fecha es futura o no acompaña a un número. */
export function revisarFechaDeSoporte(soporte: { numero: string | null; fecha: string | null }, hoy: string): void {
  if (soporte.fecha === null) return;
  if (soporte.fecha > hoy) throw new FechaDeSoporteNoValida('La fecha del documento no puede ser futura.');
  if (!soporte.numero) {
    throw new FechaDeSoporteNoValida('Para anotar la fecha, escriba también el número del documento.');
  }
}
