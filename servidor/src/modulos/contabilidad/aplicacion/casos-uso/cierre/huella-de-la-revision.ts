import { createHash } from 'node:crypto';
import { sinLoSoloAlRevisar, type RevisionDeCierre } from '../../../dominio/cierre/revision-de-cierre.js';

/**
 * sha256 de lo que vio quien revisa: el mes, los hallazgos (sin lo que es solo al revisar) y las cifras. Al cerrar se arma la revisión otra vez dentro
 * del candado; si la huella ya no coincide, algo cambió y se pide revisar de nuevo.
 */
export function huellaDeLaRevision(revision: RevisionDeCierre): string {
  return createHash('sha256')
    .update(JSON.stringify(sinLoSoloAlRevisar(revision)))
    .digest('hex');
}
