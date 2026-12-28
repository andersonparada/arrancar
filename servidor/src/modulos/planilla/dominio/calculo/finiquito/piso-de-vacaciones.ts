import type { MinimoDeLey } from '../../salario-minimo.js';
import { numeroDeTexto } from '../dinero.js';
import { entre, fraccion, menor, por, type Fraccion } from '../fraccion.js';

const DIAS_DEL_MES = 30;
const HORAS_SEMANALES_COMPLETAS = 44;

export interface CondicionDelPiso {
  unidadDelSalario: string | null;
  jornada?: string | null | undefined;
  horasSemanales?: string | null | undefined;
}

/**
 * El mínimo diario de las vacaciones, en centavos (CT arts. 103 y 134): con sueldo por mes o quincena, el mensual publicado
 * ÷ 30; con jornal, hora, semana o destajo, el diario publicado. La jornada parcial, en proporción a sus horas.
 * No se reduce por días trabajados: las anotaciones no dicen los días acreditados (asuetos, permisos, destajo anotado junto).
 */
export function minimoDiarioDeVacaciones(condicion: CondicionDelPiso, minimo: MinimoDeLey): Fraccion {
  const { unidadDelSalario: unidad, jornada, horasSemanales } = condicion;
  const diario =
    unidad === 'mes' || unidad === 'quincena' ? fraccion(minimo.mensual, DIAS_DEL_MES) : fraccion(minimo.diario);
  if (jornada !== 'parcial' || !horasSemanales) return diario;
  const horas = entre(numeroDeTexto(horasSemanales), fraccion(HORAS_SEMANALES_COMPLETAS));
  return por(diario, menor(fraccion(1), horas));
}
