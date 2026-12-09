import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { FilaDeCicloDto } from '../../dto/ciclo.dto.js';
import type { ConsultasCiclos } from '../../puertos/repositorio-ciclos.js';

/** Los ciclos para el Excel: una fila por parcela. */
export class ListarFilasDeCiclos {
  constructor(private readonly dependencias: { unidadDeTrabajo: UnidadDeTrabajo; consultas: ConsultasCiclos }) {}

  ejecutar(operador: Operador): Promise<FilaDeCicloDto[]> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultas.filasParaExcel());
  }
}
