/**
 * La cantidad que se mueve de un activo agrupado (traslado o baja). Es una parte cuando va de 1 a la del activo
 * menos una; si es toda la del activo no se manda y el servidor no divide.
 */

/** El número entero positivo escrito, o `null` si el texto no lo es. */
export function cantidadEscrita(texto: string | number): number | null {
  const limpio = String(texto).trim();
  if (!/^\d{1,6}$/.test(limpio)) return null;
  const numero = Number(limpio);
  return numero >= 1 ? numero : null;
}

/** Lo que falla de la cantidad, con cómo corregirlo; `undefined` si está bien. Un activo de una pieza no pide cantidad. */
export function errorDeCantidad(texto: string | number, total: number): string | undefined {
  if (total <= 1) return undefined;
  const cantidad = cantidadEscrita(texto);
  if (cantidad === null) return `Escriba cuántas piezas, un número entero de 1 a ${total}.`;
  if (cantidad > total) return `El activo tiene ${total} piezas: escriba ${total} o menos.`;
  return undefined;
}

/** La cantidad que se manda: solo si es una parte del grupo; si es todo (o no aplica), `undefined`. */
export function cantidadParcial(texto: string | number, total: number): number | undefined {
  if (total <= 1) return undefined;
  const cantidad = cantidadEscrita(texto);
  return cantidad !== null && cantidad < total ? cantidad : undefined;
}

/** «3 de las 10 piezas», o «las 10 piezas» si es todo. */
export function textoDeCantidad(texto: string | number, total: number): string {
  const parcial = cantidadParcial(texto, total);
  return parcial === undefined ? `las ${total} piezas` : `${parcial} de las ${total} piezas`;
}
