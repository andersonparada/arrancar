import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { ReglasDeAprobacion } from '../../dominio/aprobaciones/evaluador-de-aprobacion.js';

/** Lo que dicen las variables `bancos.aprobaciones.*` de la empresa del operador. */
export interface PoliticaDeAprobaciones {
  reglas(operador: Operador): Promise<ReglasDeAprobacion>;
  /** Días tras los que una nota o transferencia aprobada sin la referencia del banco aparece como aviso. */
  diasSinReferencia(operador: Operador): Promise<number>;
}
