import { TipoDeCambio } from '../../core/compartido/dominio/tipo-de-cambio.js';
import { aMoneda, aQuetzales, MONEDA_DE_LIBROS } from './conversion-de-moneda.js';
import { MontoSinEquivalenteEnElPago, PagoEntreMonedasExtranjeras } from './errores-de-pagos-en-moneda.js';
import { repartirPorMayorResiduo } from './reparto-de-montos.js';

/** Lo que `pagos` guarda de la moneda de un pago (diseño de Multimoneda §6.5 y §7.4 punto 5). */
export interface ConversionDelPago {
  /** La de la cuenta de la que sale el dinero; en la cuenta de apertura, la de los cargos. */
  moneda: string;
  monedaDeLosCargos: string;
  /** Quetzales por unidad de la moneda extranjera que interviene (`"1"` si ambas son quetzales). */
  tipoDeCambio: string;
  /** La referencia del Banguat de la fecha, para mostrar lo acordado contra lo oficial; nula en quetzales. */
  tipoDeReferencia: string | null;
  montoEnQuetzalesCentavos: number;
}

/** Lo que una línea del pago paga en la moneda del pago y lo que liquida en quetzales. */
export interface LineaConvertida {
  montoPagadoCentavos: number;
  montoEnQuetzalesCentavos: number;
}

/** La moneda de un pago ya resuelta: su conversión y la de cada línea. */
export interface MonedaDelPago extends ConversionDelPago {
  lineas: LineaConvertida[];
  /** Lo que sale de la cuenta, en su moneda (lo que Bancos registra). */
  montoPagadoCentavos: number;
}

export interface EntradaDeConversion {
  monedaDeLosCargos: string;
  monedaDeLaCuenta: string;
  /** El tipo del pago: la referencia de la fecha, o el acordado si se cruza. Se ignora si ambas son quetzales. */
  tipoDeCambio: string;
  tipoDeReferencia: string | null;
  /** El monto de cada línea, en la moneda de los cargos. */
  montosCentavos: readonly number[];
  /** Con la misma moneda extranjera: el equivalente que Bancos fijó para el movimiento (por omisión, se calcula). */
  equivalenteDeBancosCentavos?: number;
}

/** Lo que `pagos` guarda de la moneda, sin el detalle de las líneas. */
export const conversionDe = ({
  moneda,
  monedaDeLosCargos,
  tipoDeCambio,
  tipoDeReferencia,
  montoEnQuetzalesCentavos,
}: MonedaDelPago): ConversionDelPago => ({
  moneda,
  monedaDeLosCargos,
  tipoDeCambio,
  tipoDeReferencia,
  montoEnQuetzalesCentavos,
});

const suma = (montos: readonly number[]): number => montos.reduce((total, monto) => total + monto, 0);

function totalesDe(lineas: readonly LineaConvertida[]) {
  return {
    montoPagadoCentavos: suma(lineas.map(({ montoPagadoCentavos }) => montoPagadoCentavos)),
    montoEnQuetzalesCentavos: suma(lineas.map(({ montoEnQuetzalesCentavos }) => montoEnQuetzalesCentavos)),
  };
}

/** Cada línea paga y liquida algo: una que se redondea a cero violaría la restricción de la tabla y no tiene sentido. */
function exigirLineasConEquivalente(lineas: readonly LineaConvertida[]): void {
  const indice = lineas.findIndex((linea) => linea.montoPagadoCentavos <= 0 || linea.montoEnQuetzalesCentavos <= 0);
  if (indice >= 0) throw new MontoSinEquivalenteEnElPago(indice);
}

function armar(entrada: EntradaDeConversion, lineas: LineaConvertida[], tipoDeCambio: string): MonedaDelPago {
  exigirLineasConEquivalente(lineas);
  return {
    moneda: entrada.monedaDeLaCuenta,
    monedaDeLosCargos: entrada.monedaDeLosCargos,
    tipoDeCambio,
    tipoDeReferencia: entrada.tipoDeReferencia,
    lineas,
    ...totalesDe(lineas),
  };
}

/** Cada línea paga lo mismo que debe y su equivalente es el reparto del equivalente total (el de Bancos, o el del tipo). */
function mismaMonedaExtranjera(entrada: EntradaDeConversion): MonedaDelPago {
  const { montosCentavos, tipoDeCambio, monedaDeLosCargos } = entrada;
  const total =
    entrada.equivalenteDeBancosCentavos ??
    aQuetzales(suma(montosCentavos), { moneda: monedaDeLosCargos, tipoDeCambio });
  const equivalentes = repartirPorMayorResiduo(montosCentavos, total);
  const lineas = montosCentavos.map((monto, i) => ({
    montoPagadoCentavos: monto,
    montoEnQuetzalesCentavos: equivalentes[i]!,
  }));
  return armar(entrada, lineas, tipoDeCambio);
}

