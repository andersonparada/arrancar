import type { Periodo } from '../../periodos-de-planilla.js';
import type { MinimoDeLey } from '../../salario-minimo.js';
import { numeroDeTexto } from '../dinero.js';
import { entre, fraccion, menor, por, type Fraccion } from '../fraccion.js';
import { diasDelTramoDeVacaciones } from './dias-fuera-de-la-ventana.js';
import { conSueldoEn } from './salario-por-fecha.js';
import { saldoQueCubre } from './saldo-inicial.js';
import type { EntradaDeFiniquito } from './tipos.js';

const DIAS_DEL_MES = 30;
const DIAS_DE_LA_SEMANA = 7;
const HORAS_SEMANALES_COMPLETAS = 44;

export interface CondicionDelPiso {
  unidadDelSalario: string | null;
  jornada?: string | null | undefined;
  horasSemanales?: string | null | undefined;
}

/**
 * El mínimo diario de las vacaciones, en centavos (CT arts. 103 y 134): con sueldo por mes o quincena, el mensual publicado
 * ÷ 30; con jornal, hora, semana o destajo, el diario publicado. La jornada parcial, en proporción a sus horas.
 */
export function minimoDiarioDeVacaciones(condicion: CondicionDelPiso, minimo: MinimoDeLey): Fraccion {
  const { unidadDelSalario: unidad, jornada, horasSemanales } = condicion;
  const diario =
    unidad === 'mes' || unidad === 'quincena' ? fraccion(minimo.mensual, DIAS_DEL_MES) : fraccion(minimo.diario);
  if (jornada !== 'parcial' || !horasSemanales) return diario;
  const horas = entre(numeroDeTexto(horasSemanales), fraccion(HORAS_SEMANALES_COMPLETAS));
  return por(diario, menor(fraccion(1), horas));
}

/** Las fechas con algo pagado dentro de la ventana, según lo anotado. */
function fechasTrabajadas(entrada: EntradaDeFiniquito, { desde, hasta }: Periodo): number {
  const fechas = (entrada.anotaciones ?? [])
    .filter(({ suspension, fecha }) => !suspension && fecha >= desde && fecha <= hasta)
    .map(({ fecha }) => fecha);
  return new Set(fechas).size;
}

/**
 * Qué parte del mínimo le toca a quien trabajó pocos días: `días acreditados × 7 ÷ días de la semana ÷ (D − S − G)`, con
 * tope de 1. Con sueldo fijo, con saldo inicial o sin días anotados, el piso completo.
 */
function proporcionDeLoTrabajado(entrada: EntradaDeFiniquito, ventana: Periodo): Fraccion {
  const uno = fraccion(1);
  const corte = saldoQueCubre(entrada)?.fechaDeCorte;
  if (conSueldoEn(entrada, entrada.fechaDeFin) || (corte !== undefined && corte >= ventana.desde)) return uno;
  const trabajadas = fechasTrabajadas(entrada, ventana);
  const { dias, fuera } = diasDelTramoDeVacaciones(entrada, ventana);
  if (trabajadas === 0 || dias <= fuera) return uno;
  const semana = entrada.configuracion.divisorDelSeptimo ?? 6;
  return menor(uno, fraccion(trabajadas * DIAS_DE_LA_SEMANA, semana * (dias - fuera)));
}

/** El piso del diario de esta persona en su ventana; `null` sin mínimo que comparar. */
export function pisoDelDiario(entrada: EntradaDeFiniquito, ventana: Periodo): Fraccion | null {
  const { pisoDeVacaciones: piso } = entrada;
  return piso === undefined ? null : por(piso, proporcionDeLoTrabajado(entrada, ventana));
}
