/** Lo que falta en dinero de cada factura: su saldo menos las retenciones de esa factura que van en este cobro. */
import { aCentavos, centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { CargoParaCobrar, RetencionPorDescontar } from '../../servicios/tipos-de-cobros';
import { retenidoDe } from '../saldos/diferencia-menor';
import { conCargosDeRetencion } from './cargo-de-la-retencion';
import type { EdicionDeCobro } from './edicion-de-cobro';

/** Por id de cargo, en centavos. El cargo de cada retención no depende de lo que ya se escribió en dinero. */
export function retenidoPorCargo(
  edicion: EdicionDeCobro,
  disponibles: RetencionPorDescontar[],
  cargos: CargoParaCobrar[],
): Record<string, number> {
  const resuelta = conCargosDeRetencion({ ...edicion, aplicado: {} }, disponibles, cargos);
  return Object.fromEntries(cargos.map((cargo) => [cargo.id, retenidoDe(resuelta, cargo, disponibles)]));
}

export const netoDelCargo = (cargo: Pick<CargoParaCobrar, 'saldo'>, retenidoCentavos = 0): number =>
  Math.max(0, (aCentavos(cargo.saldo) ?? 0) - retenidoCentavos);

/** El dinero que cubre entera la factura, como texto para el campo; vacío si ya no falta dinero. */
export function textoDelNeto(cargo: Pick<CargoParaCobrar, 'saldo'>, retenidoCentavos = 0): string {
  const neto = netoDelCargo(cargo, retenidoCentavos);
  return neto > 0 ? centavosATexto(neto) : '';
}

/** Si el dinero escrito y la retención pasan de lo que debe la factura; `null` si cabe o no hay retención. */
export function excesoPorRetencion(
  monto: string,
  cargo: Pick<CargoParaCobrar, 'saldo'>,
  retenidoCentavos = 0,
): string | null {
  if (retenidoCentavos <= 0) return null;
  if ((aCentavos(monto) ?? 0) <= netoDelCargo(cargo, retenidoCentavos)) return null;
  const retenido = formatearMonto(centavosATexto(retenidoCentavos));
  const falta = formatearMonto(centavosATexto(netoDelCargo(cargo, retenidoCentavos)));
  return `Con la retención de ${retenido}, en dinero solo faltan ${falta}.`;
}
