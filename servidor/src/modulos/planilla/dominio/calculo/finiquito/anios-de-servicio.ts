import { sumarDias, type Periodo } from '../../periodos-de-planilla.js';
import { adelantoDelSaldo, type AdelantoDeVacaciones } from './adelanto-de-vacaciones.js';
import { CERO, fraccion, mayor, menor, por, restar, sumar, type Fraccion } from '../fraccion.js';
import { numeroDeTexto } from '../dinero.js';
import { sumarMeses } from './fechas.js';
import { faltaHistorial } from './promedios.js';
import { saldoQueCubre } from './saldo-inicial.js';
import type { EntradaDeFiniquito, SaldoInicialDeFiniquito } from './tipos.js';

/** Cuántos años completos atrás se reclaman las vacaciones: la prescripción es de 5 años (CT art. 136). */
const ANIOS_QUE_SE_RECLAMAN = 5;
const MESES_DEL_ANIO = 12;

/** Los años de servicio completos antes del último aniversario que siguen reclamables, y si hubo más antiguos. */
export interface AniosAnteriores {
  /** Del más reciente al más antiguo. */
  anios: Periodo[];
  /** Hay años completos más viejos que los 5 reclamables: quedan sin pagar y se avisa. */
  haySinReclamar: boolean;
  /** Todos los años completos desde la antigüedad, también los que ya no se reclaman. */
  totalDeAnios: number;
}

/**
 * Los años de servicio completos que preceden al año en curso (el que empieza en `ultimoAniversario`), desde la
 * antigüedad. Sin recibos desde el inicio de la antigüedad no se calcula ninguno: se avisa para revisarlos a mano.
 */
export function aniosAnteriores(entrada: EntradaDeFiniquito, ultimoAniversario: string): AniosAnteriores {
  const anios: Periodo[] = [];
  let haySinReclamar = false;
  let totalDeAnios = 0;
  for (let atras = 1; ; atras++) {
    const desde = sumarMeses(ultimoAniversario, -MESES_DEL_ANIO * atras);
    if (desde < entrada.antiguedadDesde) break;
    totalDeAnios++;
    if (atras > ANIOS_QUE_SE_RECLAMAN) haySinReclamar = true;
    else anios.push({ desde, hasta: sumarDias(sumarMeses(desde, MESES_DEL_ANIO), -1) });
  }
  return { anios, haySinReclamar, totalDeAnios };
}

/** ¿Hay años completos anteriores que el sistema no puede calcular por falta de historial? */
export const hayAniosSinHistorial = (entrada: EntradaDeFiniquito, anteriores: AniosAnteriores): boolean =>
  faltaHistorial(entrada) &&
  saldoQueCubre(entrada) === null &&
  (anteriores.anios.length > 0 || anteriores.haySinReclamar);

/** Los días de vacaciones gozados (o ya compensados) con recibo desde la fecha dada. */
export function diasGozadosDesde(entrada: EntradaDeFiniquito, desde: string): Fraccion {
  return entrada.goces
    .filter((goce) => goce.noRestaDelDerecho !== true)
    .filter((goce) => {
      const fecha = goce.desde ?? goce.hasta;
      return fecha >= desde && fecha <= entrada.fechaDeFin;
    })
    .reduce((suma, { dias }) => sumar(suma, numeroDeTexto(dias)), CERO);
}

/**
 * El reparto con saldo inicial: los días pendientes al corte más el derecho de los años que se completaron después de él,
 * menos los goces posteriores al corte (los anteriores ya están descontados en el saldo).
 */
