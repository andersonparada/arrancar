import { deCentavos } from '../../../core/compartido/dominio/centavos.js';

/** Una fila cuyas columnas de dinero (en centavos) viajan como texto con dos decimales. */
export type ConDineroEnTexto<Fila, Claves extends keyof Fila> = {
  [Clave in keyof Fila]: Clave extends Claves ? string : Fila[Clave];
};

/** Pasa las columnas de dinero indicadas de centavos a texto; las demás quedan igual. */
export function dineroEnTexto<Fila extends object, Clave extends keyof Fila>(
  fila: Fila,
  claves: readonly Clave[],
): ConDineroEnTexto<Fila, Clave> {
  const resultado = { ...fila } as Record<string, unknown>;
  for (const clave of claves) resultado[clave as string] = deCentavos(fila[clave] as number);
  return resultado as ConDineroEnTexto<Fila, Clave>;
}

/** Excel recibe el dinero como número; los centavos son enteros, así que no hay error de suma. */
export const quetzales = (centavos: number): number => centavos / 100;

/** La suma de las columnas indicadas de las filas (centavos o cantidades enteras). */
export function sumarColumnas<Fila extends Record<Clave, number>, Clave extends string>(
  filas: readonly Fila[],
  claves: readonly Clave[],
): Record<Clave, number> {
  const total = {} as Record<Clave, number>;
  for (const clave of claves) total[clave] = filas.reduce<number>((suma, fila) => suma + fila[clave], 0);
  return total;
}
