import type { Operador } from '../../../core/compartido/aplicacion/operador.js';

/** Lo que hace falta para preguntar una sola vez si los sueldos y el gas entran al costo. */
export interface PreguntaDeCostos {
  /** La respuesta solo cambia algo en la contabilidad si la cuenta la lleva. */
  llevaContabilidad(operador: Operador): Promise<boolean>;
  /** Si la empresa ya tiene un valor propio, lo haya contestado ella o fijado soporte. */
  contestada(operador: Operador): Promise<boolean>;
  /** Hasta el fin de la transacción, para que dos respuestas a la vez no se pisen. */
  bloquear(operador: Operador): Promise<void>;
  /** Guarda solo esa variable, con su motivo y su rastro. */
  guardar(operador: Operador, incluir: boolean): Promise<void>;
}
