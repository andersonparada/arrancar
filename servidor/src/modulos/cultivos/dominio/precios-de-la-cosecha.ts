import type { RenglonDeCierre } from './liquidacion-del-cierre.js';

/** Un renglón de cosecha con la fecha de su cosecha. */
export type RenglonConFecha = RenglonDeCierre & { fecha: string };

/**
 * El precio que las cosechas copiaron de un artículo, resumido: es la base del reparto por valor relativo (NIIF para las
 * Pymes 13.10) y es de cada renglón, no del artículo. Los precios van en millonésimas de quetzal por unidad base.
 */
export interface PrecioDeLaCosecha {
  articuloId: string;
  articuloNombre: string;
  cantidadEnDiezmilesimas: number;
  /** La suma de cantidad × precio copiado de sus renglones: lo que pesa en el reparto. */
  valorEnCentavos: number;
  cosechas: number;
  /** La fecha de la cosecha más reciente. */
  ultimaFecha: string;
  /** El valor entre la cantidad. */
  promedioEnMillonesimas: number;
  /** Solo si los precios de sus renglones difieren: el menor, el mayor y los de la cosecha más reciente. */
  rango: null | {
    minimoEnMillonesimas: number;
    maximoEnMillonesimas: number;
    ultimoEnMillonesimas: number;
  };
}

/** Valor (centavos) entre cantidad (diezmilésimas) en millonésimas de quetzal, con la mitad hacia arriba. */
export function precioEnMillonesimasDe(valorEnCentavos: number, cantidadEnDiezmilesimas: number): number {
  if (cantidadEnDiezmilesimas <= 0) return 0;
  const cantidad = BigInt(cantidadEnDiezmilesimas);
  return Number((BigInt(valorEnCentavos) * 100_000_000n + cantidad / 2n) / cantidad);
}

const conPrecioCopiado = (renglon: RenglonConFecha): boolean =>
  renglon.valorDeReferenciaCentavos !== null && renglon.cantidadEnDiezmilesimas > 0;

/** El rango solo existe si los precios de los renglones difieren; trae la cosecha más reciente. */
function rangoDe(renglones: readonly RenglonConFecha[]): PrecioDeLaCosecha['rango'] {
  const precioDe = (r: RenglonConFecha) =>
    precioEnMillonesimasDe(r.valorDeReferenciaCentavos ?? 0, r.cantidadEnDiezmilesimas);
  const precios = renglones.map(precioDe);
  const minimoEnMillonesimas = Math.min(...precios);
  const maximoEnMillonesimas = Math.max(...precios);
  if (minimoEnMillonesimas === maximoEnMillonesimas) return null;
  const ultimo = renglones.reduce((mas, r) => (r.fecha >= mas.fecha ? r : mas));
  return {
    minimoEnMillonesimas,
    maximoEnMillonesimas,
    ultimoEnMillonesimas: precioDe(ultimo),
  };
}

function resumirArticulo(renglones: readonly RenglonConFecha[]): PrecioDeLaCosecha {
  const cantidad = renglones.reduce((total, r) => total + r.cantidadEnDiezmilesimas, 0);
  const valor = renglones.reduce((total, r) => total + (r.valorDeReferenciaCentavos ?? 0), 0);
  const [primero] = renglones;
  return {
    articuloId: primero?.articuloId ?? '',
    articuloNombre: primero?.articuloNombre ?? '',
    cantidadEnDiezmilesimas: cantidad,
    valorEnCentavos: valor,
    cosechas: new Set(renglones.map((r) => r.cosechaId)).size,
    ultimaFecha: renglones.reduce((mas, r) => (r.fecha > mas ? r.fecha : mas), ''),
    promedioEnMillonesimas: precioEnMillonesimasDe(valor, cantidad),
    rango: rangoDe(renglones),
  };
}

/**
 * Los precios copiados por las cosechas, uno por artículo, de los renglones del conjunto (principales y coproductos) que
 * traen precio. Los renglones sin precio copiado no cuentan: esos los valúa el precio anotado o el del catálogo.
 */
export function preciosDeLaCosecha(conjunto: readonly RenglonConFecha[]): PrecioDeLaCosecha[] {
  const porArticulo = new Map<string, RenglonConFecha[]>();
  for (const renglon of conjunto.filter(conPrecioCopiado))
    porArticulo.set(renglon.articuloId, [...(porArticulo.get(renglon.articuloId) ?? []), renglon]);
  return [...porArticulo.values()].map(resumirArticulo);
}
