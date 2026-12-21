import { PrecioDeReferenciaFaltante } from './errores-de-cosechas.js';
import type { PapelDeProducto } from './productos-de-cultivo.js';
import { repartirConTope } from './reparto-con-tope.js';

/** Lo de cada renglón de la cosecha que importa para repartir el costo (`diseno-cultivos.md` §3.6, punto 3 y §22.4). */
export interface ProductoParaRepartir {
  papel: PapelDeProducto;
  /** En diezmilésimas de la unidad base. */
  cantidad: bigint;
  /** El precio de referencia copiado, en millonésimas de quetzal por unidad; nulo solo en un principal único. */
  precioMicro: bigint | null;
  /** Costos de venta estimados de un subproducto, en centésimas de por ciento. */
  costosDeVentaCentesimas: number;
}

export interface RepartoConjunto {
  /** El costo de cada renglón, en el orden recibido; su suma es el total repartido. */
  costosCentavos: number[];
  /** Lo que entró por los subproductos y rebajó el costo de los demás. */
  subproductosCentavos: number;
  /** Lo que ni el principal ni los coproductos pudieron absorber sin pasar de su valor neto: se queda en el saldo del ciclo. */
  sinAbsorberCentavos: number;
  /** Algún subproducto entró por menos de su valor neto porque el costo disponible no alcanzó. */
  subproductoRecortado: boolean;
}

/** Una cantidad en diezmilésimas por un precio en millonésimas son 10^-10 de quetzal: a centavos se divide entre 10^8. */
const A_CENTAVOS = 100_000_000n;
const CIEN_POR_CIENTO = 10_000n;

/**
 * El valor de referencia de lo cosechado menos sus costos de venta, en centavos (mitad hacia arriba): cantidad × precio ×
 * (1 − costos de venta). Es lo que vale un subproducto y lo que entra una cosecha de formación (CU-P13 = a).
 */
export function valorNetoEnCentavos(producto: {
  cantidad: bigint;
  precioMicro: bigint;
  costosDeVentaCentesimas: number;
}): bigint {
  const neto = CIEN_POR_CIENTO - BigInt(producto.costosDeVentaCentesimas);
  const divisor = A_CENTAVOS * CIEN_POR_CIENTO;
  return (producto.cantidad * producto.precioMicro * neto * 2n + divisor) / (divisor * 2n);
}

/** Los pesos de los principales y coproductos: su valor de referencia (cantidad × precio). */
function pesosDe(productos: readonly ProductoParaRepartir[]): bigint[] {
  if (productos.length === 1) return [1n];
  if (productos.some((producto) => producto.precioMicro === null)) throw new PrecioDeReferenciaFaltante();
  return productos.map((producto) => producto.cantidad * (producto.precioMicro ?? 0n));
}

/** El valor neto realizable de una entrada (NIIF Pymes 13.19); sin precio de referencia no hay tope. */
function topeDe(producto: ProductoParaRepartir): bigint | null {
  if (producto.precioMicro === null) return null;
  return valorNetoEnCentavos({ ...producto, precioMicro: producto.precioMicro });
}

/** Cada subproducto entra a su valor neto, sin pasar de lo que queda por repartir. */
function costosDeSubproductos(subproductos: readonly ProductoParaRepartir[], total: bigint) {
  let restante = total;
  let recortado = false;
  const costos = subproductos.map((producto) => {
    const costo = valorNetoEnCentavos({ ...producto, precioMicro: producto.precioMicro ?? 0n });
    const tomado = costo < restante ? costo : restante;
    recortado = recortado || tomado < costo;
    restante -= tomado;
    return tomado;
  });
  return { costos, recortado };
}

/**
 * Reparte el costo que salió del ciclo entre los productos de una cosecha: los subproductos entran a su valor neto de
 * venta y **rebajan** el costo; el resto se reparte entre principales y coproductos por su valor relativo (cantidad por
 * precio de referencia copiado al registrar, no el de hoy).
 * @throws PrecioDeReferenciaFaltante si hay varios principales o coproductos y alguno no tiene precio.
 */
export function repartirCostoConjunto(
  productos: readonly ProductoParaRepartir[],
  totalCentavos: number,
): RepartoConjunto {
  const total = BigInt(totalCentavos);
  const posiciones = productos.map((producto, indice) => ({ producto, indice }));
  const subproductos = posiciones.filter(({ producto }) => producto.papel === 'subproducto');
  const principales = posiciones.filter(({ producto }) => producto.papel !== 'subproducto');
  const deSubproductos = costosDeSubproductos(
    subproductos.map(({ producto }) => producto),
    total,
  );
  const sumaDeSubproductos = deSubproductos.costos.reduce((suma, costo) => suma + costo, 0n);
  const demas = principales.map(({ producto }) => producto);
  const deLosDemas = repartirConTope(total - sumaDeSubproductos, { pesos: pesosDe(demas), topes: demas.map(topeDe) });
  const costos = new Array<number>(productos.length).fill(0);
  subproductos.forEach(({ indice }, i) => (costos[indice] = Number(deSubproductos.costos[i])));
  principales.forEach(({ indice }, i) => (costos[indice] = Number(deLosDemas.costos[i])));
  return {
    costosCentavos: costos,
    sinAbsorberCentavos: Number(deLosDemas.sinAbsorber),
    subproductosCentavos: Number(sumaDeSubproductos),
    subproductoRecortado: deSubproductos.recortado,
  };
}
