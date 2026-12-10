import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { CicloDto } from '../../dto/ciclo.dto.js';
import type { ConsultasCiclos } from '../../puertos/repositorio-ciclos.js';

export class ObtenerCiclo {
  constructor(private readonly dependencias: { unidadDeTrabajo: UnidadDeTrabajo; consultas: ConsultasCiclos }) {}

  /** @throws RecursoNoEncontrado si no existe o el operador no lo ve. */
  ejecutar(operador: Operador, cicloId: string): Promise<CicloDto> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultas.obtener(cicloId));
  }
}
