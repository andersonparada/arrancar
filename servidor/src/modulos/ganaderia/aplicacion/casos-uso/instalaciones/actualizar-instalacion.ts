import { auditarCambioDeEstado } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { InstalacionDto, SolicitudDeInstalacion } from '../../dto/instalacion.dto.js';
import {
  instalacionExistente,
  RECURSO_DE_INSTALACIONES,
  type DependenciasDeInstalaciones,
} from './dependencias-de-instalaciones.js';

interface CambioDeInstalacion {
  instalacionId: string;
  solicitud: SolicitudDeInstalacion;
}

export class ActualizarInstalacion {
  constructor(private readonly dependencias: DependenciasDeInstalaciones) {}

  /**
   * Inactivar o reactivar queda en la auditoría.
   * @throws RecursoNoEncontrado si ella o la finca no existen o no se ven.
   * @throws InstalacionConLotesAbiertos o InstalacionConHistoria si cambia de finca y tiene lotes.
   */
  ejecutar(operador: Operador, { instalacionId, solicitud }: CambioDeInstalacion): Promise<InstalacionDto> {
    const { unidadDeTrabajo, repositorio, consultas, localidades } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const instalacion = await instalacionExistente(repositorio, instalacionId);
      const anterior = await consultas.obtener(instalacionId);
      await localidades.exigir(solicitud.localidadId);
      instalacion.cambiarDatos(solicitud, await consultas.uso(instalacionId));
      await repositorio.guardar(instalacion);
      await auditarCambioDeEstado(this.dependencias.auditoria, {
        recurso: RECURSO_DE_INSTALACIONES,
        registroId: instalacionId,
        anterior,
        activoAntes: anterior.activo,
        activoDespues: solicitud.activo,
      });
      return consultas.obtener(instalacionId);
    });
  }
}
