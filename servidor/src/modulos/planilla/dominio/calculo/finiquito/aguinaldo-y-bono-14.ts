import type { Periodo } from '../../periodos-de-planilla.js';
import { aEntero, entre, fraccion, mayor, menor, por, sumar, type Fraccion } from '../fraccion.js';
import { porcentajeDeTexto } from '../dinero.js';
import { diasDelRango, finDelPeriodoDeLaPrestacion, interseccion } from './fechas.js';
import { periodosDeLaPrestacion } from './periodos-de-prestacion.js';
import { sumaEnLaVentana } from './promedios.js';
import { aporteDelSaldo, pagosConElSaldo, pagosDespuesDelCorte, type AporteDelSaldo } from './saldo-inicial.js';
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
  pagosConElSaldo(entrada).filter(
    ({ prestacion, periodo }) => prestacion === datos.prestacion && periodo === datos.inicio,
  );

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
  /** Lo que aportó el saldo inicial de la relación a este período, si lo tocó (§26.7). */
  saldo: AporteDelSaldo | null;
  pagadoPorSaldoInicial: number;
}

/** Lo que queda en la foto del cómputo; con saldo inicial, de dónde salió cada parte para la constancia. */
function parametrosDelPeriodo(periodo: PeriodoCalculado, divisorAnual: number): ComputoDeFiniquito['parametros'] {
  const { saldo } = periodo;
  const delSaldo: ComputoDeFiniquito['parametros'] =
    saldo === null
      ? {}
      : {
          saldoInicialAl: saldo.fechaDeCorte,
          baseDelSaldoInicial: saldo.base,
          pendienteDelSaldoInicial: saldo.pendiente,
          pagadoPorSaldoInicial: periodo.pagadoPorSaldoInicial,
          cerradoAlCorte: saldo.cerrado,
        };
  return { porcentaje: periodo.porcentaje, divisorAnual, pagadoPorCondicion: periodo.pagadoPorCondicion, ...delSaldo };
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
    parametros: parametrosDelPeriodo(periodo, divisorAnual),
  };
}

/**
 * La base de un período: la ventana de recibos (el período, o hasta la fecha de fin si aún corre), los días que cubre la
 * relación y el monto base con el salario que rigió al cierre de la ventana (el de hoy solo vale para el período en curso).
 */
function baseDelPeriodo(
  entrada: EntradaDeFiniquito,
  rangos: { completo: Periodo; computo: Periodo; delSaldo: number },
) {
  const { completo, computo } = rangos;
  const ventana = {
    desde: completo.desde,
    hasta: completo.hasta < entrada.fechaDeFin ? completo.hasta : entrada.fechaDeFin,
  };
  const recibos = sumaEnLaVentana(entrada.historial, { ventana, base: 'baseOrdinaria' });
  const suma = sumar(recibos, fraccion(rangos.delSaldo));
  const dias = diasDelRango(computo);
  const entero = computo.desde === completo.desde && computo.hasta === completo.hasta;
  const factor = factorDelPeriodo(dias, { completo: entero, divisorAnual: entrada.configuracion.divisorAnual });
  const salario = salarioMensualEn(entrada, ventana.hasta);
  return { ventana, dias, suma, base: escogerLaBase({ suma, salario, factor }, entrada) };
}

/**
 * Lo calculado de un período. Si el saldo inicial lo da por cerrado al corte, lo calculado es lo que la empresa declaró
 * pendiente (no se le suma nada ni se vuelve a calcular); si no, base × porcentaje.
 */
function calculadoDelPeriodo(
  base: ReturnType<typeof escogerLaBase>,
  datos: { porcentaje: string; saldo: AporteDelSaldo | null },
) {
  if (datos.saldo?.cerrado === true) return datos.saldo.pendiente;
  return aEntero(por(base.elegido, porcentajeDeTexto(datos.porcentaje)));
}

type DatosDelPeriodo = { prestacion: Prestacion; inicio: string; provisionado: number };

/** Los pagos del período que vienen de un concepto fijo de la condición y del saldo inicial, en centavos. */
const pagosPorOrigen = (pagos: ReturnType<typeof pagadoDelPeriodo>) => ({
  pagadoPorCondicion: sumaDeMontos(pagos.filter((pago) => pago.porCondicion === true)),
  pagadoPorSaldoInicial: sumaDeMontos(pagos.filter((pago) => pago.porSaldoInicial === true)),
});

/** Con el período cerrado por el saldo inicial, lo pendiente declarado es la base mostrada; si no, la base calculada. */
const baseConPendiente = (base: ReturnType<typeof escogerLaBase>, saldo: AporteDelSaldo | null) =>
  saldo?.cerrado === true ? { ...base, elegido: fraccion(saldo.pendiente), alternativo: null } : base;

/** Los pagos que restan al período: en uno cerrado al corte, solo lo pagado después del corte (§26.7). */
function pagosQueRestan(
  entrada: EntradaDeFiniquito,
  datos: { prestacion: Prestacion; inicio: string },
  saldo: AporteDelSaldo | null,
) {
  const pagos = pagadoDelPeriodo(entrada, datos);
  return saldo?.cerrado === true ? pagosDespuesDelCorte(pagos, saldo.fechaDeCorte) : pagos;
}

/** El porcentaje de la prestación sobre la base: el del aguinaldo o el del Bono 14. */
const porcentajeDe = (prestacion: Prestacion, entrada: EntradaDeFiniquito) =>
  prestacion === 'aguinaldo' ? entrada.cifras.aguinaldoPct : entrada.cifras.bono14Pct;

/** Lo calculado y lo pagado del período con su base; `null` si no hay nada calculado ni pagado. */
function calcularElPeriodo(
  entrada: EntradaDeFiniquito,
  datos: DatosDelPeriodo & { completo: Periodo; computo: Periodo },
): PeriodoCalculado | null {
  const saldo = aporteDelSaldo(entrada, datos);
  const { ventana, dias, suma, base } = baseDelPeriodo(entrada, { ...datos, delSaldo: saldo?.base ?? 0 });
  const porcentaje = porcentajeDe(datos.prestacion, entrada);
  const pagos = pagosQueRestan(entrada, datos, saldo);
  const yaPagado = sumaDeMontos(pagos);
  const calculado = calculadoDelPeriodo(base, { porcentaje, saldo });
  if (calculado === 0 && yaPagado === 0 && saldo?.cerrado !== true) return null;
  const elegido = baseConPendiente(base, saldo);
  const { prestacion, inicio, provisionado, computo } = datos;
  const periodo = { prestacion, inicio, provisionado, computo, ventana, dias, suma, base: elegido, porcentaje };
  return { ...periodo, calculado, yaPagado, saldo, ...pagosPorOrigen(pagos) };
}

/**
 * El cómputo de un período de aguinaldo o Bono 14: de lo calculado se resta lo ya pagado de ese mismo período; nunca baja
 * de cero. `null` si la antigüedad no toca el período o no hay nada calculado ni pagado.
 */
export function computoDelPeriodo(datos: DatosDelPeriodo, entrada: EntradaDeFiniquito): ComputoDeFiniquito | null {
  const completo = { desde: datos.inicio, hasta: finDelPeriodoDeLaPrestacion(datos.inicio) };
  const computo = interseccion(completo, { desde: entrada.antiguedadDesde, hasta: entrada.fechaDeFin });
  if (computo === null) return null;
  const periodo = calcularElPeriodo(entrada, { ...datos, completo, computo });
  return periodo === null ? null : computoAnual(periodo, entrada.configuracion.divisorAnual);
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
