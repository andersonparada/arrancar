import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { FiltrosDePlantaciones, PlantacionDto } from '../../dto/plantacion.dto.js';
import type { ConsultasPlantaciones } from '../../puertos/repositorio-plantaciones.js';

export class ListarPlantaciones {
  constructor(private readonly dependencias: { unidadDeTrabajo: UnidadDeTrabajo; consultas: ConsultasPlantaciones }) {}

  ejecutar(operador: Operador, filtros: FiltrosDePlantaciones = {}): Promise<PlantacionDto[]> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultas.listar(filtros));
  }
}
