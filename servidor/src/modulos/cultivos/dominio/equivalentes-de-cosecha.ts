import { PrecioDeReferenciaFaltante } from './errores-de-cosechas.js';
import type { ProductoParaRepartir } from './reparto-conjunto.js';

/** El principal de una cosecha y de qué papel son sus renglones: lo que decide el costeo (NIIF Pymes 13.10). */
export interface ClasesDeRenglones {
  principales: number;
  coproductos: number;
  subproductos: number;
}

export function clasesDeRenglones(productos: readonly ProductoParaRepartir[]): ClasesDeRenglones {
  const cuantos = (papel: string) => productos.filter((producto) => producto.papel === papel).length;
  return {
    principales: cuantos('principal'),
    coproductos: cuantos('coproducto'),
    subproductos: cuantos('subproducto'),
  };
}

/**
 * Lo que vale la cosecha en unidades del principal (§3.6, punto 3, y la respuesta del 2026-12-14): cada unidad del
 * principal cuenta uno, y cada unidad de un coproducto cuenta su precio de referencia entre el del principal. Con eso un
 * coproducto sale del ciclo con el mismo costo si llega con el principal o después, y el subproducto no cuenta.
 * Las cantidades van en diezmilésimas y los precios en millonésimas; el redondeo es de mitad hacia arriba.
 * @throws PrecioDeReferenciaFaltante si hay un coproducto y falta su precio o el del principal.
 */
export function equivalentesDelPrincipal(
  productos: readonly ProductoParaRepartir[],
  precioDelPrincipalMicro: bigint | null,
): bigint {
  return productos.reduce((suma, producto) => {
    if (producto.papel === 'principal') return suma + producto.cantidad;
    if (producto.papel === 'subproducto') return suma;
    if (producto.precioMicro === null || precioDelPrincipalMicro === null || precioDelPrincipalMicro <= 0n)
      throw new PrecioDeReferenciaFaltante(
        'Para cosechar un coproducto hace falta el precio de referencia de él y del producto principal del cultivo.',
      );
    return (
      suma + (producto.cantidad * producto.precioMicro * 2n + precioDelPrincipalMicro) / (precioDelPrincipalMicro * 2n)
    );
  }, 0n);
}
