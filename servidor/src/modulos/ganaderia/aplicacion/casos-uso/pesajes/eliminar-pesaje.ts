import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { pesajeExistente, type DependenciasDePesajes } from './dependencias-de-pesajes.js';

export class EliminarPesaje {
  constructor(private readonly dependencias: DependenciasDePesajes) {}

  /**
   * Elimina un pesaje capturado por error; queda en la auditoría con cómo estaba.
   * @throws RecursoNoEncontrado si no existe o no se ve.
   */
  ejecutar(operador: Operador, pesajeId: string): Promise<void> {
    const { unidadDeTrabajo, repositorio, consultas, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const pesaje = await pesajeExistente(repositorio, pesajeId);
      const anterior = await consultas.obtener(pesajeId);
      await repositorio.eliminar(pesaje);
      await auditoria.registrar({ recurso: 'ganaderia.pesajes', registroId: pesajeId, accion: 'eliminar', anterior });
    });
  }
}
