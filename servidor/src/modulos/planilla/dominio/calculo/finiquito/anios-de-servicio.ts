import { sumarDias, type Periodo } from '../../periodos-de-planilla.js';
import { CERO, fraccion, mayor, por, restar, sumar, type Fraccion } from '../fraccion.js';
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

/** Los días de vacaciones gozados (o ya compensados) con recibo desde la fecha dada. */
export function diasGozadosDesde(entrada: EntradaDeFiniquito, desde: string): Fraccion {
  return entrada.goces
    .filter(({ hasta }) => hasta >= desde && hasta <= entrada.fechaDeFin)
    .reduce((suma, { dias }) => sumar(suma, numeroDeTexto(dias)), CERO);
}

/** Cómo quedan los días de vacaciones tras cargar los goces contra el saldo más antiguo (primero en entrar, primero en salir). */
export interface RepartoDeVacaciones {
  /** Los días de los años completos anteriores que siguen sin gozar. */
  pendientes: Fraccion;
  /** Los goces que no cupieron en los años anteriores y se cargan al año en curso. */
  gozadosDelAnioEnCurso: Fraccion;
}

/**
 * Reparte los goces entre los años anteriores y el año en curso: el derecho nace al cumplir cada año y se goza después
 * (CT art. 130), así que cada goce abona el saldo más antiguo que todavía se puede reclamar (art. 136). Con historial
 * incompleto no se cuentan años anteriores y solo cuentan los goces del año en curso.
 */
export function repartirGoces(
  entrada: EntradaDeFiniquito,
  datos: { anteriores: AniosAnteriores; inicioDelAnioEnCurso: string },
): RepartoDeVacaciones {
  const anios = faltaHistorial(entrada) ? [] : datos.anteriores.anios;
  const inicio =
    anios.length === 0 ? datos.inicioDelAnioEnCurso : (anios[anios.length - 1]?.desde ?? datos.inicioDelAnioEnCurso);
  const derecho = por(numeroDeTexto(entrada.cifras.vacacionesDiasPorAnio), fraccion(anios.length));
  const gozados = diasGozadosDesde(entrada, inicio);
  return {
    pendientes: mayor(restar(derecho, gozados), CERO),
    gozadosDelAnioEnCurso: mayor(restar(gozados, derecho), CERO),
  };
}
