import { PotreroObligatorio } from './errores-de-animales.js';

/**
 * Si la empresa lo pide (`ganaderia.ubicacion.potrero_obligatorio`), el alta y el traslado deben decir en qué potrero
 * queda el ganado. `campo` es el del formulario donde se marca el error.
 * @throws PotreroObligatorio si falta.
 */
export function exigirPotrero(parcelaId: string | null, obligatorio: boolean, campo: string): void {
  if (obligatorio && parcelaId === null)
    throw new PotreroObligatorio('Elija el potrero: la empresa lo pide en cada alta y traslado.', campo);
}
