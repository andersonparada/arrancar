import type { ContextoEmpresa } from '../../../core/compartido/aplicacion/contexto-empresa.js';

/** Las elecciones de la empresa sobre el día corto. */
export interface PoliticasDelDiaCorto {
  /** `true`: por hora no se completa el día, solo lo protege el mínimo (nunca con el complemento apagado). */
  porHoraSoloMinimo(operador: ContextoEmpresa): Promise<boolean>;
  quienDice(operador: ContextoEmpresa): Promise<'caporal' | 'oficina'>;
}