/** Deuda extranjera, cuenta en quetzales: cada línea paga sus quetzales al tipo acordado. */
function deudaExtranjeraCuentaEnQuetzales(entrada: EntradaDeConversion): MonedaDelPago {
  const conversion = { moneda: entrada.monedaDeLosCargos, tipoDeCambio: entrada.tipoDeCambio };
  const lineas = entrada.montosCentavos.map((monto) => {
    const quetzales = aQuetzales(monto, conversion);
    return { montoPagadoCentavos: quetzales, montoEnQuetzalesCentavos: quetzales };
  });
  return armar(entrada, lineas, entrada.tipoDeCambio);
}

/** Deuda en quetzales, cuenta extranjera: cada línea liquida sus quetzales y sale de la cuenta lo que valen al tipo acordado. */
function deudaEnQuetzalesCuentaExtranjera(entrada: EntradaDeConversion): MonedaDelPago {
  const conversion = { moneda: entrada.monedaDeLaCuenta, tipoDeCambio: entrada.tipoDeCambio };
  const lineas = entrada.montosCentavos.map((monto) => ({
    montoPagadoCentavos: aMoneda(monto, conversion),
    montoEnQuetzalesCentavos: monto,
  }));
  return armar(entrada, lineas, entrada.tipoDeCambio);
}

/**
 * La moneda de un pago según la de sus cargos y la de su cuenta (diseño §7.4 punto 5): misma moneda, o cruzado en uno de
 * los dos sentidos con quetzales. Entre dos monedas extranjeras distintas no hay conversión.
 * @throws PagoEntreMonedasExtranjeras, MontoSinEquivalenteEnElPago
 */
export function convertirPago(entrada: EntradaDeConversion): MonedaDelPago {
  const { monedaDeLosCargos: cargos, monedaDeLaCuenta: cuenta } = entrada;
  if (cargos === MONEDA_DE_LIBROS && cuenta === MONEDA_DE_LIBROS) return enQuetzales(entrada.montosCentavos);
  if (cargos === cuenta) return mismaMonedaExtranjera(entrada);
  if (cuenta === MONEDA_DE_LIBROS) return deudaExtranjeraCuentaEnQuetzales(entrada);
  if (cargos === MONEDA_DE_LIBROS) return deudaEnQuetzalesCuentaExtranjera(entrada);
  throw new PagoEntreMonedasExtranjeras(cargos, cuenta);
}

/** Un pago en quetzales: tipo uno y cada línea paga y liquida lo mismo. */
export function enQuetzales(montosCentavos: readonly number[]): MonedaDelPago {
  const lineas = montosCentavos.map((monto) => ({ montoPagadoCentavos: monto, montoEnQuetzalesCentavos: monto }));
  return {
    moneda: MONEDA_DE_LIBROS,
    monedaDeLosCargos: MONEDA_DE_LIBROS,
    tipoDeCambio: '1',
    tipoDeReferencia: null,
    lineas,
    montoPagadoCentavos: suma(montosCentavos),
    montoEnQuetzalesCentavos: suma(montosCentavos),
  };
}

/** Un cargo de la cuenta de apertura con la moneda y el tipo de su documento. */
export interface CargoDeLaApertura {
  montoCentavos: number;
  moneda: string;
  tipoDeCambio: string;
}

/**
 * Dar por pagado un saldo inicial sin dinero: cada línea se liquida al tipo de su documento (no hay diferencial) y la cuenta
 * del pago es la moneda de los cargos. El tipo del pago es el del primer cargo.
 */
export function enLaApertura(cargos: readonly CargoDeLaApertura[]): MonedaDelPago {
  const moneda = cargos[0]!.moneda;
  const lineas = cargos.map((cargo) => ({
    montoPagadoCentavos: cargo.montoCentavos,
    montoEnQuetzalesCentavos: aQuetzales(cargo.montoCentavos, cargo),
  }));
  const base = {
    moneda,
    monedaDeLosCargos: moneda,
    tipoDeReferencia: null,
    tipoDeCambio: TipoDeCambio.crear(cargos[0]!.tipoDeCambio).valor,
  };
  return { ...base, ...totalesDe(lineas), lineas };
}

/**
 * Las líneas nuevas de un pago que se reaplica: lo que salió de la cuenta y lo liquidado en quetzales no cambian (el
 * movimiento y el equivalente son los mismos), solo se reparten entre los nuevos cargos en proporción a su monto.
 * @throws MontoSinEquivalenteEnElPago si una línea chica se queda en cero.
 */
export function repartirAlReaplicar(
  montosCentavos: readonly number[],
  totales: { montoPagadoCentavos: number; montoEnQuetzalesCentavos: number },
): LineaConvertida[] {
  const pagados = repartirPorMayorResiduo(montosCentavos, totales.montoPagadoCentavos);
  const equivalentes = repartirPorMayorResiduo(montosCentavos, totales.montoEnQuetzalesCentavos);
  const lineas = montosCentavos.map((_, i) => ({
    montoPagadoCentavos: pagados[i]!,
    montoEnQuetzalesCentavos: equivalentes[i]!,
  }));
  exigirLineasConEquivalente(lineas);
  return lineas;
}
