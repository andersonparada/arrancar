import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { ContratoDto, FiltrosDeContratos } from '../../dto/contrato.dto.js';
import type { DependenciasDeContratos } from './dependencias-de-contratos.js';
import { extenderLosCalendarios } from './calendario-de-rentas.js';
import { conBanderasDeInscripcion } from './ficha-del-contrato.js';

export class ListarContratos {
  constructor(private readonly dependencias: DependenciasDeContratos) {}

  /**
   * Los contratos que el operador ve (por empresa y por localidad), con sus banderas de inscripción. Antes extiende el
   * calendario de los indefinidos o con prórroga que ya casi llegan a su horizonte.
   */
  ejecutar(operador: Operador, filtros: FiltrosDeContratos): Promise<ContratoDto[]> {
    const { unidadDeTrabajo, consultasDeContratos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await extenderLosCalendarios(this.dependencias, operador);
      return conBanderasDeInscripcion(this.dependencias, operador, await consultasDeContratos.listar(filtros));
    });
  }
}
