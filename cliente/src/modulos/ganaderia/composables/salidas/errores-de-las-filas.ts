/** Lo que falta o sobra en cada renglón de animales de una compra. Sin Vue. */
import type { FilaDeAnimalComprado } from './edicion-de-compra';

/** Los aretes escritos que aparecen más de una vez en la compra. */
export function aretesRepetidos(filas: readonly FilaDeAnimalComprado[]): string[] {
  const vistos = new Set<string>();
  const repetidos = new Set<string>();
  for (const fila of filas) {
    const arete = fila.arete.trim();
    if (!arete) continue;
    if (vistos.has(arete)) repetidos.add(arete);
    vistos.add(arete);
  }
  return [...repetidos];
}

function errorDelArete(fila: FilaDeAnimalComprado, repetidos: string[], conNombre: boolean): string | null {
  const arete = fila.arete.trim();
  if (conNombre && !arete && !fila.nombre.trim()) return 'Escriba el arete o el nombre.';
  if (arete.length > 20) return 'Un arete lleva hasta 20 letras.';
  return repetidos.includes(arete) ? `El arete ${arete} está repetido en la compra.` : null;
}

/**
 * Un error por casilla, con el mismo nombre de campo que usa el servidor (`animales.<renglón>.arete`); `animales` solo
 * cuando no hay ningún renglón.
 */
export function erroresDeLasFilas(filas: readonly FilaDeAnimalComprado[], conNombre: boolean): Record<string, string> {
  if (!filas.length) return { animales: 'Agregue al menos un animal.' };
  const repetidos = aretesRepetidos(filas);
  const errores: Record<string, string> = {};
  filas.forEach((fila, renglon) => {
    const arete = errorDelArete(fila, repetidos, conNombre);
    if (arete) errores[`animales.${renglon}.arete`] = arete;
    if (fila.categoria === null) errores[`animales.${renglon}.categoria`] = 'Elija qué es este animal.';
  });
  return errores;
}

/** Los mismos errores sin los de los renglones: al quitar uno, los demás cambian de número. */
export const sinErroresDeFilas = (errores: Record<string, string>): Record<string, string> =>
  Object.fromEntries(Object.entries(errores).filter(([campo]) => !campo.startsWith('animales.')));
