import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { EnlacesDeLaboresDto } from '../../dto/enlaces-de-labores.dto.js';
import { conCultivos, type DependenciasDeLabores } from './dependencias-de-labores.js';

export class VerEnlacesDeLabores {
  constructor(private readonly dependencias: DependenciasDeLabores) {}

  /** Si hay que preguntar «¿En qué se trabaja?», con las labores de Cultivos libres y las ya enlazadas. */
  ejecutar(operador: Operador): Promise<EnlacesDeLaboresDto> {
    const { unidadDeTrabajo, cultivos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      if (!(await conCultivos(this.dependencias, operador))) return { preguntar: false, libres: [], enlazadas: [] };
      const { seDice, libres, enlazados } = await cultivos.enlaces(operador);
      return { preguntar: seDice, libres, enlazadas: enlazados };
    });
  }
}
