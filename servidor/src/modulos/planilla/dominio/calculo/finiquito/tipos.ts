import type { AvisoDeRecibo } from '../salida.js';

/**
 * Lo que el finiquito calcula de una relación que terminó (`docs/modulos/diseno-planilla.md` §23.4 y §23.7). Como el
 * resto del motor, el dominio no consulta nada: quien lo llama lee los recibos y las cifras y las pasa como datos planos.
 * Dinero en centavos enteros; días y porcentajes como texto decimal.
 */
export const PRESTACIONES_DE_FINIQUITO = ['aguinaldo', 'bono_14', 'vacaciones'] as const;

export type PrestacionDeFiniquito = (typeof PRESTACIONES_DE_FINIQUITO)[number];

/** Un recibo de lo ordinario ya aprobado o pagado de la cadena de antigüedad de la persona. */
export interface ReciboHistorico {
  desde: string;
  hasta: string;
  /** Salario ordinario (base del aguinaldo y del Bono 14), centavos. */
  baseOrdinaria: number;
  /** Salario ordinario y extraordinario (base del promedio de las vacaciones), centavos. */
  baseVacaciones: number;
}

/** Lo que ya se pagó del aguinaldo o del Bono 14 de un período, por cualquier relación de la cadena. */
export interface PagoDePrestacion {
  prestacion: 'aguinaldo' | 'bono_14';
  /** Primer día del período (1 de diciembre o 1 de julio). */
  periodo: string;
  monto: number;
  /** Se pagó con un concepto fijo de la condición (no con una novedad de monto); la constancia lo muestra aparte (§26.6). */
  porCondicion?: boolean;
  /** Lo declaró la empresa en el saldo inicial de la relación; la constancia lo muestra aparte (§26.7). */
  porSaldoInicial?: boolean;
  /** El último día del recibo que lo pagó; sin él, el pago es de la liquidación misma (después de cualquier corte). */
  hasta?: string;
}

/**
 * Lo que la empresa declaró de una relación anterior al sistema (`planilla.saldos_iniciales`, PL-13): lo que el finiquito
 * no puede sacar de recibos que no existen (`docs/modulos/diseno-planilla.md` §23.4.3, §26.7). Dinero en centavos.
 */
export interface SaldoInicialDeFiniquito {
  /** El día anterior al inicio de la empresa en el sistema: lo anterior sale de aquí, lo posterior de los recibos. */
  fechaDeCorte: string;
  /** Días de vacaciones de años anteriores sin gozar al corte, en texto decimal. */
  diasDeVacacionesPendientes: string;
  /** Lo ya pagado del período de aguinaldo o de Bono 14 que corría al corte. */
  aguinaldoPagadoDelPeriodo: number;
  bono14PagadoDelPeriodo: number;
  /** Lo que se debía al corte del período inmediato anterior al que corría. */
  aguinaldoPendientePeriodoAnterior: number;
  bono14PendientePeriodoAnterior: number;
  /** Lo ordinario devengado desde el 1 de diciembre y desde el 1 de julio hasta el corte (base de la parte anterior). */
  ordinarioDesdeDic: number;
  ordinarioDesdeJul: number;
  /** El promedio diario de vacaciones al corte, para la parte de la ventana del art. 134 anterior a él. */
  promedioDiarioDeVacaciones: number;
}

/** Vacaciones gozadas pagadas en un recibo (fecha de fin del recibo y días). */
export interface GoceDeVacaciones {
  hasta: string;
  dias: string;
}

/** Qué se presume del período anterior de aguinaldo y Bono 14 cuando falta prueba de si se pagó (`planilla.finiquito.periodo_anterior`). */
export const OPCIONES_DE_PERIODO_ANTERIOR = ['ventana_o_historial', 'siempre', 'solo_ventana'] as const;

export type OpcionDePeriodoAnterior = (typeof OPCIONES_DE_PERIODO_ANTERIOR)[number];

