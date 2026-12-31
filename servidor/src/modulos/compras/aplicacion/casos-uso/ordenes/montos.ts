import { TipoDeCambio } from '../../../../core/compartido/dominio/tipo-de-cambio.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { MontosDeOrden } from '../../../dominio/orden.js';
import type { DependenciasDeArmado } from './dependencias.js';

const MONEDA_BASE = 'GTQ';

/**
 * El total y su equivalente en quetzales con el tipo oficial de **hoy**: la fecha que se escribe en la orden no decide
 * cuánto vale.
 */
export async function montosDeLaOrden(
  { monedas, reloj }: DependenciasDeArmado,
  operador: Operador,
  { moneda, totalConIva }: { moneda: string; totalConIva: number },
): Promise<MontosDeOrden> {
  const texto = moneda === MONEDA_BASE ? '1' : await monedas.tipoOficial(moneda, await reloj.hoy(operador));
  const tipo = TipoDeCambio.crear(texto);
  return { totalConIva, totalEnQuetzales: tipo.aQuetzales(totalConIva), tipoDeCambioOficial: tipo.valor };
}
