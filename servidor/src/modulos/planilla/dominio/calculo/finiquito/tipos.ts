import type { Fraccion } from '../fraccion.js';
import type { AvisoDeRecibo } from '../salida.js';

/**
 * Lo que el finiquito calcula de una relación que terminó (`docs/modulos/diseno-planilla.md` §23.4 y §23.7). Como el
 * resto del motor, el dominio no consulta nada: quien lo llama lee los recibos y las cifras y las pasa como datos planos.
 * Dinero en centavos enteros; días y porcentajes como texto decimal.
 */
export const PRESTACIONES_DE_FINIQUITO = ['aguinaldo', 'bono_14', 'vacaciones'] as const;

export type PrestacionDeFiniquito = (typeof PRESTACIONES_DE_FINIQUITO)[number];

/** Los días de una relación que un recibo pagó, como estaban al calcularlo. */
export interface TramoDeRelacion {
  relacionId: string;
  desde: string;
  hasta: string;
}

/** Un recibo de lo ordinario ya aprobado o pagado de la cadena de antigüedad de la persona. */
export interface ReciboHistorico {
  /** A nombre de qué relación está: lo ganado se reparte entre los días del recibo dentro de ella. */
  relacionId?: string;
  /** Solo si cubre otra relación además o en vez de la suya (`tramosQueCubre`): los días que pagó de cada una. */
  tramosCubiertos?: readonly TramoDeRelacion[];
  desde: string;
  hasta: string;
  /** Salario ordinario (base del aguinaldo y del Bono 14), centavos. */
  baseOrdinaria: number;
  /** Salario ordinario y extraordinario (base del promedio de las vacaciones), centavos. */
  baseVacaciones: number;
  /** Lo ganado por comisiones (con su día de descanso y su asueto); sin él, el recibo no tiene. */
  comision?: number;
  /** Lo pagado por goce de vacaciones en el recibo: está en la base ordinaria y no en la de vacaciones. */
  gozado?: number;
  /** El sueldo y la bonificación voluntaria de la condición que pagó el recibo: lo que bajaría con un goce. */
  sueldo?: number;
  /** Los días pagados del recibo, con los que se reparte ese sueldo. */
  diasPagados?: string;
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
  /**
   * La relación a la que además resta, porque la que pagó empezó cuando el período ya había cerrado. La da la base
   * (`planilla.relacion_que_recibe_lo_posterior`).
   */
  cuentaPara?: string;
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
  /** Días del año de servicio que corría al corte ya gozados por adelantado, en texto decimal; `null`, ninguno. */
  diasGozadosACuenta?: string | null;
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
  /** Días suspendidos declarados hasta el corte, en texto decimal; `null` si nadie los declaró. */
  diasSuspendidosDesdeDic?: string | null;
  diasSuspendidosDesdeJul?: string | null;
}

/**
 * Vacaciones gozadas o compensadas. Las de un recibo traen solo su fecha de fin y sus días; las del goce registrado, además,
 * su primer día, y `dias` son los hábiles.
 */
export interface GoceDeVacaciones {
  hasta: string;
  dias: string;
  /** Primer día del goce: con él se decide si resta, aunque el goce termine después del cese. */
  desde?: string;
  /** Sus días calendario no cuentan en el promedio (su salario no está en la base). */
  saleDeLaVentana?: boolean;
  /** Ya estaba descontado antes de empezar en Arrancar: no resta del derecho. */
  noRestaDelDerecho?: boolean;
}

/** Qué se presume del período anterior de aguinaldo y Bono 14 cuando falta prueba de si se pagó (`planilla.finiquito.periodo_anterior`). */
export const OPCIONES_DE_PERIODO_ANTERIOR = ['ventana_o_historial', 'siempre', 'solo_ventana'] as const;

export type OpcionDePeriodoAnterior = (typeof OPCIONES_DE_PERIODO_ANTERIOR)[number];

/** Una relación de la cadena de antigüedad: la que se liquida y las que enlazan con ella. */
export interface RelacionEnCadena {
  relacionId: string;
  desde: string;
  /** `null` mientras siga vigente. */
  hasta: string | null;
}

/** Un día anotado de la persona: una suspensión o un día que sí se le pagó. */
export interface AnotacionDeFiniquito {
  fecha: string;
  /** Días que abarca desde su fecha, en texto decimal; sin él, uno. */
  cantidad: string | null;
  suspension: boolean;
  /** La suspensión es una incapacidad del IGSS. */
  igss?: boolean;
  /** Ancla de la semana de su grupo de pago: con ella se sabe cuál es el descanso. */
  fechaAncla: string;
}

/** El salario ordinario pactado en la última condición; `null` con destajo. */
export interface SalarioPactado {
  unidad: 'mes' | 'quincena' | 'semana' | 'dia' | 'hora';
  /** Centavos. */
  monto: number;
}

/** El salario mensual de una condición desde su fecha (`null` con jornal, destajo, mixto o por día u hora). */
export interface SalarioDesde {
  desde: string;
  salarioMensual: number | null;
  /** Se paga por sueldo (también el semanal, que no tiene salario mensual). */
  conSueldo?: boolean;
}

export interface ConfiguracionDeFiniquito {
  baseDeAguinaldoYBono14: 'max_vigente_o_promedio' | 'promedio_para_todos';
  periodoAnterior: OpcionDePeriodoAnterior;
  divisorAnual: 360 | 365;
  /** Meses antes de la fecha de fin con los que se promedia el salario de las vacaciones (3 o 12, CT art. 134). */
  mesesDelPromedioDeVacaciones: number;
  /** Días de la semana que se trabajan para ganar el séptimo (`planilla.septimo.dias_de_la_semana`); 6 si no se dice. */
  divisorDelSeptimo?: 5 | 6;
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
  /** Las relaciones de la cadena: sus huecos no cuentan como tiempo laborado. Sin ella, la antigüedad es continua. */
  cadena?: readonly RelacionEnCadena[];
  /** Las suspensiones y los días pagados anotados, para corregir el promedio. */
  anotaciones?: readonly AnotacionDeFiniquito[];
  /** Las fechas de asueto de la persona alrededor de sus incapacidades. */
  asuetos?: readonly string[];
  salarioPactado?: SalarioPactado | null;
  historial: readonly ReciboHistorico[];
  /**
   * Las comisiones que se anotaron en este finiquito, con su día de descanso: entran en los promedios según su fecha,
   * pero no prueban que haya historia (no son recibos).
   */
  delFiniquito?: readonly ReciboHistorico[];
  /** La última condición paga solo comisión. */
  soloComision?: boolean;
  pagos: readonly PagoDePrestacion[];
  goces: readonly GoceDeVacaciones[];
  /** El saldo inicial de la relación, si la empresa lo cargó; solo cuenta cuando no hay recibos desde la antigüedad. */
  saldoInicial?: SaldoInicialDeFiniquito;
  /** Lo provisionado y aún sin pagar por prestación, centavos (informativo). */
  provisionado: Readonly<Record<PrestacionDeFiniquito, number>>;
  configuracion: ConfiguracionDeFiniquito;
  cifras: CifrasDeFiniquito;
  /** El salario mínimo diario de la persona, en centavos: las vacaciones no se pagan por debajo (CT art. 103). */
  pisoDeVacaciones?: Fraccion;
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
