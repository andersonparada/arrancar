import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { controlExistente, type DependenciasDeControles } from './dependencias-de-leche.js';

export class EliminarControlLechero {
  constructor(private readonly dependencias: DependenciasDeControles) {}

  /**
   * Elimina un control capturado por error; queda en la auditoría con cómo estaba.
   * @throws RecursoNoEncontrado si no existe o no se ve.
   */
  ejecutar(operador: Operador, controlId: string): Promise<void> {
    const { unidadDeTrabajo, repositorio, consultas, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const control = await controlExistente(repositorio, controlId);
      const anterior = await consultas.obtenerControl(controlId);
      await repositorio.eliminar(control);
      await auditoria.registrar({ recurso: 'ganaderia.leche', registroId: controlId, accion: 'eliminar', anterior });
    });
  }
}
