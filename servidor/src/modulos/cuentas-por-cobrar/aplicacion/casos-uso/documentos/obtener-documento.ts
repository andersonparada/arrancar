import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { DocumentoPorCobrarDto } from '../../dto/documento-por-cobrar.dto.js';
import { dtoDelDocumento, type DependenciasDeConsultas } from './dependencias-de-documentos.js';

/** La ficha de un documento. */
export class ObtenerDocumento {
  constructor(private readonly dependencias: DependenciasDeConsultas) {}

  /** @throws RecursoNoEncontrado si no existe o es de otra empresa. */
  ejecutar(operador: Operador, id: string): Promise<DocumentoPorCobrarDto> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () => dtoDelDocumento(this.dependencias, operador, id));
  }
}
