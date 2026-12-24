import { createHash } from 'node:crypto';

/** La huella de lo enviado sin la clave: con la misma clave, otro contenido no se da por guardado. */
export const resumenDe = (contenido: object): string =>
  createHash('sha256').update(JSON.stringify(contenido)).digest('hex');
