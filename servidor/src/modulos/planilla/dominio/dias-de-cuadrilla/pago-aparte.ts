/**
 * «Se pagó aparte» (§7.5): con qué concepto se puede pagar el trabajo que quedó por revisar y cuánto es lo menos que manda
 * la ley. El trabajo en descanso o asueto y las horas extra se pagan con 50 % más sobre la mayor entre la hora mínima y la
 * del jornal pactado (CT arts. 121 y 128). Menos que eso no se rechaza: se avisa y queda en la contingencia.
 */
import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { ConceptoNoSirveParaLaNovedad } from '../errores-de-novedad.js';
import type { Naturaleza } from '../naturalezas.js';
import type { CausaDeRevision } from './datos-del-dia.js';
import { DIA_ENTERO } from './partes-del-dia.js';

const PAGAN_EL_TRABAJO: ReadonlySet<string> = new Set<Naturaleza>([
  'salario_ordinario',
  'salario_extraordinario',
  'bonificacion_voluntaria',
]);

/** @throws ConceptoNoSirveParaLaNovedad si no es salario: una prestación o un gasto no extingue esa deuda. */
export function exigirConceptoDeSalario(naturaleza: string | undefined): void {
  if (naturaleza !== undefined && PAGAN_EL_TRABAJO.has(naturaleza)) return;
  throw new ConceptoNoSirveParaLaNovedad(
    'Elija un concepto de salario: este trabajo no se paga con aguinaldo, Bono 14 ni reembolsos.',
  );
}

export interface LoQueEspera {
  causa: CausaDeRevision;
  /** Centésimas; nulas en el descanso o asueto. */
  horas: number | null;
  /** Centésimas de las horas de su jornada. */
  jornada: number;
  /** Diezmilésimas de día que vino. */
  parte: number;
}

/** Centésimas de hora que hay que pagar: en descanso o asueto, las de su jornada en la proporción que vino. */
export function horasPorPagar({ causa, horas, jornada, parte }: LoQueEspera): number {
  if (causa !== 'descanso_o_asueto') return horas ?? 0;
  return Math.round((jornada * parte) / DIA_ENTERO);
}

/** Lo que se gana (centavos) en tantas horas (centésimas) de trabajo ordinario. */
export interface TarifaOrdinaria {
  centavos: number;
  horas: number;
}

/** El menor pago de ley en centavos, hacia arriba; nulo si no hay con qué medirlo. */
export function pisoDeLey(horas: number, tarifas: readonly TarifaOrdinaria[]): number | null {
  const pisos = tarifas.map((tarifa) => {
    const num = BigInt(tarifa.centavos) * BigInt(horas) * 3n;
    const den = BigInt(tarifa.horas) * 2n;
    return Number((num + den - 1n) / den);
  });
  return pisos.length === 0 ? null : Math.max(...pisos);
}

export interface PagoRevisado {
  /** Centavos. */
  monto: number;
  piso: number | null;
  /** Falta el salario mínimo: el piso, si lo hay, es solo el del jornal pactado. */
  sinMinimo: boolean;
}

export const pagaMenosDeLoDeLey = ({ monto, piso }: PagoRevisado): boolean => piso !== null && monto < piso;

export function avisoDelPago(pago: PagoRevisado): { codigo: string; mensaje: string } | null {
  if (pagaMenosDeLoDeLey(pago)) {
    const mensaje =
      `Lo que escribió es menos de lo que toca por ley (al menos Q${deCentavos(pago.piso!)}). ` +
      'El trabajo en descanso, asueto u horas extra se paga con 50 % más.';
    return { codigo: 'pago_bajo_lo_de_ley', mensaje };
  }
  if (!pago.sinMinimo) return null;
  const mensaje =
    'No se pudo comprobar si el pago alcanza lo que toca por ley: falta el salario mínimo de esa fecha y ese departamento.';
  return { codigo: 'pago_sin_comprobar', mensaje };
}

const enDiaMesAnio = (fecha: string) => fecha.split('-').reverse().join('/');

/** Un monto señalado de otra fecha puede ser el pago de otra cosa. */
export function avisoDeOtraFecha(delPago: string, delDia: string): { codigo: string; mensaje: string } | null {
  if (delPago === delDia) return null;
  const mensaje = `Ese monto es del ${enDiaMesAnio(delPago)} y el trabajo fue el ${enDiaMesAnio(delDia)}: revise que sea su pago.`;
  return { codigo: 'pago_de_otra_fecha', mensaje };
}
