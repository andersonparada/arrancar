import type { ContextoEmpresa } from '../../../core/compartido/aplicacion/contexto-empresa.js';
import type { Periodo } from '../../dominio/periodos-de-planilla.js';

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
  /** Los goces, ausencias y trabajo de la persona en el rango, de toda la empresa (sin limitar por alcance). */
  cruces(trabajadorId: string, rango: Periodo): Promise<CruceDelGoce[]>;
  /** ¿La relación que cubre esa fecha ya tiene un finiquito aprobado o pagado? */
  finiquitado(trabajadorId: string, fecha: string): Promise<boolean>;
}

/** Las reglas de la empresa sobre el goce (`planilla.vacaciones.*`). */
export interface PoliticaDeGoce {
  gocePartido: 'pedir_motivo' | 'impedir_tercera';
  diarioTrasAumento: 'promedio' | 'el_mayor';
}

export interface PoliticasDeGoce {
  leer(contexto: ContextoEmpresa): Promise<PoliticaDeGoce>;
}
