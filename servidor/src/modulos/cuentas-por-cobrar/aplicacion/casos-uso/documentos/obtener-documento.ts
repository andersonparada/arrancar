import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { DocumentoPorCobrarDto } from '../../dto/documento-por-cobrar.dto.js';
import { dtoDelDocumento, type DependenciasDeConsultas } from '../../apoyo/documentos/dependencias-de-documentos.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';

/** La ficha de un documento. */
export class ObtenerDocumento extends CasoDeUsoConFuncion<string, DocumentoPorCobrarDto> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: DependenciasDeConsultas) {
    super(dependencias.guardia);
  }

  /** @throws RecursoNoEncontrado si no existe o es de otra empresa. */
  protected async correr(operador: Operador, id: string): Promise<DocumentoPorCobrarDto> {
    const documento = await dtoDelDocumento(this.dependencias, operador, id);
    return { ...documento, loDevuelto: await this.dependencias.consultas.origenDeLoDevuelto(id) };
  }
}
