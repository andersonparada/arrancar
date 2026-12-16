import type { ProductoParaRepartir } from '../../../dominio/reparto-conjunto.js';
import { valorNetoEnCentavos } from '../../../dominio/reparto-conjunto.js';
import type { ValorCosechado } from '../../puertos/cosechas.js';

/** Cantidad por precio de referencia copiado, en centavos; sin precio no hay valor. */
function valorDeReferencia(producto: ProductoParaRepartir): number {
  if (producto.precioMicro === null) return 0;
  return Number(valorNetoEnCentavos({ ...producto, precioMicro: producto.precioMicro, costosDeVentaCentesimas: 0 }));
}

/**
 * Los subproductos dejan de ser de poca importancia (NIIF Pymes 13.10) cuando su valor pasa del umbral del valor
 * acumulado de lo cosechado en el ciclo: lo ya registrado más esta cosecha (cantidad por precio copiado de cada renglón).
 */
export function subproductoEsImportante(entrada: {
  productos: readonly ProductoParaRepartir[];
  acumulado: ValorCosechado;
  umbralPorCiento: number;
}): boolean {
  const { productos, acumulado, umbralPorCiento } = entrada;
  const deEsta = productos.reduce((suma, producto) => suma + valorDeReferencia(producto), 0);
  const subsDeEsta = productos
    .filter((producto) => producto.papel === 'subproducto')
    .reduce((suma, producto) => suma + valorDeReferencia(producto), 0);
  const total = acumulado.totalCentavos + deEsta;
  const subproductos = acumulado.subproductosCentavos + subsDeEsta;
  return subproductos > 0 && subproductos * 10_000 > Math.round(umbralPorCiento * 100) * total;
}
