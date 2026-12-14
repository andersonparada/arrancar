import { aEntero, entre, fraccion, mayor, por, type Fraccion } from '../fraccion.js';
import { porcentajeDeTexto } from '../dinero.js';
import {
  diasDelRango,
  finDelPeriodoDeLaPrestacion,
  inicioDelPeriodoDeLaPrestacion,
  interseccion,
  sumarMeses,
} from './fechas.js';
import { hayRecibosEn, sumaEnLaVentana } from './promedios.js';
import type { ComputoDeFiniquito, ConfiguracionDeFiniquito, EntradaDeFiniquito, MetodoDeComputo } from './tipos.js';

type Prestacion = 'aguinaldo' | 'bono_14';

/** Cuántos períodos hacia atrás, además del anterior, se miran mientras haya historial (CT art. 136: prescripción de 5 años). */
const PERIODOS_ANTERIORES_CON_HISTORIAL = 5;
const MESES_DEL_DIVISOR = 12;

/**
 * Los períodos a liquidar, del más antiguo al más reciente: el período en curso, el inmediato anterior (puede quedar
 * pendiente si el fin cae entre su cierre y el pago) y los anteriores a ese solo mientras haya recibos en el sistema.
 */
export function periodosPorLiquidar(prestacion: Prestacion, entrada: EntradaDeFiniquito): string[] {
  const enCurso = inicioDelPeriodoDeLaPrestacion(prestacion, entrada.fechaDeFin);
  const periodos = [sumarMeses(enCurso, -MESES_DEL_DIVISOR), enCurso];
  for (let atras = 2; atras < 2 + PERIODOS_ANTERIORES_CON_HISTORIAL; atras++) {
    const inicio = sumarMeses(enCurso, -MESES_DEL_DIVISOR * atras);
    const rango = { desde: inicio, hasta: finDelPeriodoDeLaPrestacion(inicio) };
    if (rango.hasta < entrada.antiguedadDesde || !hayRecibosEn(entrada.historial, rango)) break;
    periodos.unshift(inicio);
  }
  return periodos;
}

interface Candidatos {
  elegido: Fraccion;
  alternativo: Fraccion | null;
  metodo: MetodoDeComputo;
}

/**
 * El monto base del período antes del porcentaje (§23.7.3 fila 2). Con sueldo fijo, el mayor entre el salario vigente
 * prorrateado por días y el promedio (Σ de la base ordinaria ÷ 12); con jornal, destajo o mixto, solo el promedio.
 */
function escogerLaBase(datos: { dias: number; suma: Fraccion }, entrada: EntradaDeFiniquito): Candidatos {
  const promedio = entre(datos.suma, fraccion(MESES_DEL_DIVISOR));
  const { salarioMensualVigente: salario, configuracion } = entrada;
  if (salario === null) return { elegido: promedio, alternativo: null, metodo: 'doceava' };
  if (configuracion.baseDeAguinaldoYBono14 === 'promedio_para_todos') {
    return { elegido: promedio, alternativo: null, metodo: 'promedio' };
  }
  const vigente = por(fraccion(salario), fraccion(datos.dias, configuracion.divisorAnual));
  const elegido = mayor(vigente, promedio);
  const gana = elegido === vigente ? 'salario_vigente' : 'promedio';
  return { elegido, alternativo: gana === 'salario_vigente' ? promedio : vigente, metodo: gana };
}

/** Lo ya pagado del mismo período por cualquier relación de la cadena (no abona a otro período). */
const yaPagadoDelPeriodo = (entrada: EntradaDeFiniquito, datos: { prestacion: Prestacion; inicio: string }): number =>
  entrada.pagos
    .filter(({ prestacion, periodo }) => prestacion === datos.prestacion && periodo === datos.inicio)
    .reduce((suma, { monto }) => suma + monto, 0);

const SIN_DIAS_DE_VACACIONES = { diasDeDerecho: null, diasGozados: null, diasPendientesIniciales: null } as const;

/** Lo que salió de calcular un período, para armar su cómputo. */
interface PeriodoCalculado {
  prestacion: Prestacion;
  inicio: string;
  provisionado: number;
  computo: { desde: string; hasta: string };
  ventana: { desde: string; hasta: string };
  dias: number;
  suma: Fraccion;
  base: ReturnType<typeof escogerLaBase>;
  porcentaje: string;
  calculado: number;
  yaPagado: number;
}

function computoAnual(
  periodo: PeriodoCalculado,
  divisorAnual: ConfiguracionDeFiniquito['divisorAnual'],
): ComputoDeFiniquito {
  const { computo, ventana, base, calculado, yaPagado } = periodo;
  return {
    prestacion: periodo.prestacion,
    periodoDePrestacion: periodo.inicio,
    computoDesde: computo.desde,
    computoHasta: computo.hasta,
    diasComputados: `${periodo.dias}.00`,
    ventanaDesde: ventana.desde,
    ventanaHasta: ventana.hasta,
    metodo: base.metodo,
    baseDeLaVentana: aEntero(periodo.suma),
    salarioUsado: aEntero(base.elegido),
    salarioAlternativo: base.alternativo === null ? null : aEntero(base.alternativo),
    divisorAnual,
    ...SIN_DIAS_DE_VACACIONES,
    ...{ calculado, yaPagado, monto: Math.max(calculado - yaPagado, 0), provisionado: periodo.provisionado },
    parametros: { porcentaje: periodo.porcentaje, divisorAnual },
  };
}

/**
 * El cómputo de un período de aguinaldo o Bono 14: de lo calculado se resta lo ya pagado de ese mismo período; nunca baja
 * de cero. `null` si la antigüedad no toca el período o no hay nada calculado ni pagado.
 */
export function computoDelPeriodo(
  datos: { prestacion: Prestacion; inicio: string; provisionado: number },
  entrada: EntradaDeFiniquito,
): ComputoDeFiniquito | null {
  const { prestacion, inicio } = datos;
  const completo = { desde: inicio, hasta: finDelPeriodoDeLaPrestacion(inicio) };
  const computo = interseccion(completo, { desde: entrada.antiguedadDesde, hasta: entrada.fechaDeFin });
  if (computo === null) return null;
  const ventana = { desde: inicio, hasta: completo.hasta < entrada.fechaDeFin ? completo.hasta : entrada.fechaDeFin };
  const suma = sumaEnLaVentana(entrada.historial, { ventana, base: 'baseOrdinaria' });
  const dias = diasDelRango(computo);
  const base = escogerLaBase({ dias, suma }, entrada);
  const porcentaje = prestacion === 'aguinaldo' ? entrada.cifras.aguinaldoPct : entrada.cifras.bono14Pct;
  const calculado = aEntero(por(base.elegido, porcentajeDeTexto(porcentaje)));
  const yaPagado = yaPagadoDelPeriodo(entrada, datos);
  if (calculado === 0 && yaPagado === 0) return null;
  const periodo = { ...datos, computo, ventana, dias, suma, base, porcentaje, calculado, yaPagado };
  return computoAnual(periodo, entrada.configuracion.divisorAnual);
}

/** Los cómputos de una prestación anual en todos sus períodos; lo provisionado se informa en el más reciente. */
export function computosDeUnaPrestacionAnual(
  prestacion: Prestacion,
  entrada: EntradaDeFiniquito,
): ComputoDeFiniquito[] {
  const inicios = periodosPorLiquidar(prestacion, entrada);
  return inicios.flatMap((inicio, i) => {
    const provisionado = i === inicios.length - 1 ? entrada.provisionado[prestacion] : 0;
    return computoDelPeriodo({ prestacion, inicio, provisionado }, entrada) ?? [];
  });
}