/** El salario mensual de una condición desde su fecha (`null` con jornal, destajo, mixto o por día u hora). */
export interface SalarioDesde {
  desde: string;
  salarioMensual: number | null;
}

export interface ConfiguracionDeFiniquito {
  baseDeAguinaldoYBono14: 'max_vigente_o_promedio' | 'promedio_para_todos';
  periodoAnterior: OpcionDePeriodoAnterior;
  divisorAnual: 360 | 365;
  /** Meses antes de la fecha de fin con los que se promedia el salario de las vacaciones (3 o 12, CT art. 134). */
  mesesDelPromedioDeVacaciones: number;
}

/** Las cifras de la ley vigentes en la fecha de fin, en texto. */
export interface CifrasDeFiniquito {
  aguinaldoPct: string;
  bono14Pct: string;
  vacacionesDiasPorAnio: string;
  /** Cuántos períodos anteriores al en curso se reclaman a lo sumo (CT art. 264: prescripción de 2 años). */
  periodosAnterioresMaximos: string;
}

export interface EntradaDeFiniquito {
  fechaDeFin: string;
  /** De dónde corre la antigüedad: los períodos y las vacaciones no cuentan antes. */
  antiguedadDesde: string;
  prestaciones: readonly PrestacionDeFiniquito[];
  /** Salario mensual de la última condición con sueldo por mes o quincena (centavos); `null` con jornal, destajo o mixto. */
  salarioMensualVigente: number | null;
  /**
   * Los salarios de las condiciones de la relación, de la más antigua a la más reciente: un período ya cerrado se mide con
   * el salario que regía a su último día, no con el de hoy (Decreto 42-92 art. 2). Vacío: rige siempre el vigente.
   */
  salariosPorFecha: readonly SalarioDesde[];
  historial: readonly ReciboHistorico[];
  pagos: readonly PagoDePrestacion[];
  goces: readonly GoceDeVacaciones[];
  /** El saldo inicial de la relación, si la empresa lo cargó; solo cuenta cuando no hay recibos desde la antigüedad. */
  saldoInicial?: SaldoInicialDeFiniquito;
  /** Lo provisionado y aún sin pagar por prestación, centavos (informativo). */
  provisionado: Readonly<Record<PrestacionDeFiniquito, number>>;
  configuracion: ConfiguracionDeFiniquito;
  cifras: CifrasDeFiniquito;
}

export type MetodoDeComputo = 'salario_vigente' | 'promedio' | 'doceava';

/** El cálculo de una prestación de un período: queda en `planilla.computos_de_finiquito`. */
export interface ComputoDeFiniquito {
  prestacion: PrestacionDeFiniquito;
  /** Primer día del período de aguinaldo o Bono 14; `null` con vacaciones. */
  periodoDePrestacion: string | null;
  computoDesde: string;
  computoHasta: string;
  /** Días calendario con dos decimales. */
  diasComputados: string;
  ventanaDesde: string;
  ventanaHasta: string;
  metodo: MetodoDeComputo;
  /** Σ de la base de la ventana, centavos. */
  baseDeLaVentana: number;
  /** Lo que sirvió de base: el monto del período antes del porcentaje (aguinaldo, Bono 14) o el diario (vacaciones). */
  salarioUsado: number;
  /** El otro candidato del `max` (solo con sueldo fijo); `null` si no hubo con quién comparar. */
  salarioAlternativo: number | null;
  divisorAnual: 360 | 365;
  diasDeDerecho: string | null;
  diasGozados: string | null;
  diasPendientesIniciales: string | null;
  calculado: number;
  yaPagado: number;
  monto: number;
  provisionado: number;
  /** Los valores de la ley que se usaron (foto). */
  parametros: Record<string, string | number | boolean>;
}

export interface ResultadoDeFiniquito {
  computos: ComputoDeFiniquito[];
  avisos: AvisoDeRecibo[];
}
