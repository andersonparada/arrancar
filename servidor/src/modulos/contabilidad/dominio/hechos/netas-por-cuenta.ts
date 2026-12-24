import type { LineaPlanificada } from './plan-de-hecho.js';

const cuentaDe = ({ rol, llave, cuentaBancariaId }: LineaPlanificada): string =>
  `${rol}|${llave ?? ''}|${cuentaBancariaId ?? ''}`;

/** Una línea por cuenta con lo que queda de sumar su Debe y su Haber; las que quedan en cero no salen. */
export function netasPorCuenta(lineas: readonly LineaPlanificada[]): LineaPlanificada[] {
  const porCuenta = new Map<string, { linea: LineaPlanificada; neto: number }>();
  for (const linea of lineas) {
    const previo = porCuenta.get(cuentaDe(linea));
    const neto = (previo?.neto ?? 0) + linea.debe - linea.haber;
    porCuenta.set(cuentaDe(linea), { linea: previo?.linea ?? linea, neto });
  }
  return [...porCuenta.values()]
    .filter(({ neto }) => neto !== 0)
    .map(({ linea, neto }) => ({ ...linea, debe: Math.max(neto, 0), haber: Math.max(-neto, 0) }));
}
