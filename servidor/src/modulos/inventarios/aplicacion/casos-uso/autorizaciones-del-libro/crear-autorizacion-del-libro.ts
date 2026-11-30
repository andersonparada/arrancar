import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { AutorizacionDelLibro } from '../../../dominio/autorizacion-del-libro.js';
import { datosDeAutorizacionDelLibro } from '../../datos-de-autorizacion-del-libro.js';
import type { AutorizacionDelLibroDto, SolicitudDeAutorizacionDelLibro } from '../../dto/autorizacion-del-libro.dto.js';
import type { DependenciasDeAutorizacionesDelLibro } from './dependencias-de-autorizaciones-del-libro.js';

export class CrearAutorizacionDelLibro {
  constructor(private readonly dependencias: DependenciasDeAutorizacionesDelLibro) {}

  /**
   * @throws AutorizacionDelLibroInvalido u otro error de datos si no cumple las reglas del dominio.
   * @throws RecursoDuplicado si repite un dato que debe ser único.
   */
  async ejecutar(operador: Operador, solicitud: SolicitudDeAutorizacionDelLibro): Promise<AutorizacionDelLibroDto> {
    const { unidadDeTrabajo, repositorio, consultas } = this.dependencias;
    const autorizacionDelLibro = AutorizacionDelLibro.crear(
      Identificador.desde(operador.empresaId),
      datosDeAutorizacionDelLibro(solicitud),
    );
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await repositorio.agregar(autorizacionDelLibro);
      return consultas.obtener(autorizacionDelLibro.id.valor);
    });
  }
}
