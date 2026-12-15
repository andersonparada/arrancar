import type { ParametrosDeCosecha } from '../../puertos/cosechas.js';
import { clasesDeRenglones } from '../../../dominio/equivalentes-de-cosecha.js';
import { CoproductoSinPrincipalRechazado, SubproductoSoloRechazado } from '../../../dominio/errores-de-cosechas.js';
import { valorNetoEnCentavos, type ProductoParaRepartir } from '../../../dominio/reparto-conjunto.js';

interface Contexto {
  productos: ProductoParaRepartir[];
  parametros: ParametrosDeCosecha;
}

/** Valor neto de venta de todos los renglones, en centavos. */
export function valorNetoDe(productos: readonly ProductoParaRepartir[]): number {
  return productos.reduce(
    (suma, producto) => suma + Number(valorNetoEnCentavos({ ...producto, precioMicro: producto.precioMicro ?? 0n })),
    0,
  );
}

/** Un coproducto sin el principal o un subproducto solo se rechazan si la empresa así lo configuró. */
export function exigirLoQueLlegaAparte({ productos, parametros }: Contexto): void {
  const clases = clasesDeRenglones(productos);
  if (clases.principales > 0) return;
  if (clases.coproductos > 0 && parametros.coproductoAparte === 'rechazar') throw new CoproductoSinPrincipalRechazado();
  if (clases.coproductos === 0 && parametros.subproductoAparte === 'rechazar') throw new SubproductoSoloRechazado();
}

/** Con `sin_valor`, el subproducto solo entra a costo cero: su precio se toma como cero al repartir. */
export function sinValorSiCorresponde({ productos, parametros }: Contexto): ProductoParaRepartir[] {
  const clases = clasesDeRenglones(productos);
  const soloSubproductos = clases.principales === 0 && clases.coproductos === 0;
  if (!soloSubproductos || parametros.subproductoAparte !== 'sin_valor') return productos;
  return productos.map((producto) => ({ ...producto, precioMicro: 0n }));
}

/** El costo sale por equivalentes del principal salvo que la cosecha sea solo de subproductos o de coproductos a valor neto. */
export function costeaPorEquivalentes({ productos, parametros }: Contexto): boolean {
  const clases = clasesDeRenglones(productos);
  if (clases.principales > 0) return true;
  return clases.coproductos > 0 && parametros.coproductoAparte !== 'valor_neto';
}
