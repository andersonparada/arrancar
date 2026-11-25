import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { ReglasDeAprobacion } from '../../dominio/aprobaciones/evaluador-de-aprobacion.js';

/** Lo que dicen las variables `bancos.aprobaciones.*` de la empresa del operador. */
export interface PoliticaDeAprobaciones {
  reglas(operador: Operador): Promise<ReglasDeAprobacion>;
}