function repartoConSaldo(
  entrada: EntradaDeFiniquito,
  datos: { saldo: SaldoInicialDeFiniquito; anteriores: AniosAnteriores; inicioDelAnioEnCurso: string },
): RepartoDeVacaciones {
  const porAnio = numeroDeTexto(entrada.cifras.vacacionesDiasPorAnio);
  const completadosDespues = datos.anteriores.anios.filter(({ hasta }) => hasta > datos.saldo.fechaDeCorte).length;
  const adelanto = adelantoDelSaldo(datos.saldo, {
    porAnio,
    cumplidos: datos.anteriores.anios,
    inicioDelAnioEnCurso: datos.inicioDelAnioEnCurso,
  });
  const derecho = sumar(
    numeroDeTexto(datos.saldo.diasDeVacacionesPendientes),
    restar(por(porAnio, fraccion(completadosDespues)), adelanto.delAnioCumplido),
  );
  const gozados = diasGozadosDesde(entrada, sumarDias(datos.saldo.fechaDeCorte, 1));
  const tope = por(porAnio, fraccion(ANIOS_QUE_SE_RECLAMAN));
  return {
    pendientes: menor(mayor(restar(derecho, gozados), CERO), tope),
    gozadosDeAniosCumplidos: menor(gozados, mayor(derecho, CERO)),
    gozadosDelAnioEnCurso: sumar(mayor(restar(gozados, derecho), CERO), adelanto.delAnioEnCurso),
    adelanto,
  };
}

/** Cómo quedan los días de vacaciones tras cargar los goces contra el saldo más antiguo (primero en entrar, primero en salir). */
export interface RepartoDeVacaciones {
  /** Los días de los años completos anteriores que siguen sin gozar. */
  pendientes: Fraccion;
  /** Los goces que se cargaron a años de servicio ya cumplidos. */
  gozadosDeAniosCumplidos: Fraccion;
  /** Los goces que no cupieron en los años anteriores y se cargan al año en curso. */
  gozadosDelAnioEnCurso: Fraccion;
  /** Lo gozado por adelantado que declaraba el saldo inicial; solo cuando el reparto sale de él. */
  adelanto?: AdelantoDeVacaciones;
}

/** Los goces del año en curso abonan primero el derecho del año completo anterior, que ya no está en el sistema. */
function repartoSinHistorial(
  entrada: EntradaDeFiniquito,
  datos: { anteriores: AniosAnteriores; inicioDelAnioEnCurso: string },
): RepartoDeVacaciones {
  const derechoDelAnterior =
    datos.anteriores.totalDeAnios > 0 ? numeroDeTexto(entrada.cifras.vacacionesDiasPorAnio) : CERO;
  const gozados = diasGozadosDesde(entrada, datos.inicioDelAnioEnCurso);
  return {
    pendientes: CERO,
    gozadosDeAniosCumplidos: menor(gozados, derechoDelAnterior),
    gozadosDelAnioEnCurso: mayor(restar(gozados, derechoDelAnterior), CERO),
  };
}

/**
 * Reparte los goces entre los años anteriores y el año en curso: el derecho nace al cumplir cada año y se goza después
 * (CT art. 130), así que se suma el derecho de todos los años completos desde la antigüedad y se restan todos los
 * goces desde ella; lo que sobra del derecho son los pendientes (máximo 5 años, art. 136) y lo que sobra de los goces
 * se carga al año en curso. Con historial incompleto no se sabe qué se gozó antes: los goces del año en curso abonan
 * primero el derecho del año completo anterior, que ya no está en el sistema, y solo el resto se carga al año en curso.
 */
export function repartirGoces(
  entrada: EntradaDeFiniquito,
  datos: { anteriores: AniosAnteriores; inicioDelAnioEnCurso: string },
): RepartoDeVacaciones {
  const porAnio = numeroDeTexto(entrada.cifras.vacacionesDiasPorAnio);
  const saldo = saldoQueCubre(entrada);
  if (saldo !== null) return repartoConSaldo(entrada, { saldo, ...datos });
  if (faltaHistorial(entrada)) return repartoSinHistorial(entrada, datos);
  const derecho = por(porAnio, fraccion(datos.anteriores.totalDeAnios));
  const gozados = diasGozadosDesde(entrada, entrada.antiguedadDesde);
  const tope = por(porAnio, fraccion(ANIOS_QUE_SE_RECLAMAN));
  return {
    pendientes: menor(mayor(restar(derecho, gozados), CERO), tope),
    gozadosDeAniosCumplidos: menor(gozados, derecho),
    gozadosDelAnioEnCurso: mayor(restar(gozados, derecho), CERO),
  };
}
