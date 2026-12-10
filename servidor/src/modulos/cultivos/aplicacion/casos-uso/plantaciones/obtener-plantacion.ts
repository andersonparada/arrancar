import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { PlantacionDto } from '../../dto/plantacion.dto.js';
import type { ConsultasPlantaciones } from '../../puertos/repositorio-plantaciones.js';

export class ObtenerPlantacion {
  constructor(private readonly dependencias: { unidadDeTrabajo: UnidadDeTrabajo; consultas: ConsultasPlantaciones }) {}

  /** @throws RecursoNoEncontrado si no existe o el operador no la ve. */
  ejecutar(operador: Operador, plantacionId: string): Promise<PlantacionDto> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultas.obtener(plantacionId));
  }
}
