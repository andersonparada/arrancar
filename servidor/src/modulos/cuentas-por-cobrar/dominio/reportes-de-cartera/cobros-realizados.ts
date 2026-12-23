import { sumar, type ClaseDeCartera, type ClienteDeCartera, type FiltroDeClase } from './cartera-al-corte.js';

/**
 * Un recibo con fecha en el período, o anulado o rechazado dentro de él. Lo aplicado se mide al último día del período
 * o, si se dio de baja en él, al día anterior a la baja. Dinero en centavos.
 */
export interface CobroDelPeriodo extends ClienteDeCartera {
  id: string;
  fecha: string;
  numero: string;
  clase: ClaseDeCartera;
  forma: string;
  medio: string | null;
  cuentaBancariaId: string | null;
  cuentaBancaria: string | null;
  montoCentavos: number;
  retenidoCentavos: number;
  /** Lo aplicado a cargos de cada clase (§24.8-I: cuenta la clase del cargo). */
  aplicadoFormalCentavos: number;
  aplicadoControlCentavos: number;
  devueltoCentavos: number;
  /** La fecha de la anulación o del rechazo. */
  fechaDeBaja: string | null;
  estado: 'vigente' | 'anulado' | 'rechazado';
  motivoDeBaja: string | null;
}

export interface FiltroDelReporteDeCobros {
  desde: string;
  hasta: string;
  clase: FiltroDeClase;
  forma?: string | undefined;
  medio?: string | undefined;
  cuentaBancariaId?: string | undefined;
}

export interface TotalPorConcepto {
  concepto: string | null;
  montoCentavos: number;
}

/** El recibo cuenta en lo cobrado: es del período y al día final seguía vigente. */
export const cuentaEnElPeriodo = (cobro: CobroDelPeriodo, { desde, hasta }: { desde: string; hasta: string }) =>
  cobro.fecha >= desde && cobro.fecha <= hasta && (cobro.fechaDeBaja === null || cobro.fechaDeBaja > hasta);

const sinAplicar = (c: CobroDelPeriodo): number =>
  c.montoCentavos - c.aplicadoFormalCentavos - c.aplicadoControlCentavos - c.devueltoCentavos;

/**
 * La parte del recibo que es de la clase elegida: lo aplicado a documentos de esa clase y, si el recibo es de ella, lo
 * no aplicado y lo devuelto. Así formal más control da «Todas».
 */
export function parteDeLaClase(cobro: CobroDelPeriodo, clase: FiltroDeClase): number {
  if (clase === 'todas') return cobro.montoCentavos;
  const aplicado = clase === 'formal' ? cobro.aplicadoFormalCentavos : cobro.aplicadoControlCentavos;
  return aplicado + (cobro.clase === clase ? sinAplicar(cobro) + cobro.devueltoCentavos : 0);
}

/** Lo retenido es siempre formal (§24.8-C); un recibo sin dinero ni retención queda en su propia clase. */
function esDeLaClaseElegida(cobro: CobroDelPeriodo, clase: FiltroDeClase): boolean {
  if (clase === 'todas' || parteDeLaClase(cobro, clase) > 0) return true;
  if (cobro.retenidoCentavos > 0) return clase === 'formal';
  return cobro.montoCentavos === 0 && cobro.clase === clase;
}

const pasaLosFiltros = (cobro: CobroDelPeriodo, filtro: FiltroDelReporteDeCobros): boolean =>
  (!filtro.forma || cobro.forma === filtro.forma) &&
  (!filtro.medio || cobro.medio === filtro.medio) &&
  (!filtro.cuentaBancariaId || cobro.cuentaBancariaId === filtro.cuentaBancariaId) &&
  esDeLaClaseElegida(cobro, filtro.clase);

/** La fila como se muestra: con la parte de la clase elegida y sin lo que es de la otra. */
function filaDe(cobro: CobroDelPeriodo, clase: FiltroDeClase) {
  const esSuClase = clase === 'todas' || cobro.clase === clase;
  return {
    ...cobro,
    deLaClaseCentavos: parteDeLaClase(cobro, clase),
    retenidoCentavos: clase === 'control' ? 0 : cobro.retenidoCentavos,
    aplicadoFormalCentavos: clase === 'control' ? 0 : cobro.aplicadoFormalCentavos,
    aplicadoControlCentavos: clase === 'formal' ? 0 : cobro.aplicadoControlCentavos,
    devueltoCentavos: esSuClase ? cobro.devueltoCentavos : 0,
  };
}

export type FilaDeCobroRealizado = ReturnType<typeof filaDe>;

function agrupar(cobros: FilaDeCobroRealizado[], concepto: (cobro: CobroDelPeriodo) => string | null) {
  const totales = new Map<string | null, number>();
  for (const cobro of cobros) {
    totales.set(concepto(cobro), (totales.get(concepto(cobro)) ?? 0) + cobro.deLaClaseCentavos);
  }
  return [...totales].map(([nombre, montoCentavos]): TotalPorConcepto => ({ concepto: nombre, montoCentavos }));
}

function totalesDe(cobros: FilaDeCobroRealizado[], clase: FiltroDeClase) {
  const aFavor = (de: ClaseDeCartera) =>
    clase === 'todas' || clase === de
      ? sumar(cobros, (c) => (c.clase === de ? c.deLaClaseCentavos - aplicado(c) - c.devueltoCentavos : 0))
      : 0;
  const aplicado = (c: FilaDeCobroRealizado) => c.aplicadoFormalCentavos + c.aplicadoControlCentavos;
  return {
    cobradoCentavos: sumar(cobros, (c) => c.deLaClaseCentavos),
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

const hayFiltro = ({ clase, forma, medio, cuentaBancariaId }: FiltroDelReporteDeCobros): boolean =>
  clase !== 'todas' || Boolean(forma ?? medio ?? cuentaBancariaId);

/**
 * Cobros realizados (§14.2): lo cobrado en el período y, aparte, los recibos anulados o rechazados dentro de él (también
 * los de períodos anteriores). Uno anulado después del día final sigue contando: anular no cambia el pasado. Lo que los
 * filtros dejan fuera es una sola cifra de lo cobrado.
 */
export function armarCobrosRealizados(todos: readonly CobroDelPeriodo[], filtro: FiltroDelReporteDeCobros) {
  const { desde, hasta, clase } = filtro;
  const delPeriodo = todos.filter((cobro) => cuentaEnElPeriodo(cobro, filtro));
  const elegidos = (lista: readonly CobroDelPeriodo[]) =>
    lista.filter((cobro) => pasaLosFiltros(cobro, filtro)).map((cobro) => filaDe(cobro, clase));
  const cobros = elegidos(delPeriodo);
  const anulados = elegidos(
    todos.filter((c) => c.fechaDeBaja !== null && c.fechaDeBaja >= desde && c.fechaDeBaja <= hasta),
  );
  const totales = totalesDe(cobros, clase);
  const excluidoCentavos = hayFiltro(filtro)
    ? sumar(delPeriodo, (c) => c.montoCentavos) - totales.cobradoCentavos
    : null;
  return { cobros, anulados, totales, excluidoCentavos };
}
