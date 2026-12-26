import type { ContextoEmpresa } from '../../../core/compartido/aplicacion/contexto-empresa.js';

/** Las elecciones de la empresa sobre el día corto. */
export interface PoliticasDelDiaCorto {
  /** `true`: por hora no se completa el día, solo lo protege el mínimo (nunca con el complemento apagado). */
  porHoraSoloMinimo(operador: ContextoEmpresa): Promise<boolean>;
  quienDice(operador: ContextoEmpresa): Promise<'caporal' | 'oficina'>;
  /** Las horas extra del día corto esperan el límite semanal. */
  extraDesdeElLimite(operador: ContextoEmpresa): Promise<boolean>;
  /** Horas ordinarias de la semana. */
  limiteSemanal(operador: ContextoEmpresa): Promise<number>;
  /** Con cuántos sábados seguidos pidiendo salir antes se avisa que ya puede ser costumbre. */
  sabadosParaAvisar(operador: ContextoEmpresa): Promise<number>;
}
