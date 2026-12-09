import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { FilaDePlantacionDto } from '../../dto/plantacion.dto.js';
import type { ConsultasPlantaciones } from '../../puertos/repositorio-plantaciones.js';

/** Las plantaciones para el Excel: una fila por parcela. */
export class ListarFilasDePlantaciones {
  constructor(private readonly dependencias: { unidadDeTrabajo: UnidadDeTrabajo; consultas: ConsultasPlantaciones }) {}

  ejecutar(operador: Operador): Promise<FilaDePlantacionDto[]> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultas.filasParaExcel());
  }
}
