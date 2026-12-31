import type { ComputoDeFiniquito, PrestacionDeFiniquito } from '../../dominio/calculo/finiquito/tipos.js';

/** El detalle de una prestación del finiquito como lo ve la pantalla: el dinero en texto con dos decimales. */
export interface ComputoDeFiniquitoDto {
  reciboId: string;
  prestacion: PrestacionDeFiniquito;
  periodoDePrestacion: string | null;
  computoDesde: string;
  computoHasta: string;
  diasComputados: string;
  ventanaDesde: string;
  ventanaHasta: string;
  metodo: ComputoDeFiniquito['metodo'];
  baseDeLaVentana: string;
  salarioUsado: string;
  salarioAlternativo: string | null;
  divisorAnual: number;
  diasDeDerecho: string | null;
  diasGozados: string | null;
  diasPendientesIniciales: string | null;
  calculado: string;
  yaPagado: string;
  /** La parte de lo ya pagado que salió de un concepto fijo de la condición (aguinaldo y Bono 14). */
  yaPagadoPorCondicion: string;
  /** La fecha del corte del saldo inicial declarado que entró en este cómputo; `null` si no lo usó (§26.7). */
  saldoInicialAl: string | null;
  /** La parte de lo ya pagado que viene del saldo inicial. */
  yaPagadoPorSaldoInicial: string;
  /** Lo que el saldo inicial declaraba pendiente de un período anterior al corte y se liquida aquí. */
  pendienteDelSaldoInicial: string;
  /** El período ya estaba cerrado al corte del saldo inicial: solo vale lo que la empresa declaró pendiente (§26.7). */
  cerradoAlCorte: boolean;
  /** Los días de vacaciones pendientes que declaraba el saldo inicial. */
  diasDelSaldoInicial: string | null;
  /** Los días que el saldo inicial declaraba ya gozados por adelantado; `null` si no los hubo. */
  diasACuentaDelSaldoInicial: string | null;
  /** Vacaciones ya gozadas que se cargaron a años de servicio cumplidos; `null` si ninguna. */
  diasGozadosDeAniosCumplidos?: string | null;
  /** En las vacaciones, los días que se pagan; `null` en aguinaldo y Bono 14. */
  diasPagados: string | null;
  /** A quien gana comisión y tiene años pendientes: la cuenta año por año; nula si todo va con un solo diario. */
  cuentaPorAnio: string | null;
  /** Los días suspendidos que se sacaron del promedio; `null` si no hubo o no se corrigió. */
  diasSuspendidos: number | null;
  /** De cuántos días de relación salieron los suspendidos; `null` cuando lo anterior lo es. */
  diasDelPromedio: number | null;
  /** Los días suspendidos del período con cualquier método, hayan cambiado o no la cifra; `null` si no se guardaron. */
  suspendidosDelPeriodo: number | null;
  /** Nadie había declarado los días suspendidos hasta el corte del saldo inicial. */
  suspensionPorDeclarar: boolean;
  monto: string;
  provisionado: string;
}

const DINERO_DEL_COMPUTO = [
  'baseDeLaVentana',
  'salarioUsado',
  'salarioAlternativo',
  'calculado',
  'yaPagado',
  'yaPagadoPorCondicion',
  'yaPagadoPorSaldoInicial',
  'pendienteDelSaldoInicial',
  'monto',
  'provisionado',
  // La cuenta año por año lleva los diarios.
  'cuentaPorAnio',
] as const;

type DineroDelComputo = (typeof DINERO_DEL_COMPUTO)[number];

/** El cómputo como lo ve quien no tiene `planilla.montos.ver`: el dinero sale en `null`; los días y las fechas, no. */
export type ComputoDeFiniquitoVisible = Omit<ComputoDeFiniquitoDto, DineroDelComputo> & {
  [campo in DineroDelComputo]: string | null;
};

/** El único lugar donde se decide qué cifras de un cómputo ve cada quien. */
export function proyectarMontosDeComputo(
  computo: ComputoDeFiniquitoDto,
  vista: { verMontos: boolean },
): ComputoDeFiniquitoVisible {
  if (vista.verMontos) return computo;
  const sinDinero: Partial<Record<DineroDelComputo, null>> = {};
  for (const campo of DINERO_DEL_COMPUTO) sinDinero[campo] = null;
  return { ...computo, ...sinDinero } as ComputoDeFiniquitoVisible;
}
