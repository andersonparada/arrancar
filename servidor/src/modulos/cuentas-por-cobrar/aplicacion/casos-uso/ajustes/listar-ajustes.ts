import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { DependenciasDeAjustes } from '../../apoyo/ajustes/dependencias-de-ajustes.js';
import { ajusteDto, type AjusteDto } from '../../dto/ajuste.dto.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';

/** Los ajustes de un documento, también los anulados. */
export class ListarAjustesDeDocumento extends CasoDeUsoConFuncion<string, AjusteDto[]> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: Pick<DependenciasDeAjustes, 'guardia' | 'ajustes' | 'documentos'>) {
    super(dependencias.guardia);
  }

  /** @throws RecursoNoEncontrado */
  protected async correr(_operador: Operador, documentoId: string): Promise<AjusteDto[]> {
    const { documentos, ajustes } = this.dependencias;
    if (!(await documentos.buscarPorId(documentoId, false))) throw new RecursoNoEncontrado('El documento');
    return (await ajustes.delDocumento(documentoId)).map(ajusteDto);
  }
}
