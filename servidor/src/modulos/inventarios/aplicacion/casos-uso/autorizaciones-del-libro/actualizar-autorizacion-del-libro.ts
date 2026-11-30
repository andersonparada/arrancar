import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { datosDeAutorizacionDelLibro } from '../../datos-de-autorizacion-del-libro.js';
import type { AutorizacionDelLibroDto, SolicitudDeAutorizacionDelLibro } from '../../dto/autorizacion-del-libro.dto.js';
import {
  autorizacionDelLibroExistente,
  type DependenciasDeAutorizacionesDelLibro,
} from './dependencias-de-autorizaciones-del-libro.js';

interface CambioDeAutorizacionDelLibro {
  autorizacionDelLibroId: string;
  solicitud: SolicitudDeAutorizacionDelLibro;
}

export class ActualizarAutorizacionDelLibro {
  constructor(private readonly dependencias: DependenciasDeAutorizacionesDelLibro) {}

  /** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
  ejecutar(
    operador: Operador,
    { autorizacionDelLibroId, solicitud }: CambioDeAutorizacionDelLibro,
  ): Promise<AutorizacionDelLibroDto> {
    const { unidadDeTrabajo, repositorio, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const autorizacionDelLibro = await autorizacionDelLibroExistente(repositorio, autorizacionDelLibroId);
      autorizacionDelLibro.cambiarDatos(datosDeAutorizacionDelLibro(solicitud));
      await repositorio.guardar(autorizacionDelLibro);
      return consultas.obtener(autorizacionDelLibroId);
    });
  }
}
