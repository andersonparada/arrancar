import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { CicloDto, FiltrosDeCiclos } from '../../dto/ciclo.dto.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { ConsultasCiclos } from '../../puertos/repositorio-ciclos.js';

export class ListarCiclos {
  constructor(private readonly dependencias: { unidadDeTrabajo: UnidadDeTrabajo; consultas: ConsultasCiclos }) {}

  ejecutar(operador: Operador, filtros: FiltrosDeCiclos = {}): Promise<CicloDto[]> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultas.listar(filtros));
  }
}
