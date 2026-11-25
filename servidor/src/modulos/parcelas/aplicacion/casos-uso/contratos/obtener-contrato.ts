import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { FichaDeContratoDto } from '../../dto/contrato.dto.js';
import type { DependenciasDeContratos } from './dependencias-de-contratos.js';
import { fichaDelContrato } from './ficha-del-contrato.js';

export class ObtenerContrato {
  constructor(private readonly dependencias: DependenciasDeContratos) {}

  /**
   * La ficha del contrato con sus avisos y notas fijas.
   * @throws RecursoNoEncontrado si no existe o el operador no lo ve.
   */
  ejecutar(operador: Operador, contratoId: string): Promise<FichaDeContratoDto> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () =>
      fichaDelContrato(this.dependencias, operador, contratoId),
    );
  }
}
