import { mesEnLetras, primerDiaDelMes } from '../fechas-del-libro.js';
import { PeriodoDeAplicacionInvalido } from './errores-de-retenciones.js';
import type { ReglasDelMes } from './mes-de-aplicacion.js';
import { cuentaSoloConConstancia, mesDeLaRegla } from './reglas-de-retencion.js';
import type { RetencionRecibida } from './retencion-recibida.js';

const MES_VALIDO = /^\d{4}-(0[1-9]|1[0-2])-\d{2}$/;

/** El período con que nace una retención: el mes de la factura (la constancia todavía no existe). */
export const periodoPropuestoAlNacer = (fechaDeLaFactura: string): string => primerDiaDelMes(fechaDeLaFactura);

/** Los meses en que puede restarse una retención al ampararla, cada uno como su primer día. */
export interface MesesPosibles {
  /** Nulo en la retención sin fecha de documento (liquidación de tarjeta). */
  deLaFactura: string | null;
  deLaConstancia: string;
  /** El que propone la opción de la empresa. */
  deLaRegla: string;
}

type RetencionPorAmparar = Pick<
  RetencionRecibida,
  'regla' | 'documentoId' | 'fechaDelDocumento' | 'periodoDeAplicacion'
>;

/**
 * El mes de la factura sale de su fecha (no del período que la retención ya tenía) y el de la constancia nunca es
 * anterior a él.
 */
export function mesesDe(
  fechaDelDocumento: string | null,
  fechaDeLaConstancia: string,
): Pick<MesesPosibles, 'deLaFactura' | 'deLaConstancia'> {
  const deLaFactura = fechaDelDocumento === null ? null : primerDiaDelMes(fechaDelDocumento);
  const escrito = primerDiaDelMes(fechaDeLaConstancia);
  return { deLaFactura, deLaConstancia: deLaFactura !== null && escrito < deLaFactura ? deLaFactura : escrito };
}

/** §3.5, LV-9: los dos meses posibles y el que propone la opción de la empresa. */
export function mesesPosibles(
  retencion: RetencionPorAmparar,
  fechaDeLaConstancia: string,
  reglas: ReglasDelMes,
): MesesPosibles {
  const { deLaFactura, deLaConstancia } = mesesDe(retencion.fechaDelDocumento, fechaDeLaConstancia);
  const porRegla = {
    factura: deLaFactura ?? deLaConstancia,
    constancia: deLaConstancia,
    el_suyo: retencion.periodoDeAplicacion,
  };
  return { deLaFactura, deLaConstancia, deLaRegla: porRegla[mesDeLaRegla(retencion, reglas)] };
}

/**
 * Antes del mes de la factura no hay impuesto del cual restar.
 * @throws PeriodoDeAplicacionInvalido
 */
export function exigirNoAntesDeLaFactura(
  retencion: Pick<RetencionRecibida, 'fechaDelDocumento'>,
  periodo: string,
): void {
  if (retencion.fechaDelDocumento === null) return;
  const deLaFactura = primerDiaDelMes(retencion.fechaDelDocumento);
  if (periodo >= deLaFactura) return;
  throw new PeriodoDeAplicacionInvalido(`No puede restarla antes del mes de la factura (${mesEnLetras(deLaFactura)}).`);
}

/**
 * Un período elegido a mano: cualquier fecha del mes sirve y se lleva al día uno.
 * @throws PeriodoDeAplicacionInvalido si no es una fecha.
 */
export function periodoEscogido(fecha: string): string {
  if (!MES_VALIDO.test(fecha)) throw new PeriodoDeAplicacionInvalido('Escoja un mes válido (AAAA-MM-DD).');
  return primerDiaDelMes(fecha);
}

/** Antes del mes de la fecha de inicio, Arrancar no declara nada: no hay mes que proteger. */
export const esAnteriorAlInicio = (periodo: string, fechaDeInicio: string | null): boolean =>
  fechaDeInicio !== null && periodo < primerDiaDelMes(fechaDeInicio);

/**
 * El mes que cuenta para bloquear un cambio sobre la retención: el de su período de aplicación, o `null` si no entra en
 * ninguna declaración de Arrancar (IVA sin constancia, ISR de un saldo inicial o un mes anterior a la fecha de inicio).
 */
export function periodoQueBloquea(
  retencion: Pick<RetencionRecibida, 'regla' | 'impuesto' | 'origen' | 'constanciaId' | 'periodoDeAplicacion'>,
  fechaDeInicio: string | null,
): string | null {
  if (retencion.constanciaId === null && cuentaSoloConConstancia(retencion.regla)) return null;
  if (retencion.impuesto === 'isr' && retencion.origen === 'saldo_inicial') return null;
  return esAnteriorAlInicio(retencion.periodoDeAplicacion, fechaDeInicio) ? null : retencion.periodoDeAplicacion;
}
