import {
  esDeLaClase,
  sumar,
  type ClaseDeCartera,
  type ClienteDeCartera,
  type FiltroDeClase,
} from './cartera-al-corte.js';

/** Un recibo con fecha en el período, o anulado o rechazado dentro de él, visto a la fecha final. Dinero en centavos. */
export interface CobroDelPeriodo extends ClienteDeCartera {
  id: string;
  fecha: string;
  numero: string;
  clase: ClaseDeCartera;
  forma: string;
  medio: string | null;
  cuentaBancaria: string | null;
  montoCentavos: number;
  retenidoCentavos: number;
  /** Lo aplicado a cargos de cada clase, al día final (§24.8-I: cuenta la clase del cargo). */
  aplicadoFormalCentavos: number;
  aplicadoControlCentavos: number;
  devueltoCentavos: number;
  /** La fecha de la anulación o del rechazo. */
  fechaDeBaja: string | null;
  estado: 'vigente' | 'anulado' | 'rechazado';
  motivoDeBaja: string | null;
}

export interface TotalPorConcepto {
  concepto: string | null;
  montoCentavos: number;
}

/** El recibo cuenta en lo cobrado: es del período y al día final seguía vigente. */
export const cuentaEnElPeriodo = (cobro: CobroDelPeriodo, { desde, hasta }: { desde: string; hasta: string }) =>
  cobro.fecha >= desde && cobro.fecha <= hasta && (cobro.fechaDeBaja === null || cobro.fechaDeBaja > hasta);

function agrupar(cobros: CobroDelPeriodo[], concepto: (cobro: CobroDelPeriodo) => string | null): TotalPorConcepto[] {
  const totales = new Map<string | null, number>();
  for (const cobro of cobros) {
    totales.set(concepto(cobro), (totales.get(concepto(cobro)) ?? 0) + cobro.montoCentavos);
  }
  return [...totales].map(([nombre, montoCentavos]) => ({ concepto: nombre, montoCentavos }));
}

const sinAplicar = (c: CobroDelPeriodo): number =>
  c.montoCentavos - c.aplicadoFormalCentavos - c.aplicadoControlCentavos - c.devueltoCentavos;

function totalesDe(cobros: CobroDelPeriodo[]) {
  const aFavor = (clase: ClaseDeCartera) => sumar(cobros, (c) => (c.clase === clase ? sinAplicar(c) : 0));
  return {
    cobradoCentavos: sumar(cobros, (c) => c.montoCentavos),
    retenidoCentavos: sumar(cobros, (c) => c.retenidoCentavos),
    aplicadoFormalCentavos: sumar(cobros, (c) => c.aplicadoFormalCentavos),
    aplicadoControlCentavos: sumar(cobros, (c) => c.aplicadoControlCentavos),
    devueltoCentavos: sumar(cobros, (c) => c.devueltoCentavos),
    saldoAFavorFormalCentavos: aFavor('formal'),
    saldoAFavorControlCentavos: aFavor('control'),
    porForma: agrupar(cobros, (c) => c.forma),
    porMedio: agrupar(cobros, (c) => c.medio),
    porCuentaBancaria: agrupar(cobros, (c) => c.cuentaBancaria),
  };
}

/**
 * Cobros realizados (§14.2): lo cobrado en el período y, aparte, los recibos anulados o rechazados dentro de él (también
 * los de períodos anteriores). Uno anulado después del día final sigue contando: anular no cambia el pasado.
 */
export function armarCobrosRealizados(
  todos: readonly CobroDelPeriodo[],
  { desde, hasta, clase }: { desde: string; hasta: string; clase: FiltroDeClase },
) {
  const delPeriodo = todos.filter((cobro) => cuentaEnElPeriodo(cobro, { desde, hasta }));
  const cobros = delPeriodo.filter((cobro) => esDeLaClase(clase, cobro.clase));
  const anulados = todos.filter(
    (c) => esDeLaClase(clase, c.clase) && c.fechaDeBaja !== null && c.fechaDeBaja >= desde && c.fechaDeBaja <= hasta,
  );
  const excluidoCentavos = sumar(delPeriodo, (c) => (esDeLaClase(clase, c.clase) ? 0 : c.montoCentavos));
  return { cobros, anulados, totales: totalesDe(cobros), excluidoCentavos };
}
