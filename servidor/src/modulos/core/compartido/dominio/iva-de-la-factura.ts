/** El IVA que va dentro de un precio, calculado como en el XML de la factura: exacto por línea y redondeado una vez. */

export const TARIFA_DE_IVA = 12;

/** Los montos exactos van en millonésimas de quetzal. */
const MILLONESIMAS_POR_CENTAVO = 10_000n;

const redondear = (dividendo: bigint, divisor: bigint): bigint => (2n * dividendo + divisor) / (2n * divisor);

/** El IVA de una línea gravada con el impuesto incluido: total menos total ÷ 1.12 a seis decimales. */
export function ivaDeLaLineaEnMillonesimas(totalCentavos: number): bigint {
  const total = BigInt(totalCentavos) * MILLONESIMAS_POR_CENTAVO;
  return total - redondear(total * 100n, BigInt(100 + TARIFA_DE_IVA));
}

export const aCentavosDesdeMillonesimas = (millonesimas: bigint): number =>
  Number(redondear(millonesimas, MILLONESIMAS_POR_CENTAVO));
