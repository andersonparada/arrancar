import { createHash } from 'node:crypto';

const MEBIBYTE = 1024 * 1024;
/** Lo que admite S3: hasta 10,000 partes, y todas salvo la última de 5 MiB o más. */
const PARTES_COMO_MAXIMO = 10_000;

export const PARTE_POR_OMISION = 16 * MEBIBYTE;

export const tamanoDeParte = (bytes: number, minimo = PARTE_POR_OMISION): number =>
  Math.max(minimo, Math.ceil(bytes / PARTES_COMO_MAXIMO));

export const md5 = (datos: Buffer): string => createHash('md5').update(datos).digest('hex');

/** La etiqueta que S3 da a un objeto subido por partes: el MD5 de los MD5 y cuántas son. */
export function etiquetaDePartes(etiquetas: string[]): string {
  return `${md5(Buffer.from(etiquetas.join(''), 'hex'))}-${etiquetas.length}`;
}
