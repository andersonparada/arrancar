import { etiquetaDe, type DocumentoPorCobrar } from '../documento-por-cobrar.js';
import { AplicacionMayorQueElSaldo, CargoNoDisponible } from '../errores-de-aplicaciones.js';
import type { AplicacionACargo } from '../reparto-de-abono.js';
import {
  AplicacionesExcedenElCobro,
  CargoDeControlEnReciboDeCobro,
  CobroSinNada,
  FechaDeCobroInvalida,
  MontoDeCobroInvalido,
  RetencionMayorQueElSaldo,
} from './errores-de-cobros.js';
import type { FormaQueSeRegistra } from './medios-del-cobro.js';

/** Un cargo del cliente con lo que todavía se debe de él, en centavos. */
export interface CargoParaCobrar {
  documento: DocumentoPorCobrar;
  saldoCentavos: number;
}

/** Una retención recibida que este cobro descuenta de un cargo (el monto se copia de la retención). */
export interface RetencionPorAplicar {
  retencionId: string;
  cargoId: string;
  montoCentavos: number;
}

/**
 * El cargo es vigente, del cliente del cobro y fiscal: lo que se vendió con una forma de control se cobra con recibo
 * de pago (CXC-3b), no con recibo de cobro.
 * @throws CargoNoDisponible, CargoDeControlEnReciboDeCobro
 */
export function exigirCargoDelCobro(documento: DocumentoPorCobrar, clienteId: string, indice: number): void {
  const disponible = documento.clase === 'cargo' && documento.estado === 'vigente' && documento.clienteId === clienteId;
  if (!disponible) throw new CargoNoDisponible(etiquetaDe(documento), indice);
  if (documento.origen === 'venta_de_control') throw new CargoDeControlEnReciboDeCobro(etiquetaDe(documento), indice);
}

/**
 * El dinero del cobro según su forma: «solo retenciones» no lleva dinero ni aplicaciones, pero sí retenciones; las
 * demás llevan dinero y lo aplicado a los cargos no pasa de él (lo que sobra es saldo a favor).
 * @throws CobroSinNada, MontoDeCobroInvalido, AplicacionesExcedenElCobro
 */
export function exigirMontoDelCobro(
  forma: FormaQueSeRegistra,
  montoCentavos: number,
  { lineas, retenciones }: { lineas: readonly AplicacionACargo[]; retenciones: readonly RetencionPorAplicar[] },
): void {
  if (forma === 'solo_retenciones') {
    if (montoCentavos !== 0 || lineas.length > 0) throw new CobroSinNada();
    if (retenciones.length === 0) throw new CobroSinNada();
    return;
  }
  if (montoCentavos <= 0) throw new MontoDeCobroInvalido('El monto cobrado debe ser mayor que cero.');
  if (sumaDe(lineas) > montoCentavos) throw new AplicacionesExcedenElCobro(montoCentavos);
}

export const sumaDe = (lineas: readonly Pick<AplicacionACargo, 'montoCentavos'>[]): number =>
  lineas.reduce((total, { montoCentavos }) => total + montoCentavos, 0);

/** Lo que del cobro no se aplicó a ningún cargo: queda a favor del cliente. */
export const saldoAFavorDelCobro = (montoCentavos: number, lineas: readonly AplicacionACargo[]): number =>
  montoCentavos - sumaDe(lineas);

/**
 * Cada línea cabe en el saldo de su cargo y, junto con las retenciones del mismo cargo, tampoco lo pasa.
 * @throws AplicacionMayorQueElSaldo, RetencionMayorQueElSaldo
 */
export function exigirQueCabenEnCadaCargo(
  cargos: ReadonlyMap<string, CargoParaCobrar>,
  { lineas, retenciones }: { lineas: readonly AplicacionACargo[]; retenciones: readonly RetencionPorAplicar[] },
): void {
  const usado = new Map<string, number>();
  const sumar = (cargoId: string, centavos: number) => usado.set(cargoId, (usado.get(cargoId) ?? 0) + centavos);
  retenciones.forEach(({ cargoId, montoCentavos }) => sumar(cargoId, montoCentavos));
  lineas.forEach(({ cargoId, montoCentavos }, indice) => {
    const cargo = cargos.get(cargoId)!;
    if (montoCentavos > cargo.saldoCentavos) {
      throw new AplicacionMayorQueElSaldo(etiquetaDe(cargo.documento), cargo.saldoCentavos, indice);
    }
    sumar(cargoId, montoCentavos);
  });
  for (const [cargoId, total] of usado) {
    const cargo = cargos.get(cargoId)!;
    if (total > cargo.saldoCentavos)
      throw new RetencionMayorQueElSaldo(etiquetaDe(cargo.documento), cargo.saldoCentavos);
  }
}

/** La fecha más reciente de lo que toca el cobro: desde ahí puede cobrarse. */
export function fechaMinimaDelCobro(fechas: readonly string[]): string | null {
  return fechas.reduce<string | null>((mayor, fecha) => (mayor === null || fecha > mayor ? fecha : mayor), null);
}

/** Hoy por omisión; ni futura ni anterior a lo que cobra. @throws FechaDeCobroInvalida */
export function exigirFechaDelCobro(fecha: string, { hoy, minima }: { hoy: string; minima: string | null }): void {
  if (fecha > hoy || (minima !== null && fecha < minima)) throw new FechaDeCobroInvalida(minima);
}
