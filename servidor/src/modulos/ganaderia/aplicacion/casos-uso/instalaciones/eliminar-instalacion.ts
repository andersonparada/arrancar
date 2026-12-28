import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  instalacionExistente,
  RECURSO_DE_INSTALACIONES,
  type DependenciasDeInstalaciones,
} from './dependencias-de-instalaciones.js';

export class EliminarInstalacion {
  constructor(private readonly dependencias: DependenciasDeInstalaciones) {}

  /**
   * Queda en la auditoría con cómo estaba.
   * @throws RecursoNoEncontrado si no existe o no se ve.
   * @throws InstalacionConLotesAbiertos o InstalacionConHistoria si algún lote está o estuvo en ella.
   */
  ejecutar(operador: Operador, instalacionId: string): Promise<void> {
    const { unidadDeTrabajo, repositorio, consultas, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const instalacion = await instalacionExistente(repositorio, instalacionId);
      instalacion.exigirSinLotes(await consultas.uso(instalacionId), 'se elimina');
      const anterior = await consultas.obtener(instalacionId);
      await repositorio.eliminar(instalacion);
      await auditoria.registrar({
        recurso: RECURSO_DE_INSTALACIONES,
        registroId: instalacionId,
        accion: 'eliminar',
        anterior,
      });
    });
  }
}
