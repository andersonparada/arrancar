import type { Periodo } from '../../periodos-de-planilla.js';
import { CERO, fraccion, por, type Fraccion } from '../fraccion.js';
import { diasDelRango, inicioDelPeriodoDeLaPrestacion, interseccion, sumarMeses } from './fechas.js';
import { faltaHistorial } from './promedios.js';
import type { EntradaDeFiniquito, PagoDePrestacion, SaldoInicialDeFiniquito } from './tipos.js';

type Prestacion = 'aguinaldo' | 'bono_14';

/** Los días de un mes en la liquidación (§26.6): el promedio diario declarado se lleva a sumas con este mes. */
const DIAS_DEL_MES = 30;
const MESES_DEL_PERIODO = 12;

/**
 * El saldo inicial de la relación solo cuenta si el sistema no tiene recibos desde la antigüedad: lo anterior al corte
 * sale de él y lo posterior, de los recibos (§23.4.3, §26.7). `null` si no hay saldo o los recibos lo cubren todo.
 */
export function saldoQueCubre(entrada: EntradaDeFiniquito): SaldoInicialDeFiniquito | null {
  return faltaHistorial(entrada) ? (entrada.saldoInicial ?? null) : null;
}

const inicioDelCorte = (prestacion: Prestacion, saldo: SaldoInicialDeFiniquito): string =>
  inicioDelPeriodoDeLaPrestacion(prestacion, saldo.fechaDeCorte);

/** Lo que el saldo inicial aporta a un período de aguinaldo o Bono 14, en centavos. */
export interface AporteDelSaldo {
  /** Lo ordinario devengado en el período hasta el corte; se suma a la base de los recibos. */
  base: number;
  /** Lo ya pagado del período al corte; cuenta como pagado. */
  pagado: number;
  /** Lo que se debía al corte de un período anterior al que corría: se liquida como período anterior. */
  pendiente: number;
  /**
   * El período ya estaba cerrado al corte: solo vale lo que la empresa declaró (`pendiente`), nunca base × porcentaje
   * (§26.7: lo declarado es la prueba de ese período; si declaró 0, no se debía nada).
   */
  cerrado: boolean;
  /** La fecha del corte, para decirlo en la constancia. */
  fechaDeCorte: string;
}

/** Lo que el saldo inicial aporta al período que empieza en `inicio`; `null` si el saldo no lo toca. */
export function aporteDelSaldo(
  entrada: EntradaDeFiniquito,
  datos: { prestacion: Prestacion; inicio: string },
): AporteDelSaldo | null {
  const saldo = saldoQueCubre(entrada);
  if (saldo === null) return null;
  const { prestacion, inicio } = datos;
  const delAguinaldo = prestacion === 'aguinaldo';
  const corte = saldo.fechaDeCorte;
  if (inicio === inicioDelCorte(prestacion, saldo)) {
    const base = delAguinaldo ? saldo.ordinarioDesdeDic : saldo.ordinarioDesdeJul;
    const pagado = delAguinaldo ? saldo.aguinaldoPagadoDelPeriodo : saldo.bono14PagadoDelPeriodo;
    return { base, pagado, pendiente: 0, cerrado: false, fechaDeCorte: corte };
  }
  if (inicio === sumarMeses(inicioDelCorte(prestacion, saldo), -MESES_DEL_PERIODO)) {
    const pendiente = delAguinaldo ? saldo.aguinaldoPendientePeriodoAnterior : saldo.bono14PendientePeriodoAnterior;
    return { base: 0, pagado: 0, pendiente, cerrado: true, fechaDeCorte: corte };
  }
  return null;
}

/** ¿Los saldos iniciales dan prueba del período? Entonces se calcula aunque no haya recibos que lo cubran. */
export const saldoCubreElPeriodo = (
  entrada: EntradaDeFiniquito,
  datos: { prestacion: Prestacion; inicio: string },
): boolean => aporteDelSaldo(entrada, datos) !== null;

/**
 * Lo que el sistema pagó de un período cerrado al corte **después** del corte. Lo pagado en la fecha del corte o antes ya
 * está descontado en lo pendiente que declaró la empresa y no se resta otra vez (§26.7).
 */
export const pagosDespuesDelCorte = (pagos: readonly PagoDePrestacion[], corte: string): PagoDePrestacion[] =>
  pagos.filter((pago) => pago.porSaldoInicial !== true && (pago.hasta === undefined || pago.hasta > corte));

/** Los pagos del historial más lo ya pagado que declara el saldo inicial (con la fecha del corte como «hasta»). */
export function pagosConElSaldo(entrada: EntradaDeFiniquito): readonly PagoDePrestacion[] {
  const saldo = saldoQueCubre(entrada);
  if (saldo === null) return entrada.pagos;
  const delSaldo = (prestacion: Prestacion, monto: number): PagoDePrestacion[] =>
    monto > 0 ? [{ prestacion, periodo: inicioDelCorte(prestacion, saldo), monto, porSaldoInicial: true }] : [];
  return [
    ...entrada.pagos,
    ...delSaldo('aguinaldo', saldo.aguinaldoPagadoDelPeriodo),
    ...delSaldo('bono_14', saldo.bono14PagadoDelPeriodo),
  ];
}

/**
 * La parte de la suma de la ventana del art. 134 anterior al corte: el promedio diario declarado por 30 días por los
 * meses de esa parte (los meses de la ventana, repartidos por días calendario). Sin saldo o sin parte anterior, cero.
 */
export function sumaDelSaldoEnLaVentana(
  entrada: EntradaDeFiniquito,
  datos: { ventana: Periodo; meses: Fraccion },
): Fraccion {
  const saldo = saldoQueCubre(entrada);
  if (saldo === null) return CERO;
  const anterior = interseccion(datos.ventana, { desde: datos.ventana.desde, hasta: saldo.fechaDeCorte });
  if (anterior === null) return CERO;
  const diario = por(fraccion(saldo.promedioDiarioDeVacaciones), fraccion(DIAS_DEL_MES));
  return por(diario, por(datos.meses, fraccion(diasDelRango(anterior), diasDelRango(datos.ventana))));
}
