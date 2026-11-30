import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { AutorizacionDelLibroDto } from '../../dto/autorizacion-del-libro.dto.js';
import type { DependenciasDeAutorizacionesDelLibro } from './dependencias-de-autorizaciones-del-libro.js';

export class ObtenerAutorizacionDelLibro {
  constructor(
    private readonly dependencias: Pick<DependenciasDeAutorizacionesDelLibro, 'unidadDeTrabajo' | 'consultas'>,
  ) {}

  /** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
  ejecutar(operador: Operador, autorizacionDelLibroId: string): Promise<AutorizacionDelLibroDto> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultas.obtener(autorizacionDelLibroId));
  }
}
