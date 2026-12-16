import type { TipoDeProvision } from './movimiento-de-provision.js';

/** Lo que una línea de la planilla paga y cancela una provisión: se reparte en lo que la carga y lo que va al gasto (C2). */
export interface PagoContraProvision {
  /** Para devolver el resultado a su línea. */
  indice: number;
  relacionId: string;
  tipo: TipoDeProvision;
  montoCentavos: number;
}

/** Cuánto de la línea cancela la provisión y cuánto es gasto o costo del período. */
export interface CargoDeLinea {
  contraProvisionCentavos: number;
  excesoCentavos: number;
}

/** El saldo acreedor de una provisión por relación y tipo, antes de la planilla (A8): sin su propio devengo. */
export type SaldosDeProvision = ReadonlyMap<string, number>;

export const llaveDeSaldo = (relacionId: string, tipo: TipoDeProvision): string => `${relacionId}|${tipo}`;

/**
 * Reparte cada pago entre la provisión y el gasto (C2): carga la provisión hasta el saldo que la relación tenía antes de
 * la planilla y el exceso va al gasto o costo. Con varias líneas del mismo tipo (aguinaldo de dos períodos) consume el
 * saldo en el orden dado. Un saldo en cero o deudor no carga nada. El saldo que llega ya es el que corresponde al pago:
 * el de la cadena de antigüedad y, en aguinaldo y Bono 14, solo el del período de cómputo cerrado.
 */
export function repartirCargos(
  pagos: readonly PagoContraProvision[],
  saldos: SaldosDeProvision,
): Map<number, CargoDeLinea> {
  const disponible = new Map(saldos);
  const reparto = new Map<number, CargoDeLinea>();
  for (const { indice, relacionId, tipo, montoCentavos } of pagos) {
    const llave = llaveDeSaldo(relacionId, tipo);
    const contra = Math.min(montoCentavos, Math.max(disponible.get(llave) ?? 0, 0));
    disponible.set(llave, (disponible.get(llave) ?? 0) - contra);
    reparto.set(indice, { contraProvisionCentavos: contra, excesoCentavos: montoCentavos - contra });
  }
  return reparto;
}
