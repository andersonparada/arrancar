import type { TramoDeRelacion } from '../../dominio/calculo/finiquito/tipos.js';
import type { OrdenParaMedir } from '../../dominio/calculo/orden-para-medir.js';
import type { CondicionDeOtraFecha } from '../../dominio/calculo/entrada.js';
import type { ComplementoPagado, SeptimoYaPagado } from '../../dominio/calculo/ya-pagado.js';
import type {
  ConceptoDeCalculo,
  ConfiguracionDeCalculo,
  DescuentoDeCalculo,
  NovedadDeCalculo,
  TramoDeCalculo,
  TrabajadorDeCalculo,
} from '../../dominio/calculo/entrada.js';
import type { PoliticaDeAprobacion } from '../../dominio/aprobacion-de-planilla.js';
import type { FiestaParaAsuetos } from '../../dominio/asuetos-por-fiesta-local.js';
import type { ClaseDeTrabajo, DestinoDelCosto } from '../../dominio/datos-de-puesto.js';
import type { ContextoEmpresa } from '../../../core/compartido/aplicacion/contexto-empresa.js';
import type { TipoDePlanilla } from '../../dominio/datos-de-planilla.js';

/**
 * Qué planilla se lee: su grupo, su período y si es una complementaria (solo toma lo que falta) o un finiquito (su rango
 * son las fechas de fin de las relaciones que liquida; en una de vacaciones, los primeros días de sus goces).
 */
export interface PlanillaParaLeer {
  planillaId: string;
  grupoDePagoId: string;
  tipo: TipoDePlanilla;
  /** Solo en las de Bono 14 y aguinaldo: primer día del período que pagan. */
  periodoDePrestacion?: string | null;
  /** Solo en el resumen de una prestación con el período abierto: hasta qué día se cuenta. */
  corte?: string;
  /** Solo en ese resumen: hasta qué día se miran los cargos a la provisión, si pasa de la fecha de pago. */
  provisionAl?: string;
  desde: string;
  hasta: string;
}

/** Una persona con lo que el cálculo necesita de su ficha, sus tramos de condición y sus novedades. */
export interface PersonaParaCalcular {
  trabajadorId: string;
  /** Cómo se llama la persona (Terceros), para nombrarla en los errores que se corrigen; el finiquito no la trae. */
  nombre?: string;
  relacionId: string;
  /** Los días de cada relación que el recibo paga, si no son solo los de `relacionId` (`tramosQueCubre`). */
  tramosCubiertos?: TramoDeRelacion[] | null;
  /** La condición del último tramo: la que el recibo guarda como foto. */
  condicionId: string;
  grupoDePagoId: string;
  localidadId: string;
  departamentoId: string | null;
  /** Departamento de Guatemala de la localidad (de él sale la circunscripción del mínimo). */
  departamentoCodigo: string | null;
  claseDeTrabajo: ClaseDeTrabajo;
  destinoDelCosto: DestinoDelCosto;
  datosIncompletos: boolean;
  /** Para el aviso de datos incompletos: `dpi`, `nacimiento` o `dpi_nacimiento`. */
  datosQueFaltan?: string | null;
  tramos: TramoDeCalculo[];
  novedades: NovedadDeCalculo[];
  novedadesPrevias: NovedadDeCalculo[];
  /** Las novedades del período que otra planilla ya tomó (solo se leen en una complementaria). */
  novedadesYaTomadas: NovedadDeCalculo[];
  trabajador: Omit<TrabajadorDeCalculo, 'diasSinDocumentoPrevios'>;
  /** Las novedades de monto que entran, con quien las registró (S1). */
  novedadesDeMonto: { id: string; registradaPor: string | null }[];
}

export interface LectorDePersonasDeCalculo {
  /** Las personas de la planilla: con relación y condición del grupo en el período, o con novedades pendientes si complementa. */
  leer(planilla: PlanillaParaLeer, catalogo: readonly ConceptoDeCalculo[]): Promise<PersonaParaCalcular[]>;
  /** Una persona en la planilla, aunque no tenga novedades pendientes; `null` si no está o el usuario no la ve. */
  leerUna(
    planilla: PlanillaParaLeer,
    trabajadorId: string,
    catalogo: readonly ConceptoDeCalculo[],
  ): Promise<PersonaParaCalcular | null>;
  /** Cuántas personas tiene la planilla en total, sin limitar por alcance de localidad y grupo (§10.1). */
  contarTodas(planilla: PlanillaParaLeer): Promise<number>;
}

export interface LectorDeConceptosDeCalculo {
  /** Todos los conceptos de la empresa, con su fórmula ya leída y los conceptos que suman como base. */
  todos(): Promise<ConceptoDeCalculo[]>;
}

