import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aplicacionExistente, type DependenciasDeSanidad } from './dependencias-de-sanidad.js';

export class EliminarAplicacion {
  constructor(private readonly dependencias: DependenciasDeSanidad) {}

  /**
   * Elimina una aplicación capturada por error que no descargó inventario; queda en la auditoría con cómo estaba.
   * @throws RecursoNoEncontrado si no existe o no se ve.
   * @throws AplicacionConDescarga o AplicacionConRetiroDeHuevos: esas se anulan.
   */
  ejecutar(operador: Operador, aplicacionId: string): Promise<void> {
    const { unidadDeTrabajo, repositorio, consultas, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const aplicacion = await aplicacionExistente(repositorio, aplicacionId);
      aplicacion.exigirQueSePuedaEliminar();
      const anterior = await consultas.obtener(aplicacionId);
      await repositorio.eliminar(aplicacion);
      await auditoria.registrar({
        recurso: 'ganaderia.sanidad',
        registroId: aplicacionId,
        accion: 'eliminar',
        anterior,
      });
    });
  }
}
