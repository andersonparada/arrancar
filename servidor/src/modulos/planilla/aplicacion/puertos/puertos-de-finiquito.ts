import type { ContextoEmpresa } from '../../../core/compartido/aplicacion/contexto-empresa.js';
import type {
  AnotacionDeFiniquito,
  ConfiguracionDeFiniquito,
  GoceDeVacaciones,
  PagoDePrestacion,
  PrestacionDeFiniquito,
  ReciboHistorico,
  RelacionEnCadena,
  SaldoInicialDeFiniquito,
} from '../../dominio/calculo/finiquito/tipos.js';
import type { LineaDeProvision } from '../../dominio/calculo/finiquito/provisionado.js';
import type { NovedadDeCalculo } from '../../dominio/calculo/entrada.js';
import type {
  ClaseDeTrabajo,
  DestinoDelCosto,
  Jornada,
  TipoDeContrato,
  TipoDePago,
  UnidadDelSalario,
} from '../../dominio/datos-de-puesto.js';
import type { CausaDeFin, ModalidadDelPlazo } from '../../dominio/datos-de-relacion.js';
import type { ActividadDeSalarioMinimo } from '../../dominio/salario-minimo.js';
import type { PlanillaParaLeer } from './puertos-de-calculo.js';

/** Lo de una condición de la relación que fija su salario, con la fecha desde la que rige. */
export interface CondicionDeSalario {
  vigenteDesde: string;
  tipoDePago: TipoDePago;
  unidadDelSalario: UnidadDelSalario | null;
  /** Centavos; nulo en el destajo. */
  salarioBase: number | null;
}

/** Una relación que terminó dentro del rango de la planilla de finiquito, con lo de su última condición. */
export interface RelacionPorLiquidar {
  trabajadorId: string;
  relacionId: string;
  /** La última condición: la que el recibo guarda como foto. */
  condicionId: string;
  grupoDePagoId: string;
  localidadId: string;
  departamentoId: string | null;
  claseDeTrabajo: ClaseDeTrabajo;
  destinoDelCosto: DestinoDelCosto;
  datosIncompletos: boolean;
  fechaDeInicio: string;
  antiguedadDesde: string;
  fechaDeFin: string;
  causaDeFin: CausaDeFin;
  tipoDeContrato: TipoDeContrato;
  modalidadDelPlazo: ModalidadDelPlazo | null;
  fechaDeFinEstimada: string | null;
  /** Un contrato a plazo en una labor permanente o seguido de novedades pasado su plazo se tiene por indefinido (CT art. 26). */
  posibleContratoIndefinido: boolean;
  /** Otra relación de la misma persona terminó y nunca tuvo finiquito. */
  relacionAnteriorSinFiniquito: boolean;
  tipoDePago: TipoDePago;
  unidadDelSalario: UnidadDelSalario | null;
  /** Centavos; nulo en el destajo. */
  salarioBase: number | null;
  actividad: ActividadDeSalarioMinimo;
  /** La jornada de la última condición: con ella se lleva a salario diario la tarifa por hora y se prorratea la parcial. */
  jornada?: Jornada;
  horasSemanales?: string | null;
  /** Todas las condiciones de la relación, de la más antigua a la más reciente: cada período se mide con la que le rigió. */
  condiciones: CondicionDeSalario[];
  /**
   * Las condiciones de las relaciones anteriores de la misma cadena de antigüedad (§23.7.4), de la más antigua a la más
   * reciente: miden los períodos cerrados que caen antes de esta relación (§26.2, decisión 3).
   */
  condicionesDeLaCadena: CondicionDeSalario[];
  /** Las relaciones de la cadena de antigüedad, contándose ella; sin ellas, la antigüedad es continua. */
  cadena?: RelacionEnCadena[];
  /** La última condición tiene asignado el concepto ISR (la retención de la persona se calcula fuera del finiquito). */
  conceptoIsrEnLaCondicion: boolean;
  /** La última condición paga Aguinaldo o Bono 14 como concepto fijo: no lleva período de prestación y el finiquito no lo cuenta. */
  prestacionFijaEnLaCondicion: boolean;
  afiliadoIgss: boolean;
  /** La persona es madre (embarazo o lactancia): su terminación puede tener inamovilidad (CT art. 151 c, P-44). */
  esMadre: boolean;
}

/** Un pago de aguinaldo o Bono 14 hecho desde una relación, por el primer día de su período. */
export interface PagoDeRelacion {
  relacionId: string;
  periodo: string;
}

