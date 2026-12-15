import { textoONulo } from '@/modulos/core/utilidades/edicion';

/** El número escrito con punto decimal (el teclado del celular puede dar coma); vacío es `null`. */
export const decimalONulo = (texto: string | null | undefined): string | null =>
  textoONulo(texto)?.replace(',', '.') ?? null;

/** ¿Es el mismo número? Vacío y vacío son iguales; «4000» y «4000.00» también. */
export function mismoNumero(a: string | null | undefined, b: string | null | undefined): boolean {
  const x = decimalONulo(a);
  const y = decimalONulo(b);
  if (x === null || y === null) return x === y;
  return Number(x) === Number(y);
}
