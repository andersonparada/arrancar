import type { Operador } from '../../../core/compartido/aplicacion/operador.js';

/** Lo que una empresa ya registró con efecto real y que impide convertirla en una de práctica. */
export interface ActividadFiscal {
  /** Los nombres de lo que hay («documentos del libro de ventas»); vacío si no hay nada. */
  describir(operador: Operador): Promise<string[]>;
}
