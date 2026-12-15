import type { Periodo } from '../../periodos-de-planilla.js';
import { aEntero, entre, fraccion, mayor, menor, por, type Fraccion } from '../fraccion.js';
import { porcentajeDeTexto } from '../dinero.js';
import { diasDelRango, finDelPeriodoDeLaPrestacion, interseccion } from './fechas.js';
import { periodosDeLaPrestacion } from './periodos-de-prestacion.js';
import { sumaEnLaVentana } from './promedios.js';
import { salarioMensualEn } from './salario-por-fecha.js';
import type { ComputoDeFiniquito, ConfiguracionDeFiniquito, EntradaDeFiniquito, MetodoDeComputo } from './tipos.js';

type Prestacion = 'aguinaldo' | 'bono_14';

const MESES_DEL_DIVISOR = 12;

interface Candidatos {
  elegido: Fraccion;
  alternativo: Fraccion | null;
  metodo: MetodoDeComputo;
}

/** Lo que decide la base de un período: lo sumado, el salario que rigió y la parte del período que cubre la relación. */
interface DatosDeLaBase {
  suma: Fraccion;
  salario: number | null;
  /** 1 si la relación cubre el período completo; si no, `min(días ÷ divisor, 1)`: nunca más del 100 %. */
  factor: Fraccion;
}

/**
 * El monto base del período antes del porcentaje (§23.7.3 fila 2). Con sueldo fijo, el mayor entre el salario del período
 * por su factor y el promedio (Σ de la base ordinaria ÷ 12); con jornal, destajo o mixto, solo el promedio.
 */
function escogerLaBase(datos: DatosDeLaBase, entrada: EntradaDeFiniquito): Candidatos {
  const promedio = entre(datos.suma, fraccion(MESES_DEL_DIVISOR));
  if (datos.salario === null) return { elegido: promedio, alternativo: null, metodo: 'doceava' };
  if (entrada.configuracion.baseDeAguinaldoYBono14 === 'promedio_para_todos') {
    return { elegido: promedio, alternativo: null, metodo: 'promedio' };
  }
  const vigente = por(fraccion(datos.salario), datos.factor);
  const elegido = mayor(vigente, promedio);
  const gana = elegido === vigente ? 'salario_vigente' : 'promedio';
  return { elegido, alternativo: gana === 'salario_vigente' ? promedio : vigente, metodo: gana };
}

/** El factor del salario: 1 con el período completo; si no, los días ÷ divisor, con tope de 1 (Decretos 42-92 y 76-78). */
function factorDelPeriodo(dias: number, datos: { completo: boolean; divisorAnual: number }): Fraccion {
  const uno = fraccion(1);
  return datos.completo ? uno : menor(fraccion(dias, datos.divisorAnual), uno);
}

/** Lo ya pagado del mismo período por cualquier relación de la cadena (no abona a otro período). */
const pagadoDelPeriodo = (entrada: EntradaDeFiniquito, datos: { prestacion: Prestacion; inicio: string }) =>
  entrada.pagos.filter(({ prestacion, periodo }) => prestacion === datos.prestacion && periodo === datos.inicio);

const sumaDeMontos = (pagos: readonly { monto: number }[]): number =>
  pagos.reduce((suma, { monto }) => suma + monto, 0);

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
  /** La parte de lo ya pagado que salió de un concepto fijo de la condición (§26.6). */
  pagadoPorCondicion: number;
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
    parametros: { porcentaje: periodo.porcentaje, divisorAnual, pagadoPorCondicion: periodo.pagadoPorCondicion },
  };
}

/**
 * La base de un período: la ventana de recibos (el período, o hasta la fecha de fin si aún corre), los días que cubre la
 * relación y el monto base con el salario que rigió al cierre de la ventana (el de hoy solo vale para el período en curso).
 */
function baseDelPeriodo(entrada: EntradaDeFiniquito, rangos: { completo: Periodo; computo: Periodo }) {
  const { completo, computo } = rangos;
  const ventana = {
    desde: completo.desde,
    hasta: completo.hasta < entrada.fechaDeFin ? completo.hasta : entrada.fechaDeFin,
  };
  const suma = sumaEnLaVentana(entrada.historial, { ventana, base: 'baseOrdinaria' });
  const dias = diasDelRango(computo);
  const entero = computo.desde === completo.desde && computo.hasta === completo.hasta;
  const factor = factorDelPeriodo(dias, { completo: entero, divisorAnual: entrada.configuracion.divisorAnual });
  const salario = salarioMensualEn(entrada, ventana.hasta);
  return { ventana, dias, suma, base: escogerLaBase({ suma, salario, factor }, entrada) };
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
  const { ventana, dias, suma, base } = baseDelPeriodo(entrada, { completo, computo });
  const porcentaje = prestacion === 'aguinaldo' ? entrada.cifras.aguinaldoPct : entrada.cifras.bono14Pct;
  const calculado = aEntero(por(base.elegido, porcentajeDeTexto(porcentaje)));
  const pagos = pagadoDelPeriodo(entrada, datos);
  const yaPagado = sumaDeMontos(pagos);
  if (calculado === 0 && yaPagado === 0) return null;
  const pagadoPorCondicion = sumaDeMontos(pagos.filter(({ porCondicion }) => porCondicion === true));
  const periodo = { ...datos, computo, ventana, dias, suma, base, porcentaje, calculado, yaPagado, pagadoPorCondicion };
  return computoAnual(periodo, entrada.configuracion.divisorAnual);
}

/** Los cómputos de una prestación anual en todos sus períodos; lo provisionado se informa en el más reciente. */
export function computosDeUnaPrestacionAnual(
  prestacion: Prestacion,
  entrada: EntradaDeFiniquito,
): ComputoDeFiniquito[] {
  const { inicios } = periodosDeLaPrestacion(prestacion, entrada);
  return inicios.flatMap((inicio, i) => {
    const provisionado = i === inicios.length - 1 ? entrada.provisionado[prestacion] : 0;
    return computoDelPeriodo({ prestacion, inicio, provisionado }, entrada) ?? [];
  });
}
