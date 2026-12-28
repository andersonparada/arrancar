import type { Periodo } from '../../periodos-de-planilla.js';
import { aEntero, fraccion, por, type Fraccion } from '../fraccion.js';
import { porcentajeDeTexto } from '../dinero.js';
import { baseDelPeriodo, type BaseDelPeriodo, type Candidatos } from './base-del-periodo.js';
import { finDelPeriodoDeLaPrestacion, interseccion } from './fechas.js';
import { periodosDeLaPrestacion } from './periodos-de-prestacion.js';
import { aporteDelSaldo, pagosConElSaldo, pagosDespuesDelCorte, type AporteDelSaldo } from './saldo-inicial.js';
import { fotoDeLosSuspendidos } from './suspension-de-la-foto.js';
import type { ComputoDeFiniquito, ConfiguracionDeFiniquito, EntradaDeFiniquito } from './tipos.js';

type Prestacion = 'aguinaldo' | 'bono_14';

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
  base: Candidatos;
  suspension: BaseDelPeriodo['suspension'];
  porcentaje: string;
  calculado: number;
  yaPagado: number;
  /** La parte de lo ya pagado que salió de un concepto fijo de la condición (§26.6). */
  pagadoPorCondicion: number;
  /** Lo que aportó el saldo inicial de la relación a este período, si lo tocó (§26.7). */
  saldo: AporteDelSaldo | null;
  pagadoPorSaldoInicial: number;
}

/** Lo de las suspensiones que la foto guarda, solo si hubo algo que decir. */
function parametrosDeLaSuspension({ base, suspension }: PeriodoCalculado): ComputoDeFiniquito['parametros'] {
  const { dias, sinDeclarar } = suspension;
  if (base.metodo === 'doceava') {
    return {
      ...(dias > 0 && { diasSuspendidos: dias }),
      ...(sinDeclarar && { diasSuspendidosSinDeclarar: true }),
    };
  }
  return base.metodo === 'promedio' && dias > 0 ? { diasSuspendidosSinCorregir: dias } : {};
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
  const deLaPrestacion = { porcentaje: periodo.porcentaje, divisorAnual };
  const { pagadoPorCondicion } = periodo;
  const suspension = { ...parametrosDeLaSuspension(periodo), ...fotoDeLosSuspendidos(periodo.suspension) };
  return { ...deLaPrestacion, pagadoPorCondicion, ...delSaldo, ...suspension };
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
 * Lo calculado de un período. Si el saldo inicial lo da por cerrado al corte, lo calculado es lo que la empresa declaró
 * pendiente (no se le suma nada ni se vuelve a calcular); si no, base × porcentaje.
 */
function calculadoDelPeriodo(base: Candidatos, datos: { porcentaje: string; saldo: AporteDelSaldo | null }) {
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
const baseConPendiente = (base: Candidatos, saldo: AporteDelSaldo | null) =>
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

/** Lo ya pagado que se resta de un período: la misma cuenta del cómputo, para volver a leerla al aprobar (PL-20b). */
export function yaPagadoDelPeriodo(
  datos: { prestacion: Prestacion; inicio: string },
  entrada: EntradaDeFiniquito,
): number {
  return sumaDeMontos(pagosQueRestan(entrada, datos, aporteDelSaldo(entrada, datos)));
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
  const { ventana, dias, suma, base, suspension } = baseDelPeriodo(entrada, { ...datos, saldo });
  const porcentaje = porcentajeDe(datos.prestacion, entrada);
  const pagos = pagosQueRestan(entrada, datos, saldo);
  const yaPagado = sumaDeMontos(pagos);
  const calculado = calculadoDelPeriodo(base, { porcentaje, saldo });
  if (calculado === 0 && yaPagado === 0 && saldo?.cerrado !== true) return null;
  const elegido = baseConPendiente(base, saldo);
  const { prestacion, inicio, provisionado, computo } = datos;
  const delPeriodo = { prestacion, inicio, provisionado, computo, ventana, dias, suma };
  const periodo = { ...delPeriodo, base: elegido, suspension, porcentaje };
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
