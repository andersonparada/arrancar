import { CuotasInvalidas } from './errores-de-cortes.js';

export const MINIMO_DE_CUOTAS = 2;
export const MAXIMO_DE_CUOTAS = 60;

/**
 * Reparte el total de un cargo en cuotas iguales en centavos; la última absorbe el redondeo, así la suma siempre es
 * el total. El interés que cobre el emisor por las cuotas NO va aquí: se registra como cargo aparte cuando lo factura.
 * @throws CuotasInvalidas si la cantidad no es un entero de 2 a 60 o el total no alcanza para un centavo por cuota.
 */
export function repartirEnCuotas(totalEnCentavos: number, cantidad: number): number[] {
  if (!Number.isInteger(cantidad) || cantidad < MINIMO_DE_CUOTAS || cantidad > MAXIMO_DE_CUOTAS) {
    throw new CuotasInvalidas(`Las cuotas deben ser de ${MINIMO_DE_CUOTAS} a ${MAXIMO_DE_CUOTAS}.`);
  }
  if (totalEnCentavos < cantidad) throw new CuotasInvalidas('El monto no alcanza para repartirlo en tantas cuotas.');
  const base = Math.floor(totalEnCentavos / cantidad);
  const cuotas = Array.from({ length: cantidad }, () => base);
  cuotas[cantidad - 1] = totalEnCentavos - base * (cantidad - 1);
  return cuotas;
}

/** Lo que decide si un movimiento admite cuotas. */
export interface CargoParaCuotas {
  cuentaEsTarjeta: boolean;
  tipo: 'credito' | 'debito' | 'cheque';
  saldoInicial: boolean;
  /** Lo generó otro módulo (por ejemplo, un pago de Cuentas por pagar). */
  deOtroModulo: boolean;
}

/** @throws CuotasInvalidas si no es una nota de débito suelta de una tarjeta de crédito. */
export function exigirQueAdmitaCuotas({ cuentaEsTarjeta, tipo, saldoInicial, deOtroModulo }: CargoParaCuotas): void {
  if (!cuentaEsTarjeta || tipo !== 'debito' || saldoInicial || deOtroModulo) {
    throw new CuotasInvalidas('Solo un cargo (nota de débito) de una tarjeta de crédito se reparte en cuotas.');
  }
}
