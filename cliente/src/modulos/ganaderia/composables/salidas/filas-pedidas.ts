import type { ClaseDeAnimal } from './clase-de-animal';
import { conFilasAgregadas, type EdicionDeCompra, type FilaDeAnimalComprado } from './edicion-de-compra';

/** Una fila en la que todavía no se escribió nada: ni arete, ni nombre, ni qué es. */
const estaVacia = ({ arete, nombre, categoria }: FilaDeAnimalComprado): boolean =>
  !arete.trim() && !nombre.trim() && categoria === null;

/**
 * «Agregar varios»: las filas vacías que ya hay cuentan entre las pedidas (pedir 3 con la fila inicial deja 3, no 4).
 */
export function conFilasPedidas(edicion: EdicionDeCompra, cantidad: number, clase: ClaseDeAnimal | null) {
  let faltan = Math.max(0, Math.floor(cantidad));
  const animales = edicion.animales.map((fila) => {
    if (!faltan || !estaVacia(fila)) return fila;
    faltan -= 1;
    return { ...fila, ...clase };
  });
  return conFilasAgregadas({ ...edicion, animales }, faltan, clase);
}
