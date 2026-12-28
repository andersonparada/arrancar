import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { InstalacionDto } from '../../dto/instalacion.dto.js';
import type { DependenciasDeInstalaciones } from './dependencias-de-instalaciones.js';

export class ObtenerInstalacion {
  constructor(private readonly dependencias: Pick<DependenciasDeInstalaciones, 'unidadDeTrabajo' | 'consultas'>) {}

  /** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
  ejecutar(operador: Operador, instalacionId: string): Promise<InstalacionDto> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultas.obtener(instalacionId));
  }
}
