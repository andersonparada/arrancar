import { aCentavos, deCentavos } from '../../core/compartido/dominio/centavos.js';
import { MenuInvalido } from './errores-de-menus.js';

const LARGO_DEL_NOMBRE = 80;
export const MAXIMO_DE_RENGLONES_DE_MENU = 200;

/** Un producto ofrecido en un menú: sin precio del día vale el del producto; sin cupo no tiene límite. */
export interface RenglonDeMenu {
  productoId: string;
  precioDelDia: string | null;
  cupo: number | null;
}

export interface DatosDeMenu {
  fecha: string;
  nombre: string;
  activo: boolean;
  renglones: RenglonDeMenu[];
}

function precioValido(precio: string | null): string | null {
  if (precio === null) return null;
  const centavos = aCentavos(precio);
  if (centavos <= 0) throw new MenuInvalido('El precio del día debe ser mayor que cero.');
  return deCentavos(centavos);
}

function renglonValido({ productoId, precioDelDia, cupo }: RenglonDeMenu): RenglonDeMenu {
  if (cupo !== null && (!Number.isInteger(cupo) || cupo < 0)) {
    throw new MenuInvalido('El cupo es un número entero que no puede ser negativo.');
  }
  return { productoId, precioDelDia: precioValido(precioDelDia), cupo };
}

function renglonesValidos(renglones: readonly RenglonDeMenu[]): RenglonDeMenu[] {
  if (renglones.length === 0) throw new MenuInvalido('Agregue al menos un producto al menú.');
  if (renglones.length > MAXIMO_DE_RENGLONES_DE_MENU) {
    throw new MenuInvalido(`Un menú admite hasta ${MAXIMO_DE_RENGLONES_DE_MENU} productos.`);
  }
  if (new Set(renglones.map((renglon) => renglon.productoId)).size !== renglones.length) {
    throw new MenuInvalido('Un producto no puede repetirse en el menú.');
  }
  return renglones.map(renglonValido);
}

/**
 * El menú revisado y normalizado, listo para guardarse.
 * @throws MenuInvalido si el nombre, los precios, los cupos o los productos no sirven.
 */
export function menuValido({ fecha, nombre, activo, renglones }: DatosDeMenu): DatosDeMenu {
  const limpio = nombre.trim();
  if (!limpio || limpio.length > LARGO_DEL_NOMBRE) {
    throw new MenuInvalido(`Escriba el nombre del menú (hasta ${LARGO_DEL_NOMBRE} caracteres).`);
  }
  return { fecha, nombre: limpio, activo, renglones: renglonesValidos(renglones) };
}

/** Si cambió el precio del día de algún producto (o se puso o quitó): es un cambio de precio (S-09). */
export function cambiaronLosPreciosDelDia(antes: readonly RenglonDeMenu[], despues: readonly RenglonDeMenu[]): boolean {
  const previos = new Map(antes.map((renglon) => [renglon.productoId, renglon.precioDelDia]));
  return despues.some((renglon) => (previos.get(renglon.productoId) ?? null) !== renglon.precioDelDia);
}

/** Cuánto queda del cupo; nulo sin límite. Puede ser negativo: agotar el cupo avisa, no bloquea. */
export const cupoRestante = (cupo: number | null, vendido: number): number | null =>
  cupo === null ? null : cupo - vendido;