/** Lo que las otras planillas ya dicen de una persona y que limita o completa el cálculo. */
export interface AcumuladosDeLaPersona {
  /** Lo aplicado en el mes por otras planillas calculadas o aprobadas, por concepto (centavos). */
  aplicadoEnElMes: Map<string, number>;
  /** Días pagados sin DPI en el año por planillas aprobadas. */
  diasSinDocumentoPrevios: string;
  /** Días de suspensión sin IGSS ya cubiertos por planillas anteriores. */
  diasYaCubiertos: string;
  /** Fecha de la primera novedad ya cubierta de la misma suspensión; `null` si no hay. */
  inicioDeLaSuspension: string | null;
  /** Séptimo, asueto y complementos que planillas aprobadas ya pagaron del período (solo para una complementaria). */
  condicionesDeOtrasFechas: CondicionDeOtraFecha[];
  yaPagado: {
    septimo: Map<string, SeptimoYaPagado>;
    septimoEnVacaciones: Map<string, SeptimoYaPagado>;
    asuetoPorFecha: Map<string, number>;
    asueto: Map<string, number>;
    primerDia: Map<string, number>;
    asuetosEnSuspension: Set<string>;
    complementos: Map<string, ComplementoPagado>;
  };
}

export interface LectorDeAcumulados {
  de(
    planilla: PlanillaParaLeer,
    filtro: { trabajadorIds: string[]; diasDeLaMismaSuspension: number },
  ): Promise<Map<string, AcumuladosDeLaPersona>>;
}

/** Los descuentos programados vigentes de cada persona, con lo que las otras planillas ya descontaron (§3.10). */
/** En un finiquito: la fecha de fin de la relación que se liquida y el corte hasta el que un embargo empieza. */
export interface CorteDelFiniquito {
  fechaDeFin: string;
  notificadosHasta: string;
}

export interface LectorDeDescuentosDeCalculo {
  /** Las órdenes de embargo que cuentan al medir lo que está en disputa, también las cerradas (§43.5). */
  ordenesDeEmbargo(planilla: PlanillaParaLeer, trabajadorIds: string[]): Promise<Map<string, OrdenParaMedir[]>>;
  /**
   * Sin `finiquito`, los descuentos que empezaron hasta el fin de la planilla; con él, los que entran a la liquidación de
   * una relación según su clase y cuándo nació la deuda (PL-8f).
   */
  de(
    planilla: PlanillaParaLeer,
    trabajadorIds: string[],
    finiquito?: CorteDelFiniquito,
  ): Promise<Map<string, DescuentoDeCalculo[]>>;
}

/** Una fiesta local activa que paga la planilla como asueto, con su localidad. */
export interface FiestaDeLaLocalidad extends FiestaParaAsuetos {
  localidadId: string;
}

export interface LectorDeFiestas {
  activasDe(localidadIds: string[]): Promise<FiestaDeLaLocalidad[]>;
}

/** Lo que la configuración de la empresa fija para calcular (§10.4). */
export interface PoliticaDeCalculo {
  configuracion: ConfiguracionDeCalculo;
  /** Cuántos días hacia atrás cuentan como la misma suspensión sin IGSS (`planilla.suspension.dias_de_la_misma_suspension`). */
  diasDeLaMismaSuspension: number;
}

/** Las reglas de la empresa para aprobar y anular una planilla. */
export interface PoliticaDeAprobacionLeida extends PoliticaDeAprobacion {
  /** Si se propone repartir por horas las unidades de un medio asueto que nadie separó (PL-MED). */
  repartoDeLaTarde: 'por_horas' | 'sin_propuesta';
  /** Pedir un motivo cuando quedan días sin anotar. */
  exigirMotivoDiasSinAnotar: boolean;
  /** Pedir un motivo cuando van personas sin afiliar al IGSS. */
  exigirMotivoSinIgss: boolean;
  /** Pedir un motivo cuando lo pagado de aguinaldo o Bono 14 pasa de lo que corresponde. */
  exigirMotivoPrestacionDeMas: boolean;
  exigirMotivoDatosIncompletos: boolean;
  /** Qué hacer con un asueto pagado que todavía no llega. */
  asuetoPorVenir: 'avisar' | 'pedir_motivo' | 'impedir';
  /** Cuántas semanas atrás se mira para saber si un fin de semana se trabaja. */
  semanasDeFinDeSemana: number;
  /** Aprobar o anular exige el período contable abierto. */
  exigirPeriodoAbierto: boolean;
}

export interface PoliticasDeLaPlanilla {
  paraCalcular(contexto: ContextoEmpresa): Promise<PoliticaDeCalculo>;
  paraAprobar(contexto: ContextoEmpresa): Promise<PoliticaDeAprobacionLeida>;
}
