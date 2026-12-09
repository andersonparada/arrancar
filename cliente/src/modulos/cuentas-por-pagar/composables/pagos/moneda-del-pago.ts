import { aMoneda, aQuetzales, centavosATexto, tipoEscalado } from '@/modulos/core/utilidades/conversion-de-montos';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { MONEDA_BASE } from '@/modulos/core/utilidades/opciones-de-moneda';
import type { CargoParaPagar, CuentaParaPagar, ParaPagar } from '../../servicios/tipos-de-pagos';

/**
 * Cómo se cruzan la moneda de la deuda y la de la cuenta (diseño de Multimoneda §7.4 punto 5): iguales (el tipo lo fija
 * Bancos), deuda extranjera contra cuenta en quetzales o deuda en quetzales contra cuenta extranjera (el tipo se acuerda).
 * El servidor decide siempre; esto solo ordena la pantalla.
 */
export type CasoDeMoneda = 'misma' | 'deuda_extranjera' | 'cuenta_extranjera';

/** La moneda de la contraseña: la de sus cargos (una sola); quetzales si no se encuentra ninguno. */
export function monedaDeLaContrasena(datos: ParaPagar, contrasenaId: string): string {
  const cargo = [...datos.cargos, ...datos.noAutorizados].find((otro) => otro.contrasenaId === contrasenaId);
  return cargo?.moneda ?? MONEDA_BASE;
}

/** La moneda de los cargos dados; `null` si no hay ninguno (aún no se eligió qué pagar). */
export const monedaDeLosCargos = (cargos: readonly Pick<CargoParaPagar, 'moneda'>[]): string | null =>
  cargos[0]?.moneda ?? null;

/**
 * Una cuenta sirve para pagar una deuda si es de su misma moneda o si una de las dos es el quetzal (entre dos monedas
 * extranjeras distintas no se cruza). Sin moneda de deuda todavía, sirven todas.
 */
export function cuentaSirveParaLaDeuda(monedaDeLaDeuda: string | null, monedaDeLaCuenta: string): boolean {
  if (!monedaDeLaDeuda) return true;
  return monedaDeLaDeuda === monedaDeLaCuenta || monedaDeLaDeuda === MONEDA_BASE || monedaDeLaCuenta === MONEDA_BASE;
}

/** El caso de moneda del pago, o `null` si todavía falta la deuda o la cuenta, o si no se pueden cruzar. */
export function casoDeMoneda(monedaDeLaDeuda: string | null, monedaDeLaCuenta: string | null): CasoDeMoneda | null {
  if (!monedaDeLaDeuda || !monedaDeLaCuenta) return null;
  if (monedaDeLaDeuda === monedaDeLaCuenta) return 'misma';
  if (monedaDeLaCuenta === MONEDA_BASE) return 'deuda_extranjera';
  return monedaDeLaDeuda === MONEDA_BASE ? 'cuenta_extranjera' : null;
}

/** La moneda extranjera que interviene (la de la deuda o la de la cuenta); `null` si todo es en quetzales. */
export function monedaExtranjeraDelPago(deuda: string | null, cuenta: string | null): string | null {
  return [deuda, cuenta].find((moneda) => !!moneda && moneda !== MONEDA_BASE) ?? null;
}

/** Cuando las monedas son distintas, el tipo lo acuerda quien paga; con la misma moneda lo fija Bancos. */
export const pideTipoAcordado = (caso: CasoDeMoneda | null): boolean =>
  caso === 'deuda_extranjera' || caso === 'cuenta_extranjera';

/** La cuenta de Bancos con la que se paga: la de la chequera (cheque) o la elegida (nota de débito). */
export function cuentaDelMedio(
  cuentas: readonly CuentaParaPagar[],
  forma: string,
  medio: string,
): CuentaParaPagar | null {
  if (!medio) return null;
  if (forma === 'cheque') {
    return cuentas.find(({ chequeras }) => chequeras.some(({ chequeraId }) => chequeraId === medio)) ?? null;
  }
  return forma === 'nota_de_debito' || forma === 'tarjeta'
    ? (cuentas.find(({ cuentaBancariaId }) => cuentaBancariaId === medio) ?? null)
    : null;
}

/** Lo que hace falta para decir lo que equivale el pago: cómo se cruzan, el tipo escrito y la moneda de la cuenta. */
export interface CruceDelPago {
  caso: CasoDeMoneda | null;
  tipo: string;
  monedaDeLaCuenta: string | null;
}

/**
 * Lo que equivale el total del pago en la otra moneda, ya con símbolo y en la moneda a la que sale: quetzales si la deuda
 * es extranjera, la de la cuenta si la deuda es en quetzales. Solo para mostrarlo antes de registrar (el servidor reparte
 * y redondea línea por línea y su cifra manda). `null` si el tipo no es válido o no se cruzan monedas.
 */
export function equivalenteDelPago(
  totalCentavos: number,
  { caso, tipo, monedaDeLaCuenta }: CruceDelPago,
): string | null {
  const escalado = tipoEscalado(tipo);
  if (escalado === null || !pideTipoAcordado(caso) || totalCentavos <= 0) return null;
  const esDeudaExtranjera = caso === 'deuda_extranjera';
  const monto = esDeudaExtranjera ? aQuetzales(totalCentavos, escalado) : aMoneda(totalCentavos, escalado);
  return formatearMonto(centavosATexto(monto), esDeudaExtranjera ? MONEDA_BASE : (monedaDeLaCuenta ?? undefined));
}

/**
 * Lo que equivale el pago en quetzales, en centavos, para compararlo con el umbral de bancarización (que es en quetzales):
 * cada cargo en moneda extranjera se pasa con el tipo acordado si el pago lo pide (deuda extranjera contra cuenta en
 * quetzales) y, si no, con el tipo de su documento (con la misma moneda Bancos fija el suyo: la cifra es aproximada).
 */
export function pagoEnQuetzales(
  lineas: readonly { cargo: Pick<CargoParaPagar, 'moneda' | 'tipoDeCambio'>; centavos: number }[],
  tipoAcordado: string,
): number {
  return lineas.reduce((suma, { cargo, centavos }) => {
    if (cargo.moneda === MONEDA_BASE) return suma + centavos;
    const tipo = tipoEscalado(tipoAcordado) ?? tipoEscalado(cargo.tipoDeCambio);
    return suma + (tipo === null ? 0 : aQuetzales(centavos, tipo));
  }, 0);
}

/** El pago cruza monedas pero el tipo escrito no sirve: lo dice cómo corregirlo; `null` si está bien o no se pide. */
export function errorDelTipoAcordado(caso: CasoDeMoneda | null, tipo: string): string | null {
  if (!pideTipoAcordado(caso)) return null;
  const escalado = tipoEscalado(tipo);
  if (escalado === null || escalado <= 0n) {
    return 'Escriba el tipo de cambio acordado: quetzales por cada unidad de la moneda extranjera, por ejemplo 7.65.';
  }
  return null;
}
