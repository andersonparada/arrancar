import { PrecioParaRepartirFaltante } from './errores-de-cierres.js';
import type { RenglonDeCierre } from './liquidacion-del-cierre.js';

/** Precios por unidad base en millonésimas de quetzal, por artículo, para los artículos a los que el corte no copió precio. */
export interface PreciosParaRepartir {
  /** El precio en finca que anotó quien cierra. */
  anotados: ReadonlyMap<string, number>;
  /** El precio vigente del catálogo de productos del cultivo a la fecha del cierre. */
  catalogo: ReadonlyMap<string, number>;
}

export interface PrecioUsado {
  articuloId: string;
  articuloNombre: string;
  origen: 'anotado' | 'catalogo';
  precioEnMillonesimas: number;
}

/** cantidad (diezmilésimas) × precio (millonésimas) en centavos, con enteros y la mitad hacia arriba. */
function valorEnCentavos(cantidadEnDiezmilesimas: number, precioEnMillonesimas: number): number {
  const bruto = BigInt(cantidadEnDiezmilesimas) * BigInt(precioEnMillonesimas);
  return Number((bruto + 50_000_000n) / 100_000_000n);
}

/**
 * Con varios artículos, el que no trae precio en algún corte lo toma del precio en finca anotado o del catálogo; sin
 * ninguno de los dos se rechaza el cierre (NIIF para las Pymes 13.10).
 * @throws PrecioParaRepartirFaltante si no hay de dónde sacar el precio.
 */
export function conPreciosCompletos(
  conjunto: readonly RenglonDeCierre[],
  precios: PreciosParaRepartir,
): { renglones: RenglonDeCierre[]; usados: PrecioUsado[] } {
  const usados = new Map<string, PrecioUsado>();
  const renglones = conjunto.map((renglon) => {
    if (renglon.valorDeReferenciaCentavos !== null) return renglon;
    const { articuloId, articuloNombre } = renglon;
    const anotado = precios.anotados.get(articuloId);
    const precioEnMillonesimas = anotado ?? precios.catalogo.get(articuloId);
    if (precioEnMillonesimas === undefined)
      throw new PrecioParaRepartirFaltante({ articuloId, nombre: articuloNombre });
    const origen = anotado === undefined ? 'catalogo' : 'anotado';
    usados.set(articuloId, { articuloId, articuloNombre, origen, precioEnMillonesimas });
    const valorDeReferenciaCentavos = valorEnCentavos(renglon.cantidadEnDiezmilesimas, precioEnMillonesimas);
    return { ...renglon, valorDeReferenciaCentavos };
  });
  return { renglones, usados: [...usados.values()] };
}
