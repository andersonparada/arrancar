import { sumarDias, type Periodo } from '../../periodos-de-planilla.js';
import { CERO, mayor, restar, sumar, type Fraccion } from '../fraccion.js';
import { numeroDeTexto } from '../dinero.js';
import { sumarMeses } from './fechas.js';
import { faltaHistorial } from './promedios.js';
import type { EntradaDeFiniquito } from './tipos.js';

/** Cuántos años completos atrás se reclaman las vacaciones: la prescripción es de 5 años (CT art. 136). */
const ANIOS_QUE_SE_RECLAMAN = 5;
const MESES_DEL_ANIO = 12;

/** Los años de servicio completos antes del último aniversario que siguen reclamables, y si hubo más antiguos. */
export interface AniosAnteriores {
  /** Del más reciente al más antiguo. */
  anios: Periodo[];
  /** Hay años completos más viejos que los 5 reclamables: quedan sin pagar y se avisa. */
  haySinReclamar: boolean;
}

/**
 * Los años de servicio completos que preceden al año en curso (el que empieza en `ultimoAniversario`), desde la
 * antigüedad. Sin recibos desde el inicio de la antigüedad no se calcula ninguno: se avisa para revisarlos a mano.
 */
export function aniosAnteriores(entrada: EntradaDeFiniquito, ultimoAniversario: string): AniosAnteriores {
  const anios: Periodo[] = [];
  let haySinReclamar = false;
  for (let atras = 1; ; atras++) {
    const desde = sumarMeses(ultimoAniversario, -MESES_DEL_ANIO * atras);
    if (desde < entrada.antiguedadDesde) break;
    if (atras > ANIOS_QUE_SE_RECLAMAN) haySinReclamar = true;
    else anios.push({ desde, hasta: sumarDias(sumarMeses(desde, MESES_DEL_ANIO), -1) });
  }
  return { anios, haySinReclamar };
}

/** ¿Hay años completos anteriores que el sistema no puede calcular por falta de historial? */
export const hayAniosSinHistorial = (entrada: EntradaDeFiniquito, anteriores: AniosAnteriores): boolean =>
  faltaHistorial(entrada) && (anteriores.anios.length > 0 || anteriores.haySinReclamar);

/** Los días de vacaciones gozados con recibo dentro del rango. */
export function diasGozadosEn(entrada: EntradaDeFiniquito, rango: Periodo): Fraccion {
  return entrada.goces
    .filter(({ hasta }) => hasta >= rango.desde && hasta <= rango.hasta)
    .reduce((suma, { dias }) => sumar(suma, numeroDeTexto(dias)), CERO);
}

/**
 * Los días que quedaron sin gozar de los años completos anteriores: por cada año, los de derecho menos los gozados en él
 * (nunca bajan de cero). Con historial incompleto no se cuenta ninguno.
 */
export function diasPendientesDeAniosAnteriores(entrada: EntradaDeFiniquito, anteriores: AniosAnteriores): Fraccion {
  if (faltaHistorial(entrada)) return CERO;
  const derecho = numeroDeTexto(entrada.cifras.vacacionesDiasPorAnio);
  return anteriores.anios.reduce(
    (suma, anio) => sumar(suma, mayor(restar(derecho, diasGozadosEn(entrada, anio)), CERO)),
    CERO,
  );
}
