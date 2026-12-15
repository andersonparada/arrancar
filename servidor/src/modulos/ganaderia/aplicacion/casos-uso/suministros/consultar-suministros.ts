import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { FiltroDeSuministros, SuministroDto } from '../../dto/suministro.dto.js';
import type { DependenciasDeSuministros } from './dependencias-de-suministros.js';

type Lectura = Pick<DependenciasDeSuministros, 'unidadDeTrabajo' | 'consultas'>;

export class ListarSuministros {
  constructor(private readonly dependencias: Lectura) {}

  /** Del más reciente al más antiguo, según el filtro. */
  ejecutar(operador: Operador, filtro: FiltroDeSuministros): Promise<SuministroDto[]> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultas.listar(filtro));
  }
}

export class ObtenerSuministro {
  constructor(private readonly dependencias: Lectura) {}

  /** @throws RecursoNoEncontrado si no existe o no se ve. */
  ejecutar(operador: Operador, suministroId: string): Promise<SuministroDto> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultas.obtener(suministroId));
  }
}
