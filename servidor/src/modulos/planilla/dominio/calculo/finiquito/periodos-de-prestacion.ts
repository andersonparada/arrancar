import type { Periodo } from '../../periodos-de-planilla.js';
import {
  finDelPeriodoDeLaPrestacion,
  inicioDelPeriodoDeLaPrestacion,
  sumarMeses,
  ventanaDePagoDelAnterior,
} from './fechas.js';
import { historialCubreDesde } from './promedios.js';
import { saldoCubreElPeriodo } from './saldo-inicial.js';
import type { EntradaDeFiniquito } from './tipos.js';

type Prestacion = 'aguinaldo' | 'bono_14';

const MESES_DEL_PERIODO = 12;

/** Los períodos que se calculan, del más antiguo al más reciente, y los anteriores que no se calcularon por falta de prueba. */
export interface PeriodosDeLaPrestacion {
  inicios: string[];
  omitidos: string[];
}

/**
 * El período anterior se calcula si la opción lo manda, o si hay prueba: la fecha cae en su ventana, hay historial o el
 * saldo inicial de la relación lo declara (§26.7).
 */
function calculaElAnterior(entrada: EntradaDeFiniquito, prestacion: Prestacion, enCurso: string): boolean {
  if (saldoCubreElPeriodo(entrada, { prestacion, inicio: sumarMeses(enCurso, -MESES_DEL_PERIODO) })) return true;
  const ventana = ventanaDePagoDelAnterior(prestacion, enCurso);
  const enVentana = entrada.fechaDeFin >= ventana.desde && entrada.fechaDeFin <= ventana.hasta;
  switch (entrada.configuracion.periodoAnterior) {
    case 'siempre':
      return true;
    case 'solo_ventana':
      return enVentana;
    default:
      return enVentana || historialCubreDesde(entrada, sumarMeses(enCurso, -MESES_DEL_PERIODO));
  }
}

const rangoDelPeriodo = (inicio: string): Periodo => ({ desde: inicio, hasta: finDelPeriodoDeLaPrestacion(inicio) });

/**
 * Los períodos de una prestación anual (§23.7.3 fila 1 y P-37, respuesta del 2026-12-14): el en curso, el inmediato
 * anterior según `planilla.finiquito.periodo_anterior` y los más viejos, hasta el máximo de la ley, solo mientras haya
 * recibos de la cadena en ellos. Lo que no se calcula por falta de prueba se informa en `omitidos` para avisarlo.
 */
export function periodosDeLaPrestacion(prestacion: Prestacion, entrada: EntradaDeFiniquito): PeriodosDeLaPrestacion {
  const enCurso = inicioDelPeriodoDeLaPrestacion(prestacion, entrada.fechaDeFin);
  const resultado: PeriodosDeLaPrestacion = { inicios: [enCurso], omitidos: [] };
  const maximo = Number(entrada.cifras.periodosAnterioresMaximos);
  let anteriorCalculado = true;
  for (let atras = 1; atras <= maximo; atras++) {
    const inicio = sumarMeses(enCurso, -MESES_DEL_PERIODO * atras);
    const rango = rangoDelPeriodo(inicio);
    if (rango.hasta < entrada.antiguedadDesde) break;
    const calcula: boolean =
      atras === 1
        ? calculaElAnterior(entrada, prestacion, enCurso)
        : anteriorCalculado &&
          (historialCubreDesde(entrada, inicio) || saldoCubreElPeriodo(entrada, { prestacion, inicio }));
    anteriorCalculado = calcula;
    if (calcula) {
      resultado.inicios.unshift(inicio);
      continue;
    }
    resultado.omitidos.push(inicio);
    if (atras > 1) break;
  }
  return resultado;
}
