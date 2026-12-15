import type { PartidaEnMonedaExtranjera } from '../../../core/contratos/multimoneda.contratos.js';
import type { TipoDeCambio } from '../../../core/compartido/dominio/tipo-de-cambio.js';
import { PartidaIncoherente, TipoDeCierreFaltante } from '../errores.js';
import type { EntradaDeCalculo, ResultadoDeCalculo } from './metodo-de-diferencial.js';

type Liquidacion = NonNullable<PartidaEnMonedaExtranjera['liquidaciones']>[number];

/** El realizado puntual que ya trae la partida (una conversión entre cuentas): igual en los dos métodos. */
export function realizadoPuntual(partida: PartidaEnMonedaExtranjera): ResultadoDeCalculo {
  return {
    baseEnQuetzalesCentavos: 0,
    realizadoCentavos: partida.diferencialCentavos ?? 0,
    noRealizadoCentavos: 0,
    reversionCentavos: 0,
  };
}

/** El día anterior a una fecha: el cierre del mes previo cuando la fecha es el primer día del mes. */
export function diaAnterior(fecha: string): string {
  const dia = new Date(`${fecha}T00:00:00Z`);
  dia.setUTCDate(dia.getUTCDate() - 1);
  return dia.toISOString().slice(0, 10);
}

/** La partida nació en el mes: no existía al cierre anterior y empieza por su valor original. */
export function nacioEnElMes({ partida, desde }: EntradaDeCalculo): boolean {
  return partida.fechaDeOrigen >= desde;
}

/** Las liquidaciones del mes por fecha; a igual fecha las negativas (reaperturas) primero y luego el orden en que llegaron. */
export function liquidacionesEnOrden(partida: PartidaEnMonedaExtranjera): Liquidacion[] {
  return [...(partida.liquidaciones ?? [])].sort(
    (a, b) => a.fecha.localeCompare(b.fecha) || Math.sign(a.montoCentavos) - Math.sign(b.montoCentavos),
  );
}

/** El saldo en moneda con que arranca el cálculo del mes. */
export function saldoDeArranque(entrada: EntradaDeCalculo): number {
  const { partida } = entrada;
  if (!nacioEnElMes(entrada)) return partida.saldoAlInicioCentavos;
  if (partida.saldoAlInicioCentavos !== 0) {
    throw new PartidaIncoherente(partida.descripcion, 'nació en el mes pero trae saldo al inicio');
  }
  return partida.montoOriginalCentavos;
}

/** El monto original en moneda no puede ser cero: de él sale la proporción del valor original. */
export function exigirMontoOriginal(partida: PartidaEnMonedaExtranjera): void {
  if (partida.montoOriginalCentavos === 0) {
    throw new PartidaIncoherente(partida.descripcion, 'el monto original es cero');
  }
}

/** Después de restar las liquidaciones debe quedar el saldo final informado. */
export function exigirSaldoFinal(partida: PartidaEnMonedaExtranjera, saldoCalculado: number): void {
  if (saldoCalculado !== partida.saldoAlFinalCentavos) {
    throw new PartidaIncoherente(
      partida.descripcion,
      `el saldo al inicio menos lo liquidado da ${saldoCalculado} y el saldo final informado es ${partida.saldoAlFinalCentavos}`,
    );
  }
}

/** Una liquidación positiva exige saldo; una negativa (pago anulado) reabre la partida y es válida aun con saldo cero. */
export function exigirLiquidable(partida: PartidaEnMonedaExtranjera, saldo: number, monto: number): void {
  if (saldo === 0 && monto > 0) throw new PartidaIncoherente(partida.descripcion, 'se liquida una partida sin saldo');
}

/** El tipo de inicio de mes, obligatorio cuando la partida ya existía. */
export function tipoDeInicio({ partida, tipos, desde }: EntradaDeCalculo): TipoDeCambio {
  if (!tipos.inicio) throw new TipoDeCierreFaltante(partida.moneda, diaAnterior(desde));
  return tipos.inicio;
}