/** Quiénes terminaron dentro del rango y qué novedades de monto esperan al finiquito. */
export interface LectorDeRelacionesPorLiquidar {
  /** Las relaciones terminadas con fecha de fin en el rango, de ese grupo, sin finiquito vigente en otra planilla. */
  leer(planilla: PlanillaParaLeer): Promise<RelacionPorLiquidar[]>;
  /** Cuántas hay en total, sin limitar por alcance de localidad y grupo (§10.1). */
  contarTodas(planilla: PlanillaParaLeer): Promise<number>;
  /** Las novedades de monto vigentes que ninguna otra planilla tomó, hasta la fecha de fin de cada persona. */
  novedadesDeMonto(planilla: PlanillaParaLeer, trabajadorIds: string[]): Promise<Map<string, NovedadDeFiniquito[]>>;
  /**
   * La relación a la que cuenta cada pago, en el mismo orden: otra solo si la que paga empezó cuando el período ya había
   * cerrado (`planilla.relacion_que_recibe_lo_posterior`, el único lugar de la regla); si no, `null`.
   */
  recibenLoPosterior(pagos: readonly PagoDeRelacion[]): Promise<(string | null)[]>;
}

/** Una novedad de monto con quien la registró (S1). */
export interface NovedadDeFiniquito extends NovedadDeCalculo {
  registradaPor: string | null;
}

/** Lo que las otras planillas ya dicen de la persona: recibos, pagos de prestaciones, goces y lo provisionado. */
export interface HistorialDeLaPersona {
  recibos: ReciboHistorico[];
  /** Con la fecha del recibo (`hasta`) para recortar por la cadena de antigüedad. */
  pagos: (PagoDePrestacion & { hasta: string; relacionId?: string })[];
  goces: (GoceDeVacaciones & { relacionId?: string })[];
  /** Las suspensiones y los días pagados anotados de toda la persona. */
  anotaciones?: AnotacionDeFiniquito[];
  /** Los asuetos de los años en que tuvo incapacidades: entre dos días de una, no la cortan. */
  asuetos?: string[];
  /** Las provisiones y lo que las cancela, de toda la persona; el armador las recorta a la cadena de antigüedad. */
  provisiones: (LineaDeProvision & { relacionId?: string })[];
  /**
   * Lo provisionado de toda la cadena de antigüedad por prestación, de la función única `planilla.saldos_de_provision`
   * (la misma del cargo a la provisión y de la cuadratura). Si viene, el armador la usa tal cual.
   */
  provisionado?: Record<PrestacionDeFiniquito, number>;
  /** Lo provisionado al corte del saldo inicial, por prestación (entra solo si el saldo entra a la cadena). */
  provisionesDelSaldo?: Record<PrestacionDeFiniquito, number>;
  /** Lo que la empresa declaró de la relación anterior al sistema (`planilla.saldos_iniciales`), sin limitar por alcance. */
  saldoInicial?: SaldoInicialDeFiniquito;
}

/** Lo que impide liquidar a una persona hoy (§23.4.2). */
export interface PendientesDeLaPersona {
  /** Novedades vigentes (no de monto) hasta su fecha de fin que ninguna planilla aprobada tomó. */
  novedades: number;
  /** Recibos suyos en una planilla en borrador o calculada. */
  recibosSinAprobar: number;
  /** La ordinaria del grupo que contiene su fecha de fin no está aprobada (o no existe). */
  ordinariaSinAprobar: boolean;
  /** Días de cuadrilla hasta su fecha de fin sin precio, sin cantidad, sin labor o por revisar: aún sin novedad. */
  diasSinCompletar: number;
}

export interface LectorDeHistorialDeFiniquito {
  /** Con `relacionIds`, lo provisionado es el de esa relación (una persona puede liquidar dos en la misma planilla). */
  historial(
    planillaId: string,
    trabajadorIds: string[],
    relacionIds?: string[],
  ): Promise<Map<string, HistorialDeLaPersona>>;
  pendientes(
    planilla: PlanillaParaLeer,
    personas: readonly { trabajadorId: string; fechaDeFin: string }[],
  ): Promise<Map<string, PendientesDeLaPersona>>;
  /** Las personas a quienes se les debe un reintegro de un descuento vigente que entra en esa relación. */
  conReintegroPorPagar(personas: readonly { trabajadorId: string; fechaDeFin: string }[]): Promise<Set<string>>;
  nombres(trabajadorIds: readonly string[]): Promise<Map<string, string>>;
}

/** Las reglas de la empresa para liquidar (`planilla.finiquito.*` y `planilla.vacaciones.*`). */
export interface PoliticaDeFiniquito extends Omit<ConfiguracionDeFiniquito, 'mesesDelPromedioDeVacaciones'> {
  habilitado: boolean;
  prestaciones: readonly PrestacionDeFiniquito[];
  empresaAgricola: 'si' | 'no' | 'segun_condicion';
  /** `planilla.septimo.comision_con_sueldo`; sin él, encendido. */
  comisionConSueldo?: boolean;
}

export interface PoliticasDeFiniquito {
  leer(contexto: ContextoEmpresa): Promise<PoliticaDeFiniquito>;
}
