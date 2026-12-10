import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { DivisionDto, FiltrosDeDivisiones, VistaDeDivisiones } from '../../dto/division.dto.js';
import { exigirCostos } from '../asignaciones/dependencias-de-asignaciones.js';
import type { DependenciasDeDivisiones } from './dependencias-de-divisiones.js';

export class ListarDivisiones {
  constructor(private readonly dependencias: DependenciasDeDivisiones) {}

  /**
   * Las divisiones que el operador ve. Es dinero: además de la ruta, exige `costos.ver`.
   * @throws SinPermisoDeCostos si el operador no ve costos.
   */
  ejecutar(
    operador: Operador,
    entrada: { filtros: FiltrosDeDivisiones; vista: VistaDeDivisiones },
  ): Promise<DivisionDto[]> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      exigirCostos(entrada.vista);
      return consultas.listar(entrada.filtros);
    });
  }
}

export class ObtenerDivision {
  constructor(private readonly dependencias: DependenciasDeDivisiones) {}

  /**
   * @throws SinPermisoDeCostos si el operador no ve costos.
   * @throws RecursoNoEncontrado si no existe o el operador no la ve.
   */
  ejecutar(operador: Operador, entrada: { divisionId: string; vista: VistaDeDivisiones }): Promise<DivisionDto> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      exigirCostos(entrada.vista);
      return consultas.obtener(entrada.divisionId);
    });
  }
}
