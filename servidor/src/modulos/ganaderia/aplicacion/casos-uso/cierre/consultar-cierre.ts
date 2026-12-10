import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { EstadoDelCierreDto } from '../../dto/cierre.dto.js';
import { estadoDelCierre, type DependenciasDelCierre } from './dependencias-del-cierre.js';

type Lectura = Pick<DependenciasDelCierre, 'unidadDeTrabajo' | 'cierres'>;

export class ConsultarCierre {
  constructor(private readonly dependencias: Lectura) {}

  /** La fecha de cierre vigente de la empresa y su historial, del más reciente al más antiguo. */
  ejecutar(operador: Operador): Promise<EstadoDelCierreDto> {
    const { unidadDeTrabajo, cierres } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => estadoDelCierre(cierres));
  }
}
