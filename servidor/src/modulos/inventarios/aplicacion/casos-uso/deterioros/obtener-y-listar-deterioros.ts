import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { DeterioroDto, FiltrosDeDeterioros } from '../../dto/deterioro.dto.js';
import type { DependenciasDeDeterioros } from './dependencias-de-deterioros.js';

/** La lista de deterioros y reversiones de la empresa (con `deterioros.ver`). */
export class ListarDeterioros {
  constructor(private readonly dependencias: DependenciasDeDeterioros) {}

  ejecutar(operador: Operador, filtros: FiltrosDeDeterioros): Promise<DeterioroDto[]> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultas.listar(filtros));
  }
}

/** Un deterioro o reversión con su cálculo. */
export class ObtenerDeterioro {
  constructor(private readonly dependencias: DependenciasDeDeterioros) {}

  /** @throws RecursoNoEncontrado si no existe. */
  ejecutar(operador: Operador, deterioroId: string): Promise<DeterioroDto> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultas.obtener(deterioroId));
  }
}
