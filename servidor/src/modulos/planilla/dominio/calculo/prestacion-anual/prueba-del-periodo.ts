/** Qué hay en el sistema de un período de Bono 14: de eso depende que se calcule y que se avise (PL-20c). */
import { sumarDias } from '../../periodos-de-planilla.js';
import { finDelPeriodoDeLaPrestacion, inicioDelPeriodoDeLaPrestacion, sumarMeses } from '../finiquito/fechas.js';
import { historialCubreDesde } from '../finiquito/promedios.js';
import { aporteDelSaldo, saldoCubreElPeriodo } from '../finiquito/saldo-inicial.js';
import type { EntradaDeFiniquito } from '../finiquito/tipos.js';

export interface PeriodoPorProbar {
  inicio: string;
  /** El día desde el que la empresa lleva aquí su planilla; `null` si no se ha dicho. */
  inicioDeLaEmpresa: string | null;
  /** El día desde el que se mira cuál es el último período cerrado: hoy o la fecha de pago, la mayor. */
  referencia: string;
}

/** ¿Algún recibo toca el período, o el saldo inicial lo declara? Sin eso no se sabe si ya se le pagó por fuera. */
export function hayPruebaDelPeriodo(entrada: EntradaDeFiniquito, inicio: string): boolean {
  const cierre = finDelPeriodoDeLaPrestacion(inicio);
  const desde = inicio > entrada.antiguedadDesde ? inicio : entrada.antiguedadDesde;
  const hayRecibos = entrada.historial.some((recibo) => recibo.hasta >= desde && recibo.desde <= cierre);
  return hayRecibos || saldoCubreElPeriodo(entrada, { prestacion: 'bono_14', inicio });
}

/**
 * ¿Se le puede calcular el período a la persona? El último cerrado, sí, aunque falten datos (se avisa). Uno anterior, o
 * uno cerrado antes de que la empresa llevara aquí su planilla, solo con recibos de ese período o si el saldo inicial lo
 * declara: sin eso podría pagarse de nuevo lo que ya se pagó por fuera.
 */
export function sePuedeCalcularElPeriodo(entrada: EntradaDeFiniquito, periodo: PeriodoPorProbar): boolean {
  const { inicio, inicioDeLaEmpresa, referencia } = periodo;
  if (hayPruebaDelPeriodo(entrada, inicio)) return true;
  if (inicioDeLaEmpresa !== null && finDelPeriodoDeLaPrestacion(inicio) < inicioDeLaEmpresa) return false;
  return inicio >= sumarMeses(inicioDelPeriodoDeLaPrestacion('bono_14', referencia), -12);
}

/** Desde cuándo debe haber recibos: la antigüedad, o el día después del corte si el saldo inicial declara lo ordinario. */
function comienzoDeLoPagado(entrada: EntradaDeFiniquito, inicio: string): string {
  const declarado = aporteDelSaldo(entrada, { prestacion: 'bono_14', inicio })?.base ?? 0;
  const trasElCorte = declarado > 0 ? sumarDias(entrada.saldoInicial!.fechaDeCorte, 1) : entrada.antiguedadDesde;
  return trasElCorte > entrada.antiguedadDesde ? trasElCorte : entrada.antiguedadDesde;
}

/**
 * La parte del período de la que no hay lo pagado, o `null` si está desde su comienzo (o desde la antigüedad). Con lo
 * ordinario en el saldo inicial, los recibos deben seguir desde el día después del corte: lo que falta empieza ahí, y
 * llega hasta el primer recibo posterior o hasta el fin del período.
 */
export function parteSinPagos(entrada: EntradaDeFiniquito, inicio: string): { desde: string; hasta: string } | null {
  const desde = comienzoDeLoPagado(entrada, inicio);
  const cierre = finDelPeriodoDeLaPrestacion(inicio);
  if (desde > cierre || historialCubreDesde({ historial: entrada.historial, antiguedadDesde: desde }, inicio))
    return null;
  const primero = entrada.historial.map((recibo) => recibo.desde).sort()[0];
  const hasta = primero !== undefined && primero <= cierre ? sumarDias(primero, -1) : cierre;
  return { desde: desde > inicio ? desde : inicio, hasta };
}
