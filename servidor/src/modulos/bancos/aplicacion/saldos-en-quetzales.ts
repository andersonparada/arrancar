import { unoPorUno } from '../../core/compartido/aplicacion/concurrencia.js';
import { TipoDeCambio } from '../../core/compartido/dominio/tipo-de-cambio.js';
import { MONEDA_BASE } from '../../core/monedas/dominio/moneda.js';
import type { SaldoEnLibrosDeCuenta } from './puertos/consultas-de-saldos-en-libros.js';

/** El saldo en la moneda de la cuenta (`saldoCentavos`) y lo que sus movimientos valieron en quetzales. */
export interface SaldoConMoneda extends SaldoEnLibrosDeCuenta {
  moneda: string;
  saldoEnQuetzalesCentavos: number;
}

/** El último tipo publicado de la moneda, aunque sea viejo; nulo si nunca hubo. */
export type UltimoTipo = (moneda: string) => Promise<string | null>;

async function enQuetzales(cuenta: SaldoConMoneda, tipoDe: UltimoTipo): Promise<number> {
  if (cuenta.moneda === MONEDA_BASE || cuenta.saldoCentavos === 0) return cuenta.saldoEnQuetzalesCentavos;
  const tipo = await tipoDe(cuenta.moneda);
  // Sin ningún tipo queda lo que costó: es preferible a sumar otra moneda como si fueran quetzales.
  return tipo ? TipoDeCambio.crear(tipo).aQuetzales(cuenta.saldoCentavos) : cuenta.saldoEnQuetzalesCentavos;
}

/** Cuánto hay en cada cuenta, en quetzales de hoy. */
export function saldosEnQuetzales(cuentas: readonly SaldoConMoneda[], tipoDe: UltimoTipo) {
  return unoPorUno(cuentas, async (cuenta) => ({ nombre: cuenta.nombre, centavos: await enQuetzales(cuenta, tipoDe) }));
}
