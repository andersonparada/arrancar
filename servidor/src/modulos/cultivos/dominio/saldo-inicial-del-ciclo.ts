import { aCentavos } from '../../core/compartido/dominio/centavos.js';
import { esFechaValida } from './datos-de-ciclo.js';
import { SaldoInicialInvalido } from './errores-de-saldo-inicial.js';
import { enDiaMesAnio } from './subproducto-tras-cierre.js';

/** Un renglón del saldo inicial como se escribe: el rubro y el costo acumulado al corte (texto con dos decimales). */
export interface RenglonDeSaldoInicial {
  rubroId: string;
  monto: string;
}

/** Un renglón ya validado, con el monto en centavos enteros. */
export interface RenglonValidoDeSaldoInicial {
  rubroId: string;
  montoCentavos: number;
}

const FORMA_DEL_MONTO = /^\d{1,12}(\.\d{1,2})?$/;

/**
 * La fecha de corte debe ser válida y anterior a la fecha de inicio de la empresa: el saldo inicial es lo que el ciclo ya
 * llevaba acumulado antes de empezar a usar el sistema.
 * @throws SaldoInicialInvalido si no lo es.
 */
export function exigirCorteAnteriorAlInicio(entrada: { fechaDeCorte: string; fechaDeInicio: string }): void {
  const { fechaDeCorte, fechaDeInicio } = entrada;
  if (!esFechaValida(fechaDeCorte)) throw new SaldoInicialInvalido('La fecha de corte no es válida.');
  if (fechaDeCorte >= fechaDeInicio)
    throw new SaldoInicialInvalido(
      `La fecha de corte debe ser anterior a la fecha de inicio de la empresa (${enDiaMesAnio(fechaDeInicio)}).`,
    );
}

/**
 * Los renglones del saldo inicial: al menos uno, sin rubro repetido y con montos mayores que cero.
 * @throws SaldoInicialInvalido si alguno no cumple.
 */
export function renglonesValidosDeSaldoInicial(
  renglones: readonly RenglonDeSaldoInicial[],
): RenglonValidoDeSaldoInicial[] {
  if (renglones.length === 0)
    throw new SaldoInicialInvalido('El saldo inicial necesita al menos un rubro con su costo.');
  const vistos = new Set<string>();
  return renglones.map(({ rubroId, monto }) => {
    if (vistos.has(rubroId)) throw new SaldoInicialInvalido('Un rubro no puede repetirse en el saldo inicial.');
    vistos.add(rubroId);
    if (!FORMA_DEL_MONTO.test(monto.trim()))
      throw new SaldoInicialInvalido('El costo acumulado lleva hasta dos decimales y no es negativo.');
    const montoCentavos = aCentavos(monto);
    if (montoCentavos <= 0) throw new SaldoInicialInvalido('El costo acumulado debe ser mayor que cero.');
    return { rubroId, montoCentavos };
  });
}

/**
 * El motivo de una corrección de la carga inicial: de 1 a 300 caracteres.
 * @throws SaldoInicialInvalido si falta o es muy largo.
 */
export function motivoDeCorreccion(motivo: string): string {
  const limpio = motivo.trim();
  if (!limpio || limpio.length > 300) throw new SaldoInicialInvalido('El motivo lleva de 1 a 300 caracteres.');
  return limpio;
}

/** El día anterior a una fecha `AAAA-MM-DD`: el corte de los saldos de apertura de una empresa que empieza ese día. */
export function diaAnterior(fecha: string): string {
  const dia = new Date(`${fecha}T00:00:00Z`);
  dia.setUTCDate(dia.getUTCDate() - 1);
  return dia.toISOString().slice(0, 10);
}
