import type { ContextoEmpresa } from '../../../core/compartido/aplicacion/contexto-empresa.js';
import type { PagoDeVacaciones } from '../../dominio/datos-de-novedad.js';
import type { PlanillaDelGoce, SalarioDeLaCondicion } from '../../dominio/vacaciones/reglas-del-goce.js';
import type { Periodo } from '../../dominio/periodos-de-planilla.js';
import type { PlanillaParaLeer } from './puertos-de-calculo.js';

/** La semana de trabajo y los asuetos de una persona, para contar los días de su goce. */
export interface CalendarioDeLaPersona {
  localidadId: string;
  /** La fecha ancla de su grupo de pago. */
  fechaAncla: string;
  asuetos: { fecha: string; medioDia: boolean }[];
}

export interface CalendarioDelGoce {
  /** `null` si la persona no tiene condición vigente el primer día del período. */
  de(trabajadorId: string, periodo: Periodo): Promise<CalendarioDeLaPersona | null>;
}

/** Algo ya anotado que no convive con un goce. */
export interface CruceDelGoce {
  fecha: string;
  tipo: string;
}

export interface ConsultasDeGoces {
  /** Los salarios ordinarios de las condiciones de la persona que rigen en algún día del rango. */
  salarios(trabajadorId: string, rango: Periodo): Promise<SalarioDeLaCondicion[]>;
  /** Los goces, ausencias y trabajo de la persona en el rango, de toda la empresa (sin limitar por alcance). */
  cruces(trabajadorId: string, rango: Periodo): Promise<CruceDelGoce[]>;
  /** ¿La relación que cubre esa fecha ya tiene un finiquito aprobado o pagado? */
  finiquitado(trabajadorId: string, fecha: string): Promise<boolean>;
  /** Las ordinarias calculadas, aprobadas o pagadas que tocan el rango o ya pagaron algo de él, de toda la empresa. */
  ordinarias(trabajadorId: string, rango: Periodo): Promise<OrdinariaDelGoce[]>;
  /** Las ordinarias aprobadas o pagadas que no pagaron los días de ese goce, de la más antigua a la más reciente. */
  queSaltaron(novedadId: string): Promise<{ planillaId: string; numero: number }[]>;
  /** Los finiquitos aprobados o pagados que ya restaron un goce de esa fecha, el último aprobado primero. */
  finiquitos(trabajadorId: string, fecha: string): Promise<string[]>;
}

export type OrdinariaDelGoce = PlanillaDelGoce & { estado: 'calculada' | 'aprobada' | 'pagada' };

/** Un goce ya registrado. */
export interface GoceRegistrado {
  novedadId: string;
  trabajadorId: string;
  primerDia: string;
  ultimoDia: string;
  pago: PagoDeVacaciones;
}

/** Lo que el cálculo de las planillas pregunta de los goces registrados. */
export interface ConsultasDeGocesDelCalculo {
  /** El candado de las personas hasta que termine la transacción: el mismo de registrar y anular un goce. */
  bloquearPersonas(trabajadorIds: string[]): Promise<void>;
  /** Los goces vigentes de las personas que tocan el rango, de toda la empresa. */
  deLasPersonas(trabajadorIds: readonly string[], rango: Periodo): Promise<GoceRegistrado[]>;
  /** Quienes tienen en el rango un goce que se paga en planilla y ninguna planilla de vacaciones calculó. */
  sinPagar(trabajadorIds: readonly string[], rango: Periodo): Promise<Set<string>>;
  /** Los goces «con su sueldo» cuyo complemento ninguna otra planilla tomó, de toda la empresa (PL-COM-e). */
  porCompletar(planillaId: string, trabajadorIds: readonly string[]): Promise<GoceRegistrado[]>;
  /** Los goces «con su sueldo» cuyo complemento tomó esta planilla. */
  completadosEn(planillaId: string): Promise<GoceRegistrado[]>;
  /** Lo que se midió, en centavos, del complemento de cada goce que lleva esta planilla, por su novedad. */
  complementosMedidosEn(planillaId: string): Promise<Map<string, number>>;
  /**
   * Los goces que la planilla de vacaciones mira: los de su grupo que empiezan en su rango y nadie más tomó. Los que se
   * pagan en planilla y los «con su sueldo», que solo dan recibo si les falta complemento.
   */
  porPagar(planilla: PlanillaParaLeer): Promise<GocePorPagar[]>;
  /** Cuántos son en total, sin limitar por alcance de localidad y grupo. */
  contarPorPagar(planilla: PlanillaParaLeer): Promise<number>;
}

/** Una ordinaria aprobada que se calculó antes de registrar el goce. */
export interface OrdinariaAntesDelGoce {
  grupoDePagoId: string;
  desde: string;
  hasta: string;
  fechaDeDevengo: string;
}

export interface ConsultasDeOrdinariasDelGoce {
  /** Las de los grupos de la persona cuyo período toca las semanas del rango, de toda la empresa. */
  ordinariasAntesDelGoce(
    goce: { trabajadorId: string; registradoEn: Date },
    rango: Periodo,
  ): Promise<OrdinariaAntesDelGoce[]>;
}

/** Un goce que la planilla de vacaciones paga, con cuándo se registró. */
export type GocePorPagar = GoceRegistrado & { registradoEn: Date };

/** Las reglas de la empresa sobre el goce (`planilla.vacaciones.*`). */
export interface PoliticaDeGoce {
  gocePartido: 'pedir_motivo' | 'impedir_tercera';
  diarioTrasAumento: 'promedio' | 'el_mayor';
}

export interface PoliticasDeGoce {
  leer(contexto: ContextoEmpresa): Promise<PoliticaDeGoce>;
}
