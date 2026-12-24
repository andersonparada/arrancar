import type { CondicionDeCalculo } from './entrada.js';
import { entre, fraccion, menor, type Fraccion } from './fraccion.js';

/** Horas semanales de la jornada diurna: contra ellas se prorratea la jornada parcial. */
const HORAS_SEMANALES_DE_REFERENCIA = 44;

/** La parte del mínimo que toca a la jornada: las horas de la parcial entre las de referencia; las demás, completo. */
export function proporcionDeLaJornada(
  condicion: Pick<CondicionDeCalculo, 'jornada' | 'horasSemanales'> | undefined,
): Fraccion {
  if (condicion?.jornada !== 'parcial' || condicion.horasSemanales === null) return fraccion(1);
  const horas = fraccion(Math.round(Number(condicion.horasSemanales) * 10), 10);
  return menor(fraccion(1), entre(horas, fraccion(HORAS_SEMANALES_DE_REFERENCIA)));
}
