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

export interface MontoVendido<Llave> {
  llave: Llave;
  totalCentavos: number;
  gravado: boolean;
}

export interface VendidoSinIva<Llave> {
  ingresos: { llave: Llave; montoCentavos: number }[];
  ivaCentavos: number;
}

const ivaDe = ({ gravado, totalCentavos }: MontoVendido<unknown>): bigint =>
  gravado ? ivaDeLaLineaEnMillonesimas(totalCentavos) : 0n;

/** Lo vendido sin su IVA por llave; el redondeo se acumula para que todo sume el total exacto. */
export function sinIvaPorLlave<Llave>(montos: readonly MontoVendido<Llave>[]): VendidoSinIva<Llave> {
  const porLlave = new Map<Llave, { total: number; iva: bigint }>();
  for (const monto of montos) {
    const previo = porLlave.get(monto.llave) ?? { total: 0, iva: 0n };
    porLlave.set(monto.llave, { total: previo.total + monto.totalCentavos, iva: previo.iva + ivaDe(monto) });
  }
  let exacto = 0n;
  const ingresos = [...porLlave].map(([llave, { total, iva }]) => {
    const antes = aCentavosDesdeMillonesimas(exacto);
    exacto += iva;
    return { llave, montoCentavos: total - (aCentavosDesdeMillonesimas(exacto) - antes) };
  });
  return { ingresos, ivaCentavos: aCentavosDesdeMillonesimas(exacto) };
}
