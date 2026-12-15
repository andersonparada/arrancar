import type { AvisoDeRecibo } from '../salida.js';
import { avisosDeLosPeriodosAnteriores } from './avisos-de-periodos-anteriores.js';
import { avisosDeAniosAnteriores } from './avisos-de-vacaciones.js';
import { faltaHistorial } from './promedios.js';
import { computosDeUnaPrestacionAnual } from './aguinaldo-y-bono-14.js';
import { computoDeVacaciones, vacacionesBajoElMinimo } from './vacaciones.js';
import type { ComputoDeFiniquito, EntradaDeFiniquito, ResultadoDeFiniquito } from './tipos.js';

const aviso = (codigo: string): AvisoDeRecibo => ({ codigo, detalle: null });

function avisosDelFiniquito(entrada: EntradaDeFiniquito, computos: readonly ComputoDeFiniquito[]): AvisoDeRecibo[] {
  const avisos: AvisoDeRecibo[] = [];
  if (entrada.prestaciones.length > 0 && faltaHistorial(entrada)) avisos.push(aviso('sin_historial_completo'));
  if (entrada.prestaciones.includes('vacaciones')) avisos.push(...avisosDeAniosAnteriores(entrada));
  avisos.push(...avisosDeLosPeriodosAnteriores(entrada, computos));
  const vacaciones = computos.find(({ prestacion }) => prestacion === 'vacaciones');
  if (vacaciones !== undefined && vacacionesBajoElMinimo(vacaciones))
    avisos.push(aviso('vacaciones_bajo_minimo_de_dias'));
  return avisos;
}

/**
 * La liquidación de una relación que terminó (§23.4.3): aguinaldo y Bono 14 del período en curso y de los anteriores
 * con saldo, y las vacaciones proporcionales del año de servicio, cada una según las prestaciones que la empresa
 * incluye. Función pura; el recibo, las líneas y la persistencia los arma quien la llama.
 */
export function calcularFiniquito(entrada: EntradaDeFiniquito): ResultadoDeFiniquito {
  const incluye = (prestacion: ComputoDeFiniquito['prestacion']): boolean => entrada.prestaciones.includes(prestacion);
  const computos = [
    ...(incluye('aguinaldo') ? computosDeUnaPrestacionAnual('aguinaldo', entrada) : []),
    ...(incluye('bono_14') ? computosDeUnaPrestacionAnual('bono_14', entrada) : []),
    ...(incluye('vacaciones') ? [computoDeVacaciones(entrada, entrada.provisionado.vacaciones)] : []),
  ];
  return { computos, avisos: avisosDelFiniquito(entrada, computos) };
}
