import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { Instalacion } from '../../../dominio/instalacion.js';
import type { InstalacionDto, SolicitudDeInstalacion } from '../../dto/instalacion.dto.js';
import type { DependenciasDeInstalaciones } from './dependencias-de-instalaciones.js';

export class CrearInstalacion {
  constructor(private readonly dependencias: DependenciasDeInstalaciones) {}

  /**
   * @throws RecursoNoEncontrado si la finca no existe o el operador no la ve.
   * @throws InstalacionInvalida si no cumple las reglas del dominio.
   * @throws RecursoDuplicado si la finca ya tiene una con ese nombre.
   */
  async ejecutar(operador: Operador, solicitud: SolicitudDeInstalacion): Promise<InstalacionDto> {
    const { unidadDeTrabajo, repositorio, consultas, localidades } = this.dependencias;
    const instalacion = Instalacion.crear(Identificador.desde(operador.empresaId), solicitud);
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await localidades.exigir(solicitud.localidadId);
      await repositorio.agregar(instalacion);
      return consultas.obtener(instalacion.id.valor);
    });
  }
}
