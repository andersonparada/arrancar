import { createHash } from 'node:crypto';
import type { NombreDeFuncion } from '../../dominio/funciones-de-empresa.js';

/**
 * Amarra una autorización a lo que autoriza (empresa y funciones que se apagan): SHA-256 en hexadecimal, como pide
 * `autorizaciones_de_caja.hash_de_operacion`. Con las funciones ordenadas, el mismo cambio da siempre la misma huella.
 */
export function huellaDeApagar(empresaId: string, apaga: readonly NombreDeFuncion[]): string {
  const operacion = JSON.stringify({ accion: 'apagar_funcion', empresaId, apaga: [...apaga].sort() });
  return createHash('sha256').update(operacion).digest('hex');
}
