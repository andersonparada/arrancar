import { basesDe } from '../bases.js';
import { esComision, sextaParte, tieneSueldoPorMesOQuincena } from '../comision.js';
import type { ConceptoDeCalculo, CondicionDeCalculo } from '../entrada.js';
import { lineaDe } from '../lineas.js';
import type { LineaCalculada } from '../salida.js';
import type { ReciboHistorico } from './tipos.js';

type FormaDePago = Pick<CondicionDeCalculo, 'tipoDePago' | 'unidadDelSalario'> & { vigenteDesde: string };

export interface ReglasDeLaComisionDelFiniquito {
  relacionId: string;
  /** Las condiciones de la cadena y de la relación, de la más antigua a la más reciente. */
  condiciones: readonly FormaDePago[];
  /** `planilla.septimo.comision_con_sueldo`. */
  comisionConSueldo: boolean;
  /** El concepto del día de descanso de la comisión. */
  concepto: () => ConceptoDeCalculo;
}

export interface ComisionesDelFiniquito {
  /** La línea de la sexta parte de cada comisión que la paga aparte. */
  sextas: LineaCalculada[];
  /** Lo que las comisiones y su descanso suman a los promedios, en la fecha en que se ganaron. */
  devengado: ReciboHistorico[];
  /** Alguna comisión no pagó su día de descanso. */
  sinDescanso: boolean;
}

/** La forma de pago que regía en la fecha; antes de la primera, la primera. */
const condicionEn = (condiciones: readonly FormaDePago[], fecha: string): FormaDePago | undefined =>
  condiciones.findLast(({ vigenteDesde }) => vigenteDesde <= fecha) ?? condiciones[0];

/** Misma regla que la planilla (CT arts. 126 y 127): con sueldo por mes o quincena, mientras la empresa no lo apague. */
function pagaAparte(reglas: ReglasDeLaComisionDelFiniquito, fecha: string): boolean {
  const condicion = condicionEn(reglas.condiciones, fecha);
  if (condicion === undefined) return false;
  return reglas.comisionConSueldo || !tieneSueldoPorMesOQuincena(condicion);
}

function sextaDe(comision: LineaCalculada, concepto: ConceptoDeCalculo): LineaCalculada[] {
  const monto = sextaParte(comision.monto);
  if (monto <= 0) return [];
  return [lineaDe(concepto, { monto, origen: 'sistema', base: comision.monto, valor: '6' })];
}

const devengadoDe = (lineas: LineaCalculada[], { relacionId, fecha }: { relacionId: string; fecha: string }) => {
  const bases = basesDe(lineas);
  const comision = lineas.reduce((suma, { monto }) => suma + monto, 0);
  const rango = { relacionId, desde: fecha, hasta: fecha };
  return { ...rango, baseOrdinaria: bases.ordinaria, baseVacaciones: bases.vacaciones, comision };
};

/** Lo que el asueto de la comisión y su sexta parte suman a los promedios, en la fecha del asueto (PL-COM-d). */
export const devengadoDelAsueto = (lineas: readonly LineaCalculada[], relacionId: string): ReciboHistorico[] =>
  lineas.map((linea) => devengadoDe([linea], { relacionId, fecha: linea.fechaDelAsueto! }));

/** Las comisiones que se anotaron en el finiquito: su día de descanso y lo que suman a todas las bases. */
export function comisionesDelFiniquito(
  anotadas: readonly { linea: LineaCalculada; fecha: string }[],
  reglas: ReglasDeLaComisionDelFiniquito,
): ComisionesDelFiniquito {
  const resultado: ComisionesDelFiniquito = { sextas: [], devengado: [], sinDescanso: false };
  for (const { linea, fecha } of anotadas.filter(({ linea }) => esComision(linea))) {
    const paga = pagaAparte(reglas, fecha);
    const sexta = paga ? sextaDe(linea, reglas.concepto()) : [];
    resultado.sinDescanso ||= !paga;
    resultado.sextas.push(...sexta);
    resultado.devengado.push(devengadoDe([linea, ...sexta], { relacionId: reglas.relacionId, fecha }));
  }
  return resultado;
}
