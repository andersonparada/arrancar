import { createHash } from 'node:crypto';

/** Forma de toda columna de huella: `v1:` y el sha-256 en hexadecimal. Es el mismo check que usa la base. */
export const FORMA_DE_HUELLA = /^v[0-9]+:[0-9a-f]{64}$/;

function entradasOrdenadas(objeto: Record<string, unknown>): [string, unknown][] {
  return Object.entries(objeto)
    .filter(([, valor]) => valor !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
}

/**
 * JSON canónico RFC 8785 (JCS) de un valor sin listas ni fechas: objetos con las llaves ordenadas por unidades UTF-16,
 * sin espacios, y números y textos como los escribe `JSON.stringify` (ECMAScript), que es lo que pide la RFC.
 */
export function jsonCanonico(valor: unknown): string {
  if (valor === null || typeof valor !== 'object') return JSON.stringify(valor);
  if (Array.isArray(valor)) return `[${valor.map(jsonCanonico).join(',')}]`;
  const partes = entradasOrdenadas(valor as Record<string, unknown>).map(
    ([llave, contenido]) => `${JSON.stringify(llave)}:${jsonCanonico(contenido)}`,
  );
  return `{${partes.join(',')}}`;
}

/**
 * La huella de un formato resuelto (`docs/modulos/diseno-impresion-de-cheques.md` §13.2): `v1:` y el sha-256 de su JSON
 * canónico. Se calcula solo en el servidor, sobre la salida del parse de Zod. El prefijo deja cambiar el algoritmo.
 */
export function huellaDelFormato(formato: unknown): string {
  return `v1:${createHash('sha256').update(jsonCanonico(formato), 'utf8').digest('hex')}`;
}
