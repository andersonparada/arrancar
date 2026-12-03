import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { Especie } from '../../dominio/especies.js';

/** Lo que Ganadería lee de la configuración por niveles (empresa, instalación). */
export interface ConfiguracionDeGanaderia {
  /** Las especies que la empresa configuró como suyas (aún sin filtrar por lo que el sistema sabe manejar). */
  especiesHabilitadas(operador: Operador): Promise<Especie[]>;
}
