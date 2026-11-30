import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { AutorizacionDelLibroDto } from '../../dto/autorizacion-del-libro.dto.js';
import type { DependenciasDeAutorizacionesDelLibro } from './dependencias-de-autorizaciones-del-libro.js';

/** Las autorizaciones del libro de la empresa, ordenados por número de autorización. */
export class ListarAutorizacionesDelLibro {
  constructor(
    private readonly dependencias: Pick<DependenciasDeAutorizacionesDelLibro, 'unidadDeTrabajo' | 'consultas'>,
  ) {}

  ejecutar(operador: Operador): Promise<AutorizacionDelLibroDto[]> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultas.listar());
  }
}
