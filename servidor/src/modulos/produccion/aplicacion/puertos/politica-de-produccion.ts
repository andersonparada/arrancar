import type { Operador } from '../../../core/compartido/aplicacion/operador.js';

export interface PoliticaDeProduccion {
  /** Si los sueldos y el gas entran al costo. */
  incluirManoDeObra: boolean;
}

export interface LectorDePoliticaDeProduccion {
  paraEmpresa(operador: Operador): Promise<PoliticaDeProduccion>;
}
