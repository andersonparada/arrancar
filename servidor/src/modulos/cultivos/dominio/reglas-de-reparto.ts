import { BolsaSinSaldo, RepartoDeMesFuturo, RepartoInvalido } from './errores-de-repartos.js';

/** Lo que dice la NIIF para las Pymes 13.9 de repartir solo entre lo sembrado (§5.12, CU-P16). */
export const AVISO_BASE_FUERA_DE_NIIF =
  'Esta base se aparta de la NIIF para las Pymes 13.9: el costo de la tierra en descanso se carga a lo sembrado.';

/**
 * Cuánto se reparte. El de cierre vacía la bolsa y no admite otro monto. Los demás llevan lo pedido o, si no se pide
 * nada, todo el saldo; nunca más que el saldo ni cero.
 * @throws BolsaSinSaldo si no hay saldo o lo pedido lo pasa.
 * @throws RepartoInvalido si en el de cierre se pidió un monto distinto del saldo.
 */
export function montoARepartir(entrada: {
  saldoCentavos: number;
  pedidoCentavos: number | null;
  deCierre: boolean;
}): number {
  const { saldoCentavos, pedidoCentavos, deCierre } = entrada;
  if (saldoCentavos <= 0) throw new BolsaSinSaldo('La bolsa común de la localidad no tiene saldo para repartir.');
  if (deCierre && pedidoCentavos !== null && pedidoCentavos !== saldoCentavos)
    throw new RepartoInvalido('El reparto de cierre lleva todo el saldo de la bolsa.');
  const monto = pedidoCentavos ?? saldoCentavos;
  if (monto <= 0 || monto > saldoCentavos) throw new BolsaSinSaldo();
  return monto;
}

/** El primer día del mes de una fecha: `2026-05-20` es `2026-05-01`. */
export const primerDiaDelMes = (fecha: string): string => `${fecha.slice(0, 7)}-01`;

/**
 * @throws RepartoInvalido si el mes no es el primer día de un mes o si el reparto de cierre no es el de diciembre.
 */
export function exigirMesDeReparto(mes: string, deCierre: boolean): void {
  if (!mes.endsWith('-01')) throw new RepartoInvalido('El mes del reparto es el primer día del mes.');
  if (deCierre && mes.slice(5, 7) !== '12') throw new RepartoInvalido('El reparto de cierre es el de diciembre.');
}

/** @throws RepartoDeMesFuturo si el mes todavía no ha empezado. */
export function exigirMesYaEmpezado(mes: string, hoy: string): void {
  if (mes > hoy) throw new RepartoDeMesFuturo();
}

/** La fecha contable del reparto: el último día del mes, sin pasar de hoy. */
export function fechaContableDelReparto(ultimoDiaDelMes: string, hoy: string): string {
  return ultimoDiaDelMes > hoy ? hoy : ultimoDiaDelMes;
}
