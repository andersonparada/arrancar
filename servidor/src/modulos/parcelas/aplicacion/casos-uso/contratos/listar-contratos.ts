import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { ContratoDto, FiltrosDeContratos } from '../../dto/contrato.dto.js';
import type { DependenciasDeContratos } from './dependencias-de-contratos.js';
import { conBanderasDeInscripcion } from './ficha-del-contrato.js';

export class ListarContratos {
  constructor(private readonly dependencias: DependenciasDeContratos) {}

  /** Los contratos que el operador ve (por empresa y por localidad), con sus banderas de inscripción. */
  ejecutar(operador: Operador, filtros: FiltrosDeContratos): Promise<ContratoDto[]> {
    const { unidadDeTrabajo, consultasDeContratos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () =>
      conBanderasDeInscripcion(this.dependencias, operador, await consultasDeContratos.listar(filtros)),
    );
  }
}
